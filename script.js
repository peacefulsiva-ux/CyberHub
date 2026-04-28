// --- Global State ---
let stats = { totalScans: 0, aiDetected: 0, humanDetected: 0 };
let settings = { realTime: true, sound: true, darkMode: true };

// --- Initialize Particles ---
function createParticles() {
    const container = document.getElementById('particles');
    if (!container) return;
    for (let i = 0; i < 20; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        particle.style.left = Math.random() * 100 + '%';
        particle.style.animationDelay = Math.random() * 15 + 's';
        particle.style.animationDuration = (10 + Math.random() * 10) + 's';
        container.appendChild(particle);
    }
}
createParticles();

// --- Toast Notifications ---
function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = { success: '✅', error: '❌', warning: '⚠️' };
    toast.innerHTML = `
        <span class="toast-icon">${icons[type]}</span>
        <span>${message}</span>
    `;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}

// --- Modal Functions ---
function openModal() {
    document.getElementById('settingsModal').classList.add('active');
}
function closeModal() {
    document.getElementById('settingsModal').classList.remove('active');
    showToast('Settings saved!', 'success');
}
function toggleSetting(el) {
    el.classList.toggle('active');
}

// --- Tab Switching ---
function switchTab(tab) {
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    event.target.classList.add('active');
    showToast(`Switched to ${tab}`, 'success');
}
function switchEditorTab(tab) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');
    
    if (tab === 'analysis') {
        document.getElementById('analysisPanel').style.display = 'block';
    } else {
        document.getElementById('analysisPanel').style.display = 'none';
    }
}

// --- Text Formatting ---
function formatText(type) {
    const textarea = document.getElementById('textInput');
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);
    
    if (!selected) return showToast('Select text first', 'warning');
    
    let formatted = selected;
    if (type === 'bold') formatted = `**${selected}**`;
    if (type === 'italic') formatted = `*${selected}*`;
    if (type === 'uppercase') formatted = selected.toUpperCase();
    
    textarea.value = text.substring(0, start) + formatted + text.substring(end);
    updateCounters();
    showToast('Text formatted', 'success');
}

// --- Clear Text ---
function clearText() {
    document.getElementById('textInput').value = '';
    updateCounters();
    showToast('Text cleared', 'success');
}

// --- Sample Text ---
function pasteSample() {
    const samples = [
        "Artificial intelligence has revolutionized the way we approach complex problems. Machine learning algorithms can now process vast amounts of data in seconds, identifying patterns that would take humans decades to discover. The implications of this technology are far-reaching, affecting everything from healthcare to transportation.",
        "In today's fast-paced digital landscape, businesses must adapt quickly to stay competitive. Companies that embrace innovative technologies like AI and cloud computing are seeing significant improvements in efficiency and customer satisfaction. However, this transformation comes with its own set of challenges.",
        "The rapid advancement of technology has fundamentally changed how we communicate and work. Modern collaboration tools enable teams to work seamlessly across geographical boundaries, breaking down traditional barriers. This shift has created new opportunities for remote work and global partnerships."
    ];
    document.getElementById('textInput').value = samples[Math.floor(Math.random() * samples.length)];
    updateCounters();
    showToast('Sample text inserted', 'success');
}

// --- Export Results ---
function exportResults() {
    const text = document.getElementById('textInput').value;
    const prob = document.getElementById('scoreNum').textContent;
    const verdict = document.getElementById('verdict').textContent;
    
    const data = {
        timestamp: new Date().toISOString(),
        text: text,
        aiProbability: prob,
        verdict: verdict
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scribeguard-scan-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Results exported!', 'success');
}

// --- Update Counters ---
function updateCounters() {
    const text = document.getElementById('textInput').value;
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const chars = text.length;
    
    document.getElementById('wordCount').textContent = `${words} Words`;
    
    const counter = document.getElementById('charCounter');
    counter.textContent = `${chars.toLocaleString()} / 10,000 characters`;
    counter.className = 'char-counter';
    if (chars > 9000) counter.classList.add('error');
    else if (chars > 7000) counter.classList.add('warning');
}

// --- Word Counter Logic ---
const textInput = document.getElementById('textInput');
textInput.addEventListener('input', () => {
    updateCounters();
    if (settings.realTime) {
        handleInput();
        updateRealTimeAnalytics();
    }
});

// Initialize counters on load
updateCounters();

// --- Radar Chart Implementation ---
function drawRadar(data) {
    const canvas = document.getElementById('radarChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const center = 110, radius = 80;
    ctx.clearRect(0, 0, 220, 220);

    // Background Web
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let j = 1; j <= 3; j++) {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
            const x = center + (radius * (j / 3)) * Math.cos(i * 2 * Math.PI / 5);
            const y = center + (radius * (j / 3)) * Math.sin(i * 2 * Math.PI / 5);
            ctx.lineTo(x, y);
        }
        ctx.closePath(); ctx.stroke();
    }

    // Data Visualization
    ctx.beginPath();
    ctx.strokeStyle = '#00f2ff';
    ctx.fillStyle = 'rgba(0, 242, 255, 0.2)';
    data.forEach((v, i) => {
        const r = (v / 100) * radius;
        const x = center + r * Math.cos(i * 2 * Math.PI / 5);
        const y = center + r * Math.sin(i * 2 * Math.PI / 5);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath(); ctx.stroke(); ctx.fill();
}

// --- Main Analysis Function ---
function runAnalysis() {
    const text = textInput.value.trim();
    if (text.length < 50) {
        showToast('Please provide more text (min 50 chars)', 'warning');
        return;
    }

    // Add loading state
    const btn = document.querySelector('.scan-btn');
    btn.classList.add('loading');
    btn.textContent = 'Scanning...';
    
    // Progress animation
    const progress = document.getElementById('scanProgress');
    let width = 0;
    const progressInterval = setInterval(() => {
        width += Math.random() * 15;
        if (width > 90) clearInterval(progressInterval);
        progress.style.width = Math.min(width, 90) + '%';
    }, 100);

    // Simulate analysis delay
    setTimeout(() => {
        clearInterval(progressInterval);
        progress.style.width = '100%';
        
        // Generate results
        const prob = Math.floor(Math.random() * 90) + 5;
        const confidence = Math.floor(Math.random() * 30) + 70;
        const complexity = Math.floor(Math.random() * 100);
        
        const circle = document.getElementById('scoreCircle');
        const scoreNum = document.getElementById('scoreNum');
        const verdict = document.getElementById('verdict');
        const badge = document.getElementById('resultBadge');

        // Update Score Circle
        const offset = 283 - (283 * prob) / 100;
        circle.style.strokeDashoffset = offset;
        scoreNum.textContent = prob;

        // Dynamic UI States
        if (prob > 70) {
            circle.style.stroke = '#ff007f';
            verdict.textContent = "AI GENERATED";
            verdict.style.color = '#ff007f';
            badge.textContent = '🤖 AI Detected';
            badge.className = 'badge ai';
            stats.aiDetected++;
        } else {
            circle.style.stroke = '#00f2ff';
            verdict.textContent = "HUMAN SOURCE";
            verdict.style.color = '#00f2ff';
            badge.textContent = '👤 Human Written';
            badge.className = 'badge human';
            stats.humanDetected++;
        }
        badge.style.display = 'inline-block';

        // Update Stats
        stats.totalScans++;
        document.getElementById('totalScans').textContent = stats.totalScans;
        document.getElementById('aiDetected').textContent = stats.aiDetected;
        document.getElementById('humanDetected').textContent = stats.humanDetected;

        // Update Analysis Panel
        document.getElementById('aiProbability').textContent = prob + '%';
        document.getElementById('confidenceScore').textContent = confidence + '%';
        document.getElementById('complexityScore').textContent = complexity;

        // Update Heatmap with animation
        const map = document.getElementById('densityMap');
        map.innerHTML = '';
        for (let i = 0; i < 40; i++) {
            const b = document.createElement('div');
            b.className = 'block';
            setTimeout(() => {
                b.classList.add('active');
                if (Math.random() * 100 < prob) {
                    b.classList.add(prob > 70 ? 'ai-detected' : 'human-detected');
                    b.style.background = (prob > 70) ? '#ff007f' : '#00f2ff';
                }
            }, i * 20);
            map.appendChild(b);
        }

        // Update Chart & History
        const radarData = [
            Math.random() * 100,
            Math.random() * 100,
            Math.random() * 100,
            Math.random() * 100,
            Math.random() * 100
        ];
        drawRadar(radarData);
        
        const stack = document.getElementById('historyStack');
        const item = document.createElement('div');
        item.className = `history-item ${prob > 70 ? 'ai' : 'human'}`;
        const timestamp = new Date().toLocaleTimeString();
        item.innerHTML = `
            <strong>${prob}% Prob.</strong> - ${text.substring(0, 20)}...
            <div class="timestamp">${timestamp}</div>
        `;
        stack.prepend(item);

        // Reset button
        btn.classList.remove('loading');
        btn.textContent = 'Initialize Deep Scan';
        progress.style.width = '0%';

        showToast(`Analysis complete: ${prob > 70 ? 'AI Generated' : 'Human Written'}`, prob > 70 ? 'warning' : 'success');
    }, 1500);
}

// Initial Radar State
drawRadar([45, 60, 55, 70, 50]);
const backdrop = document.getElementById('backdrop');
const cardStack = document.getElementById('cardStack');
const scorePill = document.getElementById('overallScore');

textInput.addEventListener('input', () => {
    handleInput();
    updateRealTimeAnalytics();
});

function handleInput() {
    const text = textInput.value;
    
    // 1. Highlight AI-like sentences
    // For demo purposes, we flag sentences longer than 15 words as "Potentially Robotic"
    const highlightedText = text.replace(/([A-Z][^.!?]{40,}[.!?])/g, '<span class="ai-pattern">$1</span>');
    backdrop.innerHTML = highlightedText;

    // 2. Generate Correction Cards
    const sentences = text.match(/[A-Z][^.!?]*[.!?]/g) || [];
    cardStack.innerHTML = ''; // Clear previous

    if (sentences.length === 0) {
        cardStack.innerHTML = '<div class="empty-state">Start writing to see analysis...</div>';
        return;
    }

    sentences.forEach((s, i) => {
        if (s.length > 60) { // Simulate AI detection for long, complex sentences
            createSuggestionCard("Repetitive Pattern", "This sentence follows a highly predictable AI structure. Try varying the length.");
        }
    });

    // 3. Update Score
    const score = Math.max(100 - (sentences.length * 2), 40);
    scorePill.textContent = `Score: ${score}`;
    scorePill.style.background = score > 70 ? 'var(--green)' : 'var(--magenta)';
}

function createSuggestionCard(title, desc) {
    const card = document.createElement('div');
    card.className = 'suggestion-card';
    card.innerHTML = `
        <h5>${title}</h5>
        <p>${desc}</p>
        <button class="ghost-btn" style="color:var(--cyan); margin-top:10px; cursor:pointer; background:none; border:none; font-size:0.7rem;">ACCEPT CHANGES</button>
    `;
    cardStack.appendChild(card);
}

// Sync Scrolling between textarea and backdrop
textInput.addEventListener('scroll', () => {
    backdrop.scrollTop = textInput.scrollTop;
});

// --- Keyboard Shortcuts ---
document.addEventListener('keydown', (e) => {
    // Ctrl+Enter to run analysis
    if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        runAnalysis();
    }
    // Ctrl+Shift+C to clear
    if (e.ctrlKey && e.shiftKey && e.key === 'C') {
        e.preventDefault();
        clearText();
    }
    // Escape to close modal
    if (e.key === 'Escape') {
        closeModal();
    }
});

// --- Click outside modal to close ---
document.getElementById('settingsModal').addEventListener('click', (e) => {
    if (e.target.id === 'settingsModal') {
        closeModal();
    }
});

// --- Real-time Analytics ---
function updateRealTimeAnalytics() {
    const text = textInput.value;
    if (text.length < 10) return;
    
    // Update radar with live data based on text characteristics
    const words = text.split(/\s+/).filter(Boolean);
    const avgWordLength = words.reduce((a, b) => a + b.length, 0) / (words.length || 1);
    const sentenceCount = (text.match(/[.!?]+/g) || []).length;
    const uniqueWordRatio = new Set(words).size / (words.length || 1);
    
    // Generate metrics
    const metrics = [
        Math.min(avgWordLength * 10, 100),           // Vocabulary complexity
        Math.min(sentenceCount * 15, 100),           // Sentence variety
        Math.min(uniqueWordRatio * 100, 100),        // Lexical diversity
        Math.min((text.length / words.length) * 2, 100), // Average sentence length
        Math.min(text.split(/[A-Z]/).length * 20, 100)  // Capitalization pattern
    ];
    
    drawRadar(metrics);
}

// --- Initialize ---
console.log('%c🛡️ ScribeGuard AI Initialized', 'color: #00f2ff; font-size: 14px; font-weight: bold;');
console.log('%cNeural Forensic Suite v2.4.1', 'color: #8b949e;');