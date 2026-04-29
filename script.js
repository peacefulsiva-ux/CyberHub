// ============ CYBERHUB ENHANCED SCRIPT ============

// Initialize Stats from LocalStorage
let total = parseInt(localStorage.getItem('cyberTotal') || '0');
let aiCount = parseInt(localStorage.getItem('cyberAI') || '0');
let humanCount = parseInt(localStorage.getItem('cyberHuman') || '0');
let analysisHistory = JSON.parse(localStorage.getItem('cyberHistory') || '[]');
let currentAnalysis = null;
let autoSaveEnabled = true;
let soundEnabled = true;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    updateStatsUI();
    log('info', 'System initialized');
    log('ready', 'Ready for analysis');
    checkAutoSave();
    setupEventListeners();
});

// ============ EVENT LISTENERS ============
function setupEventListeners() {
    // Text input events
    const textInput = document.getElementById('textInput');
    if (textInput) {
        textInput.addEventListener('input', syncStats);
        textInput.addEventListener('paste', () => setTimeout(syncStats, 100));
    }
    
    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyboardShortcuts);
    
    // Modal close on escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal.active').forEach(m => {
                m.classList.remove('active');
            });
        }
    });
    
    // Close modal on outside click
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-backdrop')) {
            e.target.closest('.modal').classList.remove('active');
        }
    });
    
    // Auto-save toggle
    const autoSaveToggle = document.getElementById('autoSave');
    if (autoSaveToggle) {
        autoSaveToggle.addEventListener('change', (e) => {
            autoSaveEnabled = e.target.checked;
            localStorage.setItem('autoSaveEnabled', autoSaveEnabled);
        });
    }
    
    // Sound effects toggle
    const soundToggle = document.getElementById('soundEffects');
    if (soundToggle) {
        soundToggle.addEventListener('change', (e) => {
            soundEnabled = e.target.checked;
            localStorage.setItem('soundEnabled', soundEnabled);
        });
    }
}

function checkAutoSave() {
    autoSaveEnabled = localStorage.getItem('autoSaveEnabled') !== 'false';
    soundEnabled = localStorage.getItem('soundEnabled') !== 'false';
    
    const autoSaveEl = document.getElementById('autoSave');
    const soundEl = document.getElementById('soundEffects');
    
    if (autoSaveEl) autoSaveEl.checked = autoSaveEnabled;
    if (soundEl) soundEl.checked = soundEnabled;
}

function handleKeyboardShortcuts(e) {
    // Ctrl+Enter to run analysis
    if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        runAnalysis();
    }
    // Ctrl+L to clear input
    if (e.ctrlKey && e.key === 'l') {
        e.preventDefault();
        clearInput();
    }
    // Ctrl+S to save (manual trigger)
    if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        if (currentAnalysis) {
            exportReport('json');
        }
    }
    // Ctrl+H to open history
    if (e.ctrlKey && e.key === 'h') {
        e.preventDefault();
        openModal('historyModal');
    }
    // F11 for fullscreen
    if (e.key === 'F11') {
        e.preventDefault();
        toggleFullscreen();
    }
}

// ============ CORE FUNCTIONS ============

function syncStats() {
    const text = document.getElementById("textInput").value;
    const charDisplay = document.getElementById("charDisplay");
    const wordDisplay = document.getElementById("wordDisplay");
    const lineDisplay = document.getElementById("lineDisplay");
    
    if (charDisplay) charDisplay.innerText = text.length;
    
    // Word count
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    if (wordDisplay) wordDisplay.innerText = words;
    
    // Line count
    const lines = text.split('\n').length;
    if (lineDisplay) lineDisplay.innerText = lines;
    
    // Auto-save draft if enabled
    if (autoSaveEnabled && text.length > 10) {
        localStorage.setItem('cyberDraft', text);
    }
}

function log(type, msg) {
    const term = document.getElementById("terminalLog");
    if (term) {
        term.innerHTML += `<div class="log-entry ${type}">${msg}</div>`;
        term.scrollTop = term.scrollHeight;
    }
    // Play sound if enabled
    if (soundEnabled && type === 'error') {
        playSound('error');
    }
}

function clearLog() {
    const term = document.getElementById("terminalLog");
    if (term) {
        term.innerHTML = '';
        log('info', 'Log cleared');
    }
}

function playSound(type) {
    // Simple audio feedback using Web Audio API
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        if (type === 'error') {
            oscillator.frequency.value = 200;
            oscillator.type = 'square';
        } else {
            oscillator.frequency.value = 800;
            oscillator.type = 'sine';
        }
        
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.1);
    } catch (e) {
        // Audio not supported
    }
}

// ============ ANALYSIS ============

async function runAnalysis() {
    const text = document.getElementById("textInput").value;
    if (text.length < 10) return showToast("Input too short for analysis", "error");

    // UI Reset
    const btn = document.getElementById("scanBtn");
    
    if (!btn) {
        showToast("UI elements not found", "error");
        return;
    }
    
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing...';
    
    log('info', 'Initializing analysis...');

    // Calculate local metrics
    const localMetrics = calculateLocalMetrics(text);
    updateLocalMetrics(localMetrics);

    try {
        const apiEndpoint = document.getElementById('apiEndpoint')?.value || 'http://localhost:3000/analyze';
        
        log('info', `Sending to ${apiEndpoint}...`);
        
        const res = await fetch(apiEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text })
        });

        if (!res.ok) {
            throw new Error(`HTTP ${res.status}: ${res.statusText}`);
        }

        const data = await res.json();
        
        // Validate response
        if (!data.aiProbability && data.aiProbability !== 0) {
            throw new Error("Invalid response from server");
        }
        
        // Update Score Ring
        const score = data.aiProbability || 0;
        updateScoreDisplay(score, data.verdict);
        
        // Confidence (simulated based on text length)
        const confidence = Math.min(95, 50 + (text.length / 100));
        updateConfidence(confidence);

        // Store current analysis
        currentAnalysis = { text, score, verdict: data.verdict, date: new Date() };
        
        // Logic for stats
        total++;
        if (score > 60) {
            aiCount++;
        } else {
            humanCount++;
        }
        saveStats();
        
        // Save to history
        saveToHistory(text.substring(0, 50), score, data.verdict);
        
        // Clear draft
        localStorage.removeItem('cyberDraft');
        
        log('info', `Analysis complete. Probability: ${score}%`);
        log('info', `Verdict: ${data.verdict}`);
        log('success', 'Report Generated');
        showToast("Analysis Complete");

    } catch (err) {
        log('error', 'Connection failed - ' + err.message);
        showToast("Server unavailable, using local analysis", "error");
        
        // Fallback to local analysis
        runLocalAnalysis(text);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-wave-square"></i> Analyze Text';
        }
    }
}

function updateScoreDisplay(score, verdict) {
    const scoreNum = document.getElementById("scoreNum");
    const scoreFill = document.getElementById("scoreFill");
    const verdictBadge = document.getElementById("verdictBadge");
    
    // Update score number
    if (scoreNum) scoreNum.innerText = score;
    
    // Update ring progress (339.292 is the circumference of r=54)
    if (scoreFill) {
        const offset = 339.292 - (339.292 * score) / 100;
        scoreFill.style.strokeDashoffset = offset;
        
        // Color based on score
        const color = score > 60 ? '#ef4444' : '#6366f1';
        scoreFill.style.stroke = color;
    }
    
    // Update verdict badge
    if (verdictBadge) {
        verdictBadge.innerText = verdict || (score > 60 ? 'AI Generated' : 'Human Written');
        verdictBadge.style.color = score > 60 ? '#ef4444' : '#22c55e';
    }
}

function updateConfidence(confidence) {
    const confFill = document.getElementById('confidenceFill');
    const confVal = document.getElementById('confidenceValue');
    
    if (confFill) confFill.style.width = confidence + '%';
    if (confVal) confVal.innerText = Math.round(confidence) + '%';
}

// Fallback local analysis when server is unavailable
function runLocalAnalysis(text) {
    log('info', 'Running local analysis...');
    
    const metrics = calculateLocalMetrics(text);
    
    // Simple heuristic-based scoring
    let aiScore = 30; // Base score
    
    // Adjust based on patterns
    if (metrics.patternScore > 50) aiScore += 20;
    if (metrics.vocabScore > 70) aiScore += 15;
    if (metrics.repetitionScore > 10) aiScore += 15;
    
    // Cap at 95
    aiScore = Math.min(95, aiScore);
    
    const score = aiScore;
    const verdict = score > 60 ? 'AI Generated' : 'Human Written';
    
    // Update UI
    updateScoreDisplay(score, verdict);
    
    // Update confidence
    updateConfidence(60);
    
    // Store analysis
    currentAnalysis = { text, score, verdict, date: new Date(), local: true };
    
    // Update stats
    total++;
    if (score > 60) aiCount++;
    else humanCount++;
    saveStats();
    
    // Save to history
    saveToHistory(text.substring(0, 50), score, verdict);
    
    log('info', `Local analysis complete. Probability: ${score}%`);
    log('info', `Verdict: ${verdict} (Local Mode)`);
    showToast("Analysis complete (Local Mode)");
}

function calculateLocalMetrics(text) {
    if (!text || text.length === 0) {
        return { patternScore: 0, vocabScore: 0, complexityScore: 0, repetitionScore: 0 };
    }
    
    // Pattern analysis (simple heuristics)
    const patterns = {
        repetitive: (text.match(/(.)\1{3,}/g) || []).length,
        formal: (text.match(/\b(therefore|furthermore|consequently|however|moreover|additionally)\b/gi) || []).length,
        technical: (text.match(/\b(algorithm|database|function|variable|system|implementation|optimization|methodology)\b/gi) || []).length,
        aiIndicators: (text.match(/\b(it is important to note|as mentioned previously|in conclusion|it is worth noting)\b/gi) || []).length,
        bulletPoints: (text.match(/^[\s]*[-•*]\s+/gm) || []).length,
        numberedLists: (text.match(/^[\s]*\d+[\.\\)]\s+/gm) || []).length
    };
    
    // Vocabulary score (unique words / total words)
    const words = text.toLowerCase().split(/[\s.,!?;:()[\]{}]+/).filter(w => w.length > 0);
    const uniqueWords = new Set(words.filter(w => w.length > 2));
    const vocabScore = words.length > 0 ? Math.round((uniqueWords.size / words.length) * 100) : 0;
    
    // Complexity (avg word length)
    const avgWordLength = words.length > 0 
        ? words.reduce((sum, w) => sum + w.length, 0) / words.length 
        : 0;
    const complexityScore = Math.round(avgWordLength * 10);
    
    // Repetition rate
    const repetitionScore = Math.min(100, Math.round((patterns.repetitive / Math.max(text.length, 1)) * 1000));
    
    // Calculate overall pattern score
    const patternScore = Math.min(100, 
        patterns.formal * 8 + 
        patterns.technical * 6 + 
        patterns.aiIndicators * 12 +
        patterns.bulletPoints * 3 +
        patterns.numberedLists * 3
    );
    
    return {
        patternScore,
        vocabScore,
        complexityScore,
        repetitionScore,
        formalCount: patterns.formal,
        technicalCount: patterns.technical,
        aiIndicatorCount: patterns.aiIndicators
    };
}

function updateLocalMetrics(metrics) {
    const elements = {
        patternScore: document.getElementById("patternScore"),
        vocabScore: document.getElementById("vocabScore"),
        complexityScore: document.getElementById("complexityScore"),
        repetitionScore: document.getElementById("repetitionScore")
    };
    
    const bars = {
        patternBar: document.getElementById("patternBar"),
        vocabBar: document.getElementById("vocabBar"),
        complexityBar: document.getElementById("complexityBar"),
        repetitionBar: document.getElementById("repetitionBar")
    };
    
    if (elements.patternScore) elements.patternScore.innerText = metrics.patternScore + '%';
    if (elements.vocabScore) elements.vocabScore.innerText = metrics.vocabScore + '%';
    if (elements.complexityScore) elements.complexityScore.innerText = metrics.complexityScore;
    if (elements.repetitionScore) elements.repetitionScore.innerText = metrics.repetitionScore + '%';
    
    // Update metric bars
    if (bars.patternBar) bars.patternBar.style.width = metrics.patternScore + '%';
    if (bars.vocabBar) bars.vocabBar.style.width = metrics.vocabScore + '%';
    if (bars.complexityBar) bars.complexityBar.style.width = Math.min(100, metrics.complexityScore) + '%';
    if (bars.repetitionBar) bars.repetitionBar.style.width = metrics.repetitionScore + '%';
}

// ============ HISTORY ============

function saveToHistory(preview, score, verdict) {
    const entry = {
        id: Date.now(),
        date: new Date().toLocaleString(),
        preview: preview || 'No preview',
        score: score || 0,
        verdict: verdict || 'UNKNOWN'
    };
    
    analysisHistory.unshift(entry);
    if (analysisHistory.length > 50) analysisHistory.pop(); // Keep last 50
    
    try {
        localStorage.setItem('cyberHistory', JSON.stringify(analysisHistory));
    } catch (e) {
        log('error', 'Failed to save history: ' + e.message);
    }
}

function loadHistory() {
    const list = document.getElementById('historyList');
    if (!list) return;
    
    if (analysisHistory.length === 0) {
        list.innerHTML = '<div class="history-empty">No analysis history yet</div>';
        return;
    }
    
    list.innerHTML = analysisHistory.map(item => `
        <div class="history-item ${item.score > 60 ? 'ai' : 'human'}" onclick="loadHistoryItem(${item.id})">
            <div class="history-item-header">
                <span class="history-date">${item.date}</span>
                <span class="history-score">${item.score}%</span>
            </div>
            <div class="history-preview">${escapeHtml(item.preview)}...</div>
            <div class="history-verdict">${item.verdict}</div>
        </div>
    `).join('');
}

function loadHistoryItem(id) {
    const item = analysisHistory.find(h => h.id === id);
    if (item) {
        const textInput = document.getElementById("textInput");
        if (textInput) {
            textInput.value = item.preview;
            syncStats();
        }
        closeModal('historyModal');
        showToast('History item loaded');
    }
}

function clearHistory() {
    if (confirm('Are you sure you want to clear all history?')) {
        analysisHistory = [];
        localStorage.setItem('cyberHistory', JSON.stringify(analysisHistory));
        loadHistory();
        showToast('History cleared');
        log('info', 'History cleared');
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ============ MODALS ============

function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    
    // Focus first input in modal
    setTimeout(() => {
        const firstInput = modal.querySelector('input, select, textarea');
        if (firstInput) firstInput.focus();
    }, 100);
    
    if (id === 'historyModal') loadHistory();
}

function closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    
    // Return focus to trigger element
    const trigger = modal.dataset.trigger;
    if (trigger) {
        const el = document.querySelector(trigger);
        if (el) el.focus();
    }
}

// Close modal on outside click
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
        e.target.classList.remove('active');
        e.target.setAttribute('aria-hidden', 'true');
    }
});

// Close modal on escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal.active').forEach(m => {
            m.classList.remove('active');
            m.setAttribute('aria-hidden', 'true');
        });
    }
});

// ============ QUICK ACTIONS ============

function clearInput() {
    document.getElementById("textInput").value = "";
    syncStats();
    showToast('Input cleared');
}

async function pasteFromClipboard() {
    try {
        const text = await navigator.clipboard.readText();
        document.getElementById("textInput").value = text;
        syncStats();
        showToast('Pasted from clipboard');
    } catch(err) {
        showToast('Clipboard access denied', 'error');
    }
}

function sampleText() {
    const samples = {
        ai: "The implementation of machine learning algorithms requires careful consideration of various parameters. Furthermore, the optimization process involves multiple iterations to achieve optimal performance. Consequently, the system must be designed with scalability in mind.",
        human: "I was walking down the street when I saw the most beautiful sunset. The colors were amazing - oranges and pinks blending together. It made me stop and just admire it for a while. Sometimes you just need to appreciate the simple things in life."
    };
    
    const choice = confirm('OK for AI sample, Cancel for Human sample') ? 'ai' : 'human';
    document.getElementById("textInput").value = samples[choice];
    syncStats();
    showToast('Sample text loaded');
}

// ============ TOOLBAR ACTIONS ============

function insertTemplate(type) {
    const templates = {
        email: "Subject: Project Update\n\nDear Team,\n\nI wanted to provide you with an update on our current progress...\n\nBest regards",
        article: "Breaking News: Technology Revolution\n\nIn a groundbreaking development, researchers have announced...\n\nThis marks a significant milestone in the field of...",
        code: "function calculateSum(numbers) {\n  let total = 0;\n  for(let i = 0; i < numbers.length; i++) {\n    total += numbers[i];\n  }\n  return total;\n}",
        social: "Just had an amazing coffee ☕️ The weather is perfect today! Feeling grateful for this moment. #blessed #morningvibes"
    };
    
    document.getElementById("textInput").value = templates[type] || '';
    syncStats();
    showToast(`${type} template inserted`);
}

function wordCount() {
    const text = document.getElementById("textInput").value;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    const lines = text.split('\n').length;
    
    showToast(`Words: ${words} | Chars: ${chars} | Lines: ${lines}`);
}

function detectLanguage() {
    // Simple language detection based on common words
    const text = document.getElementById("textInput").value.toLowerCase();
    
    const languages = {
        English: ['the', 'is', 'are', 'was', 'were', 'have', 'has', 'been'],
        Spanish: ['el', 'la', 'los', 'las', 'es', 'son', 'está', 'son'],
        French: ['le', 'la', 'les', 'est', 'sont', 'avec', 'pour'],
        German: ['der', 'die', 'das', 'ist', 'sind', 'mit', 'für']
    };
    
    let maxScore = 0;
    let detected = 'Unknown';
    
    for(const [lang, words] of Object.entries(languages)) {
        const score = words.filter(w => text.includes(w)).length;
        if(score > maxScore) {
            maxScore = score;
            detected = lang;
        }
    }
    
    showToast(`Detected: ${detected}`);
}

// ============ EXPORT ============

function exportReport(format) {
    const text = document.getElementById("textInput")?.value || '';
    const scoreEl = document.getElementById("scoreNum");
    const verdictEl = document.getElementById("verdictBadge");
    
    const score = scoreEl?.innerText || '0';
    const verdict = verdictEl?.innerText || 'UNKNOWN';
    
    if (!currentAnalysis && text.length < 10) {
        showToast('No analysis to export', 'error');
        return;
    }
    
    let content = '';
    let filename = `cyberhub-report-${Date.now()}`;
    let mimeType = 'text/plain';
    
    switch (format) {
        case 'json':
            content = JSON.stringify({
                text: text,
                score: score,
                verdict: verdict,
                date: new Date().toISOString(),
                metrics: {
                    patternScore: document.getElementById("patternScore")?.innerText,
                    vocabScore: document.getElementById("vocabScore")?.innerText,
                    complexityScore: document.getElementById("complexityScore")?.innerText,
                    repetitionScore: document.getElementById("repetitionScore")?.innerText
                }
            }, null, 2);
            filename += '.json';
            mimeType = 'application/json';
            break;
        case 'csv':
            content = 'Date,Score,Verdict,Text\n';
            content += `"${new Date().toISOString()}","${score}","${verdict}","${text.replace(/"/g, '""').substring(0, 500)}"`;
            filename += '.csv';
            mimeType = 'text/csv';
            break;
        case 'txt':
            content = `CYBERHUB ANALYSIS REPORT\n`;
            content += `========================\n`;
            content += `Date: ${new Date().toLocaleString()}\n`;
            content += `AI Probability: ${score}%\n`;
            content += `Verdict: ${verdict}\n`;
            content += `========================\n\n`;
            content += `ANALYZED TEXT:\n${text}\n\n`;
            content += `METRICS:\n`;
            content += `- Pattern Score: ${document.getElementById("patternScore")?.innerText || '--'}\n`;
            content += `- Vocabulary Score: ${document.getElementById("vocabScore")?.innerText || '--'}\n`;
            content += `- Complexity Index: ${document.getElementById("complexityScore")?.innerText || '--'}\n`;
            content += `- Repetition Rate: ${document.getElementById("repetitionScore")?.innerText || '--'}\n`;
            filename += '.txt';
            break;
        case 'pdf':
            // For PDF, we'll create a print-friendly version
            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <html>
                <head><title>CyberHub Report</title>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 20px; max-width: 800px; margin: 0 auto; }
                    h1 { color: #6366f1; }
                    .metric { margin: 10px 0; }
                    .score { font-size: 24px; font-weight: bold; }
                </style>
                </head>
                <body>
                    <h1>CYBERHUB ANALYSIS REPORT</h1>
                    <p><strong>Date:</strong> ${new Date().toLocaleString()}</p>
                    <p><strong>AI Probability:</strong> <span class="score">${score}%</span></p>
                    <p><strong>Verdict:</strong> ${verdict}</p>
                    <hr>
                    <pre style="white-space: pre-wrap; word-wrap: break-word;">${text}</pre>
                </body>
                </html>
            `);
            printWindow.document.close();
            printWindow.print();
            closeModal('exportModal');
            showToast('PDF ready for printing');
            return;
    }
    
    // Download
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    
    closeModal('exportModal');
    showToast(`Report exported as ${format.toUpperCase()}`);
    log('info', `Report exported: ${filename}`);
}

// ============ SETTINGS ============

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            showToast('Fullscreen not supported', 'error');
        });
    } else {
        document.exitFullscreen();
    }
}

// Load draft on startup
function loadDraft() {
    const draft = localStorage.getItem('cyberDraft');
    if (draft && draft.length > 10) {
        const textInput = document.getElementById("textInput");
        if (textInput && !textInput.value) {
            textInput.value = draft;
            syncStats();
            log('info', 'Draft restored from auto-save');
        }
    }
}

// ============ STATS ============

function saveStats() {
    try {
        localStorage.setItem('cyberTotal', total);
        localStorage.setItem('cyberAI', aiCount);
        localStorage.setItem('cyberHuman', humanCount);
    } catch (e) {
        console.error('Failed to save stats:', e);
    }
}

function updateStatsUI() {
    const elements = {
        countTotal: document.getElementById("countTotal"),
        countAI: document.getElementById("countAI"),
        countHuman: document.getElementById("countHuman")
    };
    
    if (elements.countTotal) elements.countTotal.innerText = total;
    if (elements.countAI) elements.countAI.innerText = aiCount;
    if (elements.countHuman) elements.countHuman.innerText = humanCount;
}

function resetStats() {
    if (confirm('Reset all statistics? This cannot be undone.')) {
        total = 0;
        aiCount = 0;
        humanCount = 0;
        saveStats();
        showToast('Statistics reset');
        log('info', 'Statistics reset');
    }
}

function showToast(msg, type = "success") {
    const t = document.getElementById("toast");
    if (!t) return;
    
    t.innerText = msg;
    t.className = 'toast';
    if (type === "error") {
        t.classList.add('error');
    }
    
    // Trigger reflow
    t.offsetHeight;
    
    t.classList.add("show");
    
    // Clear any existing timeout
    if (t.hideTimeout) clearTimeout(t.hideTimeout);
    
    t.hideTimeout = setTimeout(() => {
        t.classList.remove("show");
    }, 3000);
}

// ============ MENU NAVIGATION ============

function switchPanel(panelName) {
    // Remove active from all menu items
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    
    // Add active to clicked item
    const clickedItem = document.querySelector(`.menu-item[data-panel="${panelName}"]`);
    if (clickedItem) {
        clickedItem.classList.add('active');
    }
    
    log('info', `Switched to panel: ${panelName}`);
}

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
    loadTheme();
    loadDraft();
    updateStatsUI();
    log('system', 'System initialized...');
    log('ready', 'Ready for input...');
});