/**
 * TradeIQ Sidebar Logic
 */
import * as transformers from './transformers.min.js';
window.transformers = transformers;

import './rules.js';
import './ai.js';
import './vision.js';

// State Management
let currentTradeData = {
    asset: 'GBPUSD',
    session: 'London Open',
    date: new Date().toISOString().split('T')[0],
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    entryPrice: 0,
    takeProfit: 0,
    stopLoss: 0,
    strategy: 'Breakout',
    rulesFollowed: [],
    rulesSkipped: [],
    screenshot: null,
    outcome: null,
    aiAnalysis: '',
    aiChecklist: []
};

let tradesHistory = [];
let userSettings = {
    strategies: ["Breakout", "Trend Follow", "Support/Resistance"],
    rules: [
        "Wait for candle close above level",
        "Check RSI on 1H timeframe",
        "Confirm trend on higher timeframe",
        "Risk no more than 2% per trade"
    ],
    activeChecklist: []
};

// DOM Elements
const screens = {
    log: document.getElementById('screen-log'),
    warnings: document.getElementById('screen-warnings'),
    history: document.getElementById('screen-history'),
    insights: document.getElementById('screen-insights'),
    knowledge: document.getElementById('screen-knowledge')
};

const navButtons = {
    log: document.getElementById('nav-log'),
    history: document.getElementById('nav-history'),
    insights: document.getElementById('nav-insights'),
    knowledge: document.getElementById('nav-knowledge')
};

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    loadData();
    setupNavigation();
    setupForm();
    await autoCapture();
    renderActiveChecklist();
    renderHistory();
    renderInsights();
    renderKnowledge();

    // History Generate Button
    document.getElementById('btn-generate-knowledge').addEventListener('click', () => {
        showScreen('knowledge');
    });
    
    // Recapture Button
    document.getElementById('btn-recapture').addEventListener('click', autoCapture);

    // Modal Close Button
    document.getElementById('btn-close-modal').addEventListener('click', () => {
        document.getElementById('outcome-modal').classList.remove('active');
    });

    // Warning Screen Buttons (Exposed to window for reliability)
    window.handleWarningBack = () => showScreen('log');
    window.handleWarningProceed = () => confirmTrade(true);

    // Check if we need to load demo data
    if (tradesHistory.length === 0) {
        seedDemoData();
    }
});

/**
 * Data Management
 */
function loadData() {
    chrome.storage.local.get(['tradesHistory', 'userSettings'], (result) => {
        if (result.tradesHistory) tradesHistory = result.tradesHistory;
        if (result.userSettings) userSettings = result.userSettings;
        
        renderHistory();
        renderInsights();
        renderKnowledge();
        
        if (tradesHistory.length === 0) {
            seedDemoData();
        }
    });
}

function saveData() {
    chrome.storage.local.set({ tradesHistory, userSettings });
}

function seedDemoData() {
    console.log('Seeding demo data...');
    const demoTrades = [
        { id: 1, asset: "GBPUSD", date: "2026-04-28", time: "09:00", session: "London Open", entryPrice: 1.2650, takeProfit: 1.2700, stopLoss: 1.2620, strategy: "Breakout", rulesFollowed: ["Wait for candle close"], rulesSkipped: ["Check RSI on 1H timeframe"], outcome: "loss", screenshot: null },
        { id: 2, asset: "GBPUSD", date: "2026-04-28", time: "10:30", session: "London Open", entryPrice: 1.2660, takeProfit: 1.2710, stopLoss: 1.2630, strategy: "Breakout", rulesFollowed: ["Wait for candle close"], rulesSkipped: ["Check RSI on 1H timeframe"], outcome: "loss", screenshot: null },
        { id: 3, asset: "EURUSD", date: "2026-04-29", time: "14:15", session: "New York Open", entryPrice: 1.0850, takeProfit: 1.0900, stopLoss: 1.0820, strategy: "Trend Follow", rulesFollowed: ["Wait for candle close", "Confirm trend on higher timeframe"], rulesSkipped: [], outcome: "win", screenshot: null },
        { id: 4, asset: "BTCUSD", date: "2026-04-29", time: "02:00", session: "Asian Session", entryPrice: 65000, takeProfit: 66000, stopLoss: 64500, strategy: "Support/Resistance", rulesFollowed: ["Wait for candle close"], rulesSkipped: ["Confirm trend on higher timeframe"], outcome: "loss", screenshot: null },
        { id: 5, asset: "GBPUSD", date: "2026-04-29", time: "09:45", session: "London Open", entryPrice: 1.2670, takeProfit: 1.2720, stopLoss: 1.2640, strategy: "Breakout", rulesFollowed: ["Wait for candle close"], rulesSkipped: [], outcome: "loss", screenshot: null },
        { id: 6, asset: "EURUSD", date: "2026-04-29", time: "11:00", session: "London Open", entryPrice: 1.0860, takeProfit: 1.0910, stopLoss: 1.0830, strategy: "Trend Follow", rulesFollowed: ["Wait for candle close", "Confirm trend on higher timeframe"], rulesSkipped: [], outcome: "win", screenshot: null }
    ];
    
    tradesHistory = demoTrades;
    userSettings.activeChecklist = [
        "Check RSI on the 1H chart before entering",
        "Confirm trend direction on the 4H timeframe",
        "Only enter GBPUSD after the first 15 minutes of London Open"
    ];
    saveData();
    renderHistory();
    renderInsights();
    renderActiveChecklist();
}

/**
 * Screen Navigation
 */
function setupNavigation() {
    Object.keys(navButtons).forEach(key => {
        navButtons[key].addEventListener('click', () => {
            showScreen(key);
        });
    });

    document.getElementById('btn-back').addEventListener('click', () => showScreen('log'));
    document.getElementById('btn-proceed').addEventListener('click', () => confirmTrade(true));
    document.getElementById('btn-close-modal').addEventListener('click', () => {
        document.getElementById('outcome-modal').classList.remove('active');
    });
}

function showScreen(screenId) {
    Object.keys(screens).forEach(key => {
        screens[key].classList.remove('active');
    });
    screens[screenId].classList.add('active');

    Object.keys(navButtons).forEach(key => {
        navButtons[key].classList.remove('active');
    });
    if (navButtons[screenId]) navButtons[screenId].classList.add('active');
    
    if (screenId === 'knowledge') renderKnowledge();
}

/**
 * Auto-Capture TradingView Data
 */
async function autoCapture() {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab) return;

        // Reset all fields for a fresh capture
        document.getElementById('asset').value = '';
        document.getElementById('entryPrice').value = '';
        document.getElementById('takeProfit').value = '';
        document.getElementById('stopLoss').value = '';
        document.getElementById('ss-preview-img').src = '';
        
        // 1. Capture Screenshot
        const screenshot = await chrome.tabs.captureVisibleTab(null, { format: 'png' });
        currentTradeData.screenshot = screenshot;
        
        // Show Preview
        const previewImg = document.getElementById('ss-preview-img');
        if (previewImg && screenshot) {
            previewImg.src = screenshot;
            console.log('SS Feature: Screenshot captured and displayed in preview.');
        }

        // 2. Read Asset Name from Title
        const title = tab.title;
        const symbolMatch = title.match(/^([A-Z0-9.]+)/);
        if (symbolMatch) {
            currentTradeData.asset = symbolMatch[1];
            document.getElementById('asset').value = currentTradeData.asset;
        }

        // 3. Detect Session
        const hour = new Date().getUTCHours();
        let session = 'Asian Session';
        if (hour >= 7 && hour < 15) session = 'London Open';
        else if (hour >= 13 && hour < 21) session = 'New York Open';
        
        currentTradeData.session = session;
        document.getElementById('session').value = session;

        // 4. VISION SOLVING (PRIMARY)
        document.getElementById('vision-loading').style.display = 'block';
        
        try {
            const results = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: () => {
                    const findPrices = () => {
                        // EXCLUDE Watchlist and other sidebars (International support)
                        const excludeSelectors = '[class*="watchlist"], [class*="sidebar"], [data-name="watchlist"], [class*="layout-item"]';
                        const excludeKeywords = ['Daftar Pantau', 'Watchlist', 'Quotes'];
                        
                        const labels = Array.from(document.querySelectorAll('div, span'))
                            .filter(el => {
                                // Must NOT be in a watchlist or sidebar
                                if (el.closest(excludeSelectors)) return false;
                                
                                const textContent = el.innerText;
                                if (excludeKeywords.some(k => textContent.includes(k))) return false;
                                
                                const text = textContent.replace(/,/g, '').trim();
                                const price = parseFloat(text);
                                const rect = el.getBoundingClientRect();
                                
                                return !isNaN(price) && 
                                       price > 0 && 
                                       rect.left > window.innerWidth * 0.90 && // Strict far right
                                       el.offsetWidth < 80 &&
                                       el.innerText.length < 12;
                            })
                            .map(el => ({ 
                                price: parseFloat(el.innerText.replace(/,/g, '').trim()),
                                y: el.getBoundingClientRect().top 
                            }));
                        
                        // Sort by Y position (Top to Bottom)
                        // In TradingView: High Price = Low Y, Low Price = High Y
                        return [...new Set(labels.map(l => l.price))].sort((a, b) => b - a);
                    };
                    return findPrices();
                }
            });

            const prices = results[0].result;
            if (prices && prices.length >= 2) {
                console.log('DOM Extracted Prices (Filtered):', prices);
                // Heuristic: Highest = TP, Middle = Entry, Lowest = SL (for Longs)
                if (prices.length >= 3) {
                    document.getElementById('takeProfit').value = prices[0];
                    document.getElementById('entryPrice').value = prices[1];
                    document.getElementById('stopLoss').value = prices[2];
                } else {
                    document.getElementById('takeProfit').value = prices[0];
                    document.getElementById('stopLoss').value = prices[1];
                }
                document.getElementById('vision-loading').style.display = 'none';
                return;
            }
        } catch (e) { console.error('DOM Solve failed', e); }

        // 5. OCR SOLVING (Secondary)
        if (screenshot) {
            try {
                const result = await VisionEngine.extractLevels(screenshot);
                if (result.success && result.levels.length >= 2) {
                    const levels = result.levels;
                    if (levels.length >= 3) {
                        document.getElementById('takeProfit').value = levels[0];
                        document.getElementById('entryPrice').value = levels[1];
                        document.getElementById('stopLoss').value = levels[2];
                    } else {
                        document.getElementById('takeProfit').value = levels[0];
                        document.getElementById('stopLoss').value = levels[1];
                    }
                }
            } catch (visionError) {
                console.error('Vision Solve Failed:', visionError);
            }
        }

        document.getElementById('vision-loading').style.display = 'none';
        
        // 6. AUTO-CLOSE DETECTION (NEW)
        const currentPrice = document.getElementById('entryPrice').value;
        if (currentPrice) checkAutoClose(currentPrice);
    } catch (e) {
        console.warn('Auto-capture failed:', e);
        document.getElementById('vision-loading').style.display = 'none';
    }
}

/**
 * Automatically check if any open trades for this asset have hit TP or SL
 */
function checkAutoClose(currentPriceStr) {
    const currentPrice = parseFloat(currentPriceStr);
    if (isNaN(currentPrice)) return;

    const activeAsset = document.getElementById('asset').value;
    let updated = false;

    tradesHistory.forEach((trade, index) => {
        if (trade.asset === activeAsset && trade.outcome === null) {
            const isLong = trade.takeProfit > trade.stopLoss;
            
            // Check for Win
            if ((isLong && currentPrice >= trade.takeProfit) || 
                (!isLong && currentPrice <= trade.takeProfit)) {
                tradesHistory[index].outcome = 'win';
                updated = true;
                triggerAutoAI(tradesHistory[index]);
            }
            // Check for Loss
            else if ((isLong && currentPrice <= trade.stopLoss) || 
                     (!isLong && currentPrice >= trade.stopLoss)) {
                tradesHistory[index].outcome = 'loss';
                updated = true;
                triggerAutoAI(tradesHistory[index]);
            }
        }
    });

    if (updated) {
        saveData();
        renderHistory();
        renderInsights();
    }
}

async function triggerAutoAI(trade) {
    console.log('Auto-Close Detected! Running AI Analysis...');
    try {
        const result = await AIEngine.analyzeTrade(trade, tradesHistory);
        trade.aiAnalysis = result.analysis;
        trade.aiChecklist = result.checklist;
        userSettings.activeChecklist = result.checklist;
        saveData();
        renderActiveChecklist();
    } catch (e) {
        console.error('Auto AI failed:', e);
    }
}

/**
 * UI Rendering
 */
function renderActiveChecklist() {
    const container = document.getElementById('active-checklist');
    if (userSettings.activeChecklist && userSettings.activeChecklist.length > 0) {
        container.innerHTML = userSettings.activeChecklist.map((item, i) => `
            <label class="checkbox-item">
                <input type="checkbox" class="ai-checklist-item" data-index="${i}">
                <span>${item}</span>
            </label>
        `).join('');
    } else {
        container.innerHTML = `<p style="font-size: 0.8rem; color: var(--text-secondary);">Complete your first trade to generate a personalized checklist.</p>`;
    }
}

function setupForm() {
    const container = document.getElementById('rules-container');
    container.innerHTML = userSettings.rules.map((rule, i) => `
        <label class="checkbox-item">
            <input type="checkbox" name="rule" value="${rule}">
            <span>${rule}</span>
        </label>
    `).join('');

    document.getElementById('trade-form').addEventListener('submit', (e) => {
        e.preventDefault();
        
        // Check AI checklist
        const aiItems = document.querySelectorAll('.ai-checklist-item');
        if (userSettings.activeChecklist && userSettings.activeChecklist.length > 0) {
            const allChecked = Array.from(aiItems).every(input => input.checked);
            if (!allChecked) {
                alert('Please complete all items in your AI Personalized Checklist first!');
                return;
            }
        }

        // Collect data
        currentTradeData.entryPrice = parseFloat(document.getElementById('entryPrice').value);
        currentTradeData.takeProfit = parseFloat(document.getElementById('takeProfit').value);
        currentTradeData.stopLoss = parseFloat(document.getElementById('stopLoss').value);
        currentTradeData.strategy = document.getElementById('strategy').value;
        
        const followed = [];
        const skipped = [];
        document.querySelectorAll('input[name="rule"]').forEach(input => {
            if (input.checked) followed.push(input.value);
            else skipped.push(input.value);
        });
        currentTradeData.rulesFollowed = followed;
        currentTradeData.rulesSkipped = skipped;

        evaluateRules();
    });
}

function evaluateRules() {
    try {
        console.log('Evaluating rules for trade...', currentTradeData);
        const triggers = window.RulesEngine.evaluate(currentTradeData, tradesHistory);
        
        if (triggers.length > 0) {
            console.warn('Rules triggered:', triggers);
            const list = document.getElementById('warnings-list');
            list.innerHTML = triggers.map(msg => `
                <div class="card warning-card">${msg}</div>
            `).join('');
            showScreen('warnings');
        } else {
            console.log('No rules triggered. Confirming trade...');
            confirmTrade(false);
        }
    } catch (e) {
        console.error('Rules Engine Error:', e);
        // Fallback: Confirm trade anyway if rules engine crashes
        confirmTrade(false);
    }
}

function confirmTrade(ignoreWarnings) {
    try {
        console.log('Confirming trade...');
        
        const getVal = (id) => document.getElementById(id)?.value || '';
        const getFloat = (id) => parseFloat(document.getElementById(id)?.value) || 0;

        const newTrade = {
            ...currentTradeData,
            entryPrice: getFloat('entryPrice'),
            takeProfit: getFloat('takeProfit'),
            stopLoss: getFloat('stopLoss'),
            strategy: getVal('strategy'),
            asset: getVal('asset'),
            session: getVal('session'),
            id: Date.now(),
            date: new Date().toISOString().split('T')[0],
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        
        tradesHistory.push(newTrade);
        saveData();
        renderHistory();
        renderInsights();
        showScreen('history');
        
        const form = document.getElementById('trade-form');
        if (form) form.reset();
        
        const warnings = document.getElementById('warnings-list');
        if (warnings) warnings.innerHTML = '';
        
        setTimeout(autoCapture, 100);
    } catch (e) {
        console.error('CRITICAL LOG ERROR:', e);
        // Last ditch effort: save with minimal data if UI lookup failed
        try {
            tradesHistory.push({ ...currentTradeData, id: Date.now(), date: 'Error Log' });
            saveData();
            showScreen('history');
        } catch (inner) {
            alert('Storage Error: Your browser storage may be full. Clear extension data.');
        }
    }
}

function renderHistory() {
    const list = document.getElementById('history-list');
    if (tradesHistory.length === 0) {
        list.innerHTML = '<p style="text-align:center; color:var(--text-secondary); margin-top:20px;">No trades logged yet.</p>';
        return;
    }

    list.innerHTML = ''; // Clear
    tradesHistory.slice().reverse().forEach(trade => {
        const item = document.createElement('div');
        item.className = 'history-item';
        item.innerHTML = `
            <input type="checkbox" class="trade-select" data-id="${trade.id}" style="width: 16px; height: 16px; margin-right: 12px; flex-shrink: 0; accent-color: var(--accent-color);" onclick="event.stopPropagation()">
            <img src="${trade.screenshot || 'https://via.placeholder.com/60/1e222d/fff?text=Chart'}" class="history-thumb">
            <div class="history-info">
                <div class="history-meta">
                    <span style="font-weight:bold;">${trade.asset}</span>
                    <span class="badge badge-${trade.outcome || 'open'}">${trade.outcome || 'open'}</span>
                </div>
                <div style="font-size:0.75rem; color:var(--text-secondary);">
                    ${trade.session} • ${trade.date}
                </div>
            </div>
        `;
        
        const checkbox = item.querySelector('.trade-select');
        checkbox.addEventListener('change', () => {
            const checked = document.querySelectorAll('.trade-select:checked');
            if (checked.length > 3) {
                checkbox.checked = false;
                alert('You can only select up to 3 trades for personalized growth analysis.');
            }
            document.getElementById('history-action-bar').style.display = checked.length > 0 ? 'block' : 'none';
        });

        item.addEventListener('click', () => openOutcomeModal(trade.id));
        list.appendChild(item);
    });
}

function renderInsights() {
    const closed = tradesHistory.filter(t => t.outcome !== null);
    const wins = closed.filter(t => t.outcome === 'win').length;
    const winRate = closed.length > 0 ? Math.round((wins / closed.length) * 100) : 0;
    
    document.getElementById('stat-winrate').textContent = `${winRate}%`;
    document.getElementById('stat-trades').textContent = closed.length;
    
    // Streak
    let streak = 0;
    for (let i = tradesHistory.length - 1; i >= 0; i--) {
        if (tradesHistory[i].outcome === null) continue;
        if (streak === 0) {
            streak = tradesHistory[i].outcome === 'win' ? 1 : -1;
        } else if ((streak > 0 && tradesHistory[i].outcome === 'win') || (streak < 0 && tradesHistory[i].outcome === 'loss')) {
            streak += tradesHistory[i].outcome === 'win' ? 1 : -1;
        } else {
            break;
        }
    }
    document.getElementById('stat-streak').textContent = streak > 0 ? `+${streak}` : streak;
    document.getElementById('stat-streak').style.color = streak > 0 ? 'var(--success)' : (streak < 0 ? 'var(--error)' : 'var(--text-primary)');

    // Behavioral
    const mostSkipped = {};
    tradesHistory.forEach(t => {
        t.rulesSkipped.forEach(r => {
            mostSkipped[r] = (mostSkipped[r] || 0) + 1;
        });
    });
    
    const topSkipped = Object.entries(mostSkipped).sort((a, b) => b[1] - a[1])[0];
    if (topSkipped) {
        document.getElementById('insights-content').innerHTML = `
            <p>⚠️ Your most skipped rule is: <strong>${topSkipped[0]}</strong> (${topSkipped[1]} times).</p>
            <p style="margin-top:8px;">Trades where you followed all rules have a <strong>${calculateWinRateWithRules(true)}%</strong> win rate, vs <strong>${calculateWinRateWithRules(false)}%</strong> when skipping rules.</p>
        `;
    }
}

function calculateWinRateWithRules(followedAll) {
    const relevant = tradesHistory.filter(t => t.outcome !== null && (followedAll ? t.rulesSkipped.length === 0 : t.rulesSkipped.length > 0));
    if (relevant.length === 0) return 0;
    return Math.round((relevant.filter(t => t.outcome === 'win').length / relevant.length) * 100);
}

function renderKnowledge() {
    const recContainer = document.getElementById('knowledge-trade-rec');
    const eduList = document.getElementById('knowledge-edu-list');

    // Get selected trades
    const selectedIds = Array.from(document.querySelectorAll('.trade-select:checked')).map(el => parseInt(el.getAttribute('data-id')));
    const selectedTrades = tradesHistory.filter(t => selectedIds.includes(t.id));
    
    const sourceData = selectedTrades.length > 0 ? selectedTrades : tradesHistory;

    if (sourceData.length < 1) {
        recContainer.innerHTML = `<p style="color:var(--text-secondary);">Select trades in History or log new ones to see recommendations.</p>`;
        return;
    }

    if (selectedTrades.length > 0) {
        recContainer.parentElement.querySelector('.section-title').innerHTML = `<span class="ai-badge">AI OPPORTUNITY (BASED ON ${selectedTrades.length} SELECTED)</span>`;
    } else {
        recContainer.parentElement.querySelector('.section-title').innerHTML = `<span class="ai-badge">AI OPPORTUNITY (FULL HISTORY)</span>`;
    }

    // 1. Generate Trade Recommendation
    const stats = {};
    sourceData.forEach(t => {
        stats[t.strategy] = (stats[t.strategy] || 0) + 1;
    });
    
    const leastUsedStrategy = userSettings.strategies.find(s => !stats[s]) || 
                               userSettings.strategies.sort((a, b) => stats[a] - stats[b])[0];
    
    recContainer.innerHTML = `
        <p><strong>Try a ${leastUsedStrategy} play on a higher timeframe.</strong></p>
        <p style="margin-top: 8px; font-size: 0.8rem; color: var(--text-secondary);">You've been sticking to familiar patterns. Branching out to ${leastUsedStrategy} could help you catch moves you're currently missing.</p>
    `;

    // 2. Personalized Education
    const losses = sourceData.filter(t => t.outcome === 'loss');
    const commonMistakes = {};
    losses.forEach(t => {
        t.rulesSkipped.forEach(r => {
            commonMistakes[r] = (commonMistakes[r] || 0) + 1;
        });
    });

    const mistakeEntries = Object.entries(commonMistakes).sort((a, b) => b[1] - a[1]);
    const topMistake = mistakeEntries[0];
    
    let resources = [
        { title: "Psychology: Why We Skip Rules", type: "Article", link: "https://www.tradingview.com/news/" },
        { title: "Risk Management 101", type: "Video", link: "https://www.youtube.com/results?search_query=trading+risk+management" }
    ];

    let mistakeHtml = `
        <div style="margin-bottom: 16px; padding: 12px; background: rgba(76, 175, 80, 0.1); border-left: 3px solid var(--success); border-radius: 4px;">
            <div style="font-size: 0.75rem; color: var(--success); font-weight: bold; margin-bottom: 4px;">PERFORMANCE CHECK</div>
            <p style="font-size: 0.8rem; color: var(--text-primary); margin: 0;">Perfect execution! No rules were skipped in these trades.</p>
        </div>
    `;

    if (mistakeEntries.length > 0) {
        mistakeHtml = `
            <div style="margin-bottom: 16px; padding: 12px; background: rgba(255, 76, 76, 0.1); border-left: 3px solid var(--error); border-radius: 4px;">
                <div style="font-size: 0.75rem; color: var(--error); font-weight: bold; margin-bottom: 4px;">IDENTIFIED WEAKNESSES</div>
                <ul style="font-size: 0.8rem; padding-left: 16px; color: var(--text-primary); margin: 0;">
                    ${mistakeEntries.slice(0, 3).map(m => `<li>Skipped "${m[0]}" (${m[1]} times)</li>`).join('')}
                </ul>
            </div>
        `;
    }

    if (topMistake) {
        resources.unshift({
            title: `Mastering: ${topMistake[0]}`,
            type: "Featured Video",
            link: `https://www.youtube.com/results?search_query=trading+${topMistake[0].replace(/\s+/g, '+')}`
        });
    }

    eduList.innerHTML = mistakeHtml + resources.map(res => `
        <div class="history-item" style="cursor: pointer; padding: 8px; background: rgba(255,255,255,0.03);" onclick="window.open('${res.link}', '_blank')">
            <div style="font-size: 0.85rem; font-weight: 600;">${res.title}</div>
            <div style="font-size: 0.7rem; color: var(--accent-color);">${res.type}</div>
        </div>
    `).join('');
}

/**
 * Outcome Modal & AI
 */
let selectedTradeId = null;

window.openOutcomeModal = function(id) {
    selectedTradeId = id;
    const trade = tradesHistory.find(t => t.id === id);
    if (!trade) return;

    document.getElementById('modal-trade-title').textContent = `${trade.asset} - ${trade.session}`;
    document.getElementById('outcome-modal').classList.add('active');
    
    // Populate Trade Logs (NEW)
    const logContent = document.getElementById('trade-log-content');
    logContent.innerHTML = `
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 8px;">
            <div><strong>Entry:</strong> ${trade.entryPrice}</div>
            <div><strong>Strategy:</strong> ${trade.strategy}</div>
            <div><strong>TP:</strong> ${trade.takeProfit}</div>
            <div><strong>SL:</strong> ${trade.stopLoss}</div>
        </div>
        <div style="margin-top: 8px;"><strong>Rules Followed:</strong> ${trade.rulesFollowed.join(', ') || 'None'}</div>
    `;
    document.getElementById('trade-log-ss').src = trade.screenshot || '';

    // Reset AI display
    document.getElementById('ai-result-display').style.display = 'none';
    document.getElementById('ai-loading').style.display = 'none';
    
    // Show/Hide Outcome Buttons
    const btnContainer = document.querySelector('.outcome-btn').parentElement;
    if (trade.outcome) {
        btnContainer.style.display = 'none';
        showAIResult(trade.aiAnalysis, trade.aiChecklist);
    } else {
        btnContainer.style.display = 'flex';
    }
};

document.querySelectorAll('.outcome-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
        const outcome = btn.getAttribute('data-outcome');
        const tradeIndex = tradesHistory.findIndex(t => t.id === selectedTradeId);
        if (tradeIndex === -1) return;

        tradesHistory[tradeIndex].outcome = outcome;
        saveData();
        renderHistory();
        renderInsights();

        // Run AI Analysis
        const loadingDiv = document.getElementById('ai-loading');
        const resultDiv = document.getElementById('ai-result-display');
        const aiTyping = loadingDiv.querySelector('.ai-typing');
        
        loadingDiv.style.display = 'block';
        resultDiv.style.display = 'none';
        aiTyping.textContent = 'AI Model analyzing...';
        aiTyping.style.color = 'var(--text-primary)';
        
        try {
            const result = await AIEngine.analyzeTrade(tradesHistory[tradeIndex], tradesHistory);
            tradesHistory[tradeIndex].aiAnalysis = result.analysis;
            tradesHistory[tradeIndex].aiChecklist = result.checklist;
            
            userSettings.activeChecklist = result.checklist;
            saveData();
            renderActiveChecklist();

            if (selectedTradeId === trade.id) {
                showAIResult(result.analysis, result.checklist);
            }
        } catch (e) {
            console.error('AI Processing Error:', e);
            aiTyping.textContent = 'Record Stored. AI analysis will appear in History once model finishes loading.';
            aiTyping.style.color = 'var(--accent-color)';
            // Ensure we hide the loading bar but keep the message
            document.getElementById('ai-progress').style.display = 'none';
        }
    });
});

function showAIResult(analysis, checklist) {
    document.getElementById('ai-loading').style.display = 'none';
    document.getElementById('ai-result-display').style.display = 'block';
    document.getElementById('ai-analysis-text').textContent = analysis;
    document.getElementById('ai-checklist-preview').innerHTML = checklist.map(item => `<li>${item}</li>`).join('');
}
