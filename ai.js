/**
 * TradeIQ AI Engine
 * Uses Transformers.js to run local inference for trade analysis and checklist generation.
 */

// We'll load transformers.min.js via a script tag in sidebar.html, 
// so 'transformers' will be available globally.

const AIEngine = {
  pipeline: null,
  modelName: 'Xenova/LaMini-Flan-T5-78M', // Ultra-lightweight and fast

  /**
   * Initialize the AI pipeline
   */
  init: async (progressCallback) => {
    if (AIEngine.pipeline) return;

    try {
      const { pipeline, env } = window.transformers;
      
      // Configuration for extension environment
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      
      console.log('AI Engine: Loading model...');
      document.getElementById('ai-status').style.background = 'var(--accent-color)'; // Indicate loading
      
      AIEngine.pipeline = await pipeline('text2text-generation', AIEngine.modelName, {
        progress_callback: (p) => {
            if (p.status === 'progress') {
                const progressBar = document.getElementById('ai-progress');
                if (progressBar) progressBar.value = p.progress;
            }
            if (p.status === 'done') {
                document.getElementById('ai-status').style.background = 'var(--success)';
                const progressBar = document.getElementById('ai-progress');
                if (progressBar) progressBar.value = 100;
            }
        }
      });
      
      console.log('AI Pipeline initialized successfully');
    } catch (error) {
      console.error('Failed to initialize AI Pipeline:', error);
      document.getElementById('ai-status').style.background = 'var(--error)';
      throw error;
    }
  },

  /**
   * Analyze a closed trade and generate a checklist
   */
  analyzeTrade: async (trade, history) => {
    if (!AIEngine.pipeline) await AIEngine.init();

    // Prepare context from history
    const historySummary = history.slice(-5).map(t => 
      `${t.asset} ${t.outcome}: skipped ${t.rulesSkipped.join(', ') || 'none'}`
    ).join('; ');

    const prompt = `
      Analyze this trade:
      Asset: ${trade.asset}
      Outcome: ${trade.outcome}
      Rules Followed: ${trade.rulesFollowed.join(', ')}
      Rules Skipped: ${trade.rulesSkipped.join(', ')}
      Recent History: ${historySummary}

      Task: Provide a short 1-sentence analysis of the mistake or success, and 3 specific checklist items for the next trade.
      Format your response strictly as:
      Analysis: [1 sentence]
      Checklist:
      1. [Item 1]
      2. [Item 2]
      3. [Item 3]
    `;

    try {
      const results = await AIEngine.pipeline(prompt, {
        max_new_tokens: 150,
        temperature: 0.7,
        repetition_penalty: 1.2
      });

      const output = results[0].generated_text;
      return AIEngine.parseOutput(output);
    } catch (error) {
      console.error('AI Analysis failed:', error);
      return {
        analysis: "AI analysis unavailable at the moment. Focus on following your core rules.",
        checklist: trade.rulesSkipped.length > 0 
          ? trade.rulesSkipped.map(r => `Don't skip ${r}`) 
          : ["Wait for setup", "Check trend", "Verify R:R"]
      };
    }
  },

  /**
   * Parse the model's text output into structured data
   */
  parseOutput: (text) => {
    const analysisMatch = text.match(/Analysis:\s*(.*?)(?=\n|Checklist:|$)/i);
    const checklistMatch = text.match(/Checklist:\s*([\s\S]*)/i);

    let analysis = analysisMatch ? analysisMatch[1].trim() : "Analysis pending.";
    let checklist = [];

    if (checklistMatch) {
      checklist = checklistMatch[1]
        .split(/\n/)
        .map(line => line.replace(/^\d+\.\s*/, '').trim())
        .filter(line => line.length > 0)
        .slice(0, 4);
    }

    // Fallback if parsing fails
    if (checklist.length === 0) {
      checklist = ["Verify entry signals", "Check timeframe alignment", "Confirm stop loss placement"];
    }

    return { analysis, checklist };
  }
};

// Export
window.AIEngine = AIEngine;
