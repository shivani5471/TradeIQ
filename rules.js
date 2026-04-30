/**
 * TradeIQ Warning Rules Engine
 * Implements the 5 warning conditions as defined in the PRD.
 */

const RulesEngine = {
  /**
   * Rule 1: Same Asset, Same Session, Repeated Losses
   * Trigger: 2+ losses on same asset during same session
   */
  checkRule1: (currentTrade, history) => {
    const similarLosses = history.filter(t => 
      t.asset === currentTrade.asset && 
      t.session === currentTrade.session && 
      t.outcome === 'loss'
    );
    
    if (similarLosses.length >= 2) {
      return {
        triggered: true,
        message: `⚠️ You have lost ${similarLosses.length} trades on ${currentTrade.asset} during ${currentTrade.session}. Review your pattern here before confirming.`
      };
    }
    return { triggered: false };
  },

  /**
   * Rule 2: Same Rule Skipped Before a Loss
   * Trigger: Rule skipped now was also skipped in 2+ past losses
   */
  checkRule2: (currentTrade, history) => {
    const messages = [];
    currentTrade.rulesSkipped.forEach(rule => {
      const skippedInLosses = history.filter(t => 
        t.outcome === 'loss' && 
        t.rulesSkipped && t.rulesSkipped.includes(rule)
      );
      
      if (skippedInLosses.length >= 2) {
        messages.push(`⚠️ You skipped "${rule}" on ${skippedInLosses.length} past trades and lost them. Your strategy requires this check.`);
      }
    });
    
    return {
      triggered: messages.length > 0,
      messages: messages
    };
  },

  /**
   * Rule 3: Negative Risk to Reward
   * Trigger: (TP - Entry) < (Entry - SL)
   */
  checkRule3: (currentTrade) => {
    const reward = Math.abs(currentTrade.takeProfit - currentTrade.entryPrice);
    const risk = Math.abs(currentTrade.entryPrice - currentTrade.stopLoss);
    
    if (reward < risk) {
      return {
        triggered: true,
        message: "⚠️ You are risking more than you stand to gain. Reconsider your levels before confirming."
      };
    }
    return { triggered: false };
  },

  /**
   * Rule 4: Consecutive Losses
   * Trigger: Last 2 closed trades were both losses
   */
  checkRule4: (currentTrade, history) => {
    const closedTrades = history.filter(t => t.outcome !== null);
    if (closedTrades.length >= 2) {
      const lastTwo = closedTrades.slice(-2);
      if (lastTwo.every(t => t.outcome === 'loss')) {
        return {
          triggered: true,
          message: "⚠️ Your last 2 trades were losses. Take a moment before placing another."
        };
      }
    }
    return { triggered: false };
  },

  /**
   * Rule 5: Overtrading
   * Trigger: 3+ trades already logged today
   */
  checkRule5: (currentTrade, history) => {
    const today = new Date().toISOString().split('T')[0];
    const tradesToday = history.filter(t => t.date === today);
    
    if (tradesToday.length >= 3) {
      return {
        triggered: true,
        message: `⚠️ You have placed ${tradesToday.length} trades today. Your win rate drops after 3 trades in a single day.`
      };
    }
    return { triggered: false };
  },

  /**
   * Run all checks
   */
  evaluate: (currentTrade, history) => {
    const triggers = [];
    
    const r1 = RulesEngine.checkRule1(currentTrade, history);
    if (r1.triggered) triggers.push(r1.message);
    
    const r2 = RulesEngine.checkRule2(currentTrade, history);
    if (r2.triggered) triggers.push(...r2.messages);
    
    const r3 = RulesEngine.checkRule3(currentTrade);
    if (r3.triggered) triggers.push(r3.message);
    
    const r4 = RulesEngine.checkRule4(currentTrade, history);
    if (r4.triggered) triggers.push(r4.message);
    
    const r5 = RulesEngine.checkRule5(currentTrade, history);
    if (r5.triggered) triggers.push(r5.message);
    
    return triggers;
  }
};

// Export for use in other scripts
window.RulesEngine = RulesEngine;
