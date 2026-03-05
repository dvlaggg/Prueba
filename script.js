// Global state
let currentData = [];
let chartInstances = {};

// --- Data Input & Processing ---

function processManualData() {
    const input = document.getElementById('manual-data').value;
    const data = input.split(',')
        .map(val => parseFloat(val.trim()))
        .filter(val => !isNaN(val));

    if (data.length < 20) {
        alert('Por favor ingrese al menos 20 datos numéricos válidos.');
        return;
    }

    updateData(data);
}

function generateRandomData() {
    const count = parseInt(document.getElementById('random-count').value);
    const min = parseFloat(document.getElementById('random-min').value);
    const max = parseFloat(document.getElementById('random-max').value);

    if (count < 20) {
        alert('La cantidad mínima es 20.');
        return;
    }

    if (min >= max) {
        alert('El mínimo debe ser menor que el máximo.');
        return;
    }

    const data = Array.from({ length: count }, () => 
        Math.floor(Math.random() * (max - min + 1)) + min
    );

    updateData(data);
}

function updateData(data) {
    currentData = data.sort((a, b) => a - b);
    
    // Update display
    document.getElementById('data-list').innerText = currentData.join(', ');
    document.getElementById('data-count').innerText = `Total: ${currentData.length} datos`;
    document.getElementById('current-data-display').classList.remove('hidden');

    // Show sections
    document.getElementById('descriptive-stats').classList.remove('hidden');
    document.getElementById('frequency-table').classList.remove('hidden');
    document.getElementById('charts').classList.remove('hidden');

    // Run calculations
    calculateStats();
    generateFrequencyTable();
    renderCharts();
}

// --- Descriptive Statistics ---

function calculateStats() {
    const n = currentData.length;
    const sum = currentData.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    
    // Median
    let median;
    if (n % 2 === 0) {
        median = (currentData[n/2 - 1] + currentData[n/2]) / 2;
    } else {
        median = currentData[Math.floor(n/2)];
    }

    // Mode
    const counts = {};
    let maxFreq = 0;
    currentData.forEach(x => {
        counts[x] = (counts[x] || 0) + 1;
        if (counts[x] > maxFreq) maxFreq = counts[x];
    });
    const modes = Object.keys(counts).filter(x => counts[x] === maxFreq);

    // Range
    const min = currentData[0];
    const max = currentData[n - 1];
    const range = max - min;

    // Update UI
    document.getElementById('stat-mean').innerText = mean.toFixed(2);
    document.getElementById('stat-median').innerText = median.toFixed(2);
    document.getElementById('stat-mode').innerText = modes.join(', ');
    document.getElementById('stat-min').innerText = min;
    document.getElementById('stat-max').innerText = max;
    document.getElementById('stat-range').innerText = range;
}

// --- Frequency Table ---

function generateFrequencyTable() {
    const n = currentData.length;
    // Sturges' rule for number of classes (k)
    const k = Math.ceil(1 + 3.322 * Math.log10(n));
    const max = currentData[n - 1];
    const min = currentData[0];
    const range = max - min;
    const amplitude = Math.ceil(range / k);

    const tbody = document.getElementById('freq-table-body');
    tbody.innerHTML = '';

    let currentLimit = min;
    let accumulatedFreq = 0;
    let accumulatedRelFreq = 0;

    // Data for charts
    window.freqData = {
        labels: [],
        fi: [],
        Fi: [],
        midpoints: []
    };

    for (let i = 0; i < k; i++) {
        const lower = currentLimit;
        const upper = currentLimit + amplitude; // Exclusive for last check usually, but simple interval here
        
        // Count frequencies in this range
        // Note: Logic allows upper bound inclusion for the very last interval or standard [ ) notation
        const freq = currentData.filter(x => 
            x >= lower && (i === k - 1 ? x <= upper : x < upper)
        ).length;

        const relFreq = freq / n;
        accumulatedFreq += freq;
        accumulatedRelFreq += relFreq;
        const midpoint = (lower + upper) / 2;

        // Add to chart data
        window.freqData.labels.push(`${lower} - ${upper}`);
        window.freqData.midpoints.push(midpoint);
        window.freqData.fi.push(freq);
        window.freqData.Fi.push(accumulatedFreq);

        const row = `<tr>
            <td>[${lower} - ${upper}${i === k - 1 ? ']' : ')'}</td>
            <td>${freq}</td>
            <td>${relFreq.toFixed(4)}</td>
            <td>${accumulatedFreq}</td>
            <td>${accumulatedRelFreq.toFixed(4)}</td>
        </tr>`;
        tbody.innerHTML += row;

        currentLimit = upper;
    }
}

// --- Charts ---

function renderCharts() {
    const ctxHist = document.getElementById('histogramChart').getContext('2d');
    const ctxPoly = document.getElementById('polygonChart').getContext('2d');
    const ctxOgive = document.getElementById('ogiveChart').getContext('2d');
    const ctxPareto = document.getElementById('paretoChart').getContext('2d');

    // Destroy old charts if exist
    Object.values(chartInstances).forEach(chart => chart.destroy());

    // 1. Histogram
    chartInstances.hist = new Chart(ctxHist, {
        type: 'bar',
        data: {
            labels: window.freqData.labels,
            datasets: [{
                label: 'Frecuencia Absoluta',
                data: window.freqData.fi,
                backgroundColor: 'rgba(37, 99, 235, 0.5)',
                borderColor: 'rgba(37, 99, 235, 1)',
                borderWidth: 1,
                barPercentage: 1.0,
                categoryPercentage: 1.0
            }]
        },
        options: {
            scales: { y: { beginAtZero: true } }
        }
    });

    // 2. Frequency Polygon
    chartInstances.poly = new Chart(ctxPoly, {
        type: 'line',
        data: {
            labels: window.freqData.midpoints, // Uses midpoints (marca de clase)
            datasets: [{
                label: 'Polígono de Frecuencias',
                data: window.freqData.fi,
                borderColor: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.2)',
                tension: 0
            }]
        },
        options: { scales: { y: { beginAtZero: true } } }
    });

    // 3. Ogive
    chartInstances.ogive = new Chart(ctxOgive, {
        type: 'line',
        data: {
            labels: window.freqData.labels, // Upper limits strictly, but labels work for visual
            datasets: [{
                label: 'Frecuencia Acumulada',
                data: window.freqData.Fi,
                borderColor: '#f59e0b',
                fill: false,
                tension: 0.1
            }]
        },
        options: { scales: { y: { beginAtZero: true } } }
    });

    // 4. Pareto (Sorted frequencies)
    // Prepare data: frequencies sorted descending
    const paretoData = window.freqData.fi
        .map((val, idx) => ({ val, label: window.freqData.labels[idx] }))
        .sort((a, b) => b.val - a.val);
    
    // Calculate cumulative percentage for Pareto line
    let paretoSum = 0;
    const totalFreq = window.freqData.Fi[window.freqData.Fi.length - 1];
    const paretoPct = paretoData.map(d => {
        paretoSum += d.val;
        return (paretoSum / totalFreq) * 100;
    });

    chartInstances.pareto = new Chart(ctxPareto, {
        type: 'bar',
        data: {
            labels: paretoData.map(d => d.label),
            datasets: [
                {
                    label: 'Frecuencia',
                    data: paretoData.map(d => d.val),
                    backgroundColor: 'rgba(37, 99, 235, 0.6)',
                    order: 2
                },
                {
                    label: '% Acumulado',
                    data: paretoPct,
                    type: 'line',
                    borderColor: '#ef4444',
                    yAxisID: 'y1',
                    order: 1
                }
            ]
        },
        options: {
            scales: {
                y: { beginAtZero: true },
                y1: {
                    position: 'right',
                    beginAtZero: true,
                    max: 100,
                    grid: { drawOnChartArea: false } // Only show grid for left axis
                }
            }
        }
    });
}

// --- Probability & Sets ---

function showTab(tabId) {
    // Hide all contents
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    
    // Show selected
    document.getElementById(tabId).classList.add('active');
    // Highlight button (simple traverse)
    const buttons = document.querySelectorAll('.tab-btn');
    if (tabId === 'sets') buttons[0].classList.add('active');
    if (tabId === 'combinatorics') buttons[1].classList.add('active');
    if (tabId === 'probability-calc') buttons[2].classList.add('active');
}

function calculateSets() {
    const strA = document.getElementById('set-a').value;
    const strB = document.getElementById('set-b').value;

    const parseSet = (str) => new Set(str.split(',').map(s => s.trim()).filter(s => s !== ''));
    
    const A = parseSet(strA);
    const B = parseSet(strB);
    const U = new Set([...A, ...B]); // Universe relative to input

    // Union
    const union = new Set([...A, ...B]);
    
    // Intersection
    const intersection = new Set([...A].filter(x => B.has(x)));
    
    // Difference A - B
    const diffAB = new Set([...A].filter(x => !B.has(x)));
    
    // Difference B - A
    const diffBA = new Set([...B].filter(x => !A.has(x)));

    const formatSet = (s) => s.size === 0 ? '∅' : `{ ${[...s].join(', ')} }`;

    const resultHTML = `
        <p><strong>Unión (A ∪ B):</strong> ${formatSet(union)}</p>
        <p><strong>Intersección (A ∩ B):</strong> ${formatSet(intersection)}</p>
        <p><strong>Diferencia (A - B):</strong> ${formatSet(diffAB)}</p>
        <p><strong>Diferencia (B - A):</strong> ${formatSet(diffBA)}</p>
    `;

    const resBox = document.getElementById('sets-results');
    resBox.innerHTML = resultHTML;
    resBox.classList.remove('hidden');
}

function factorial(n) {
    if (n < 0) return -1;
    if (n == 0) return 1;
    return n * factorial(n - 1);
}

function calculateCombinatorics() {
    const n = parseInt(document.getElementById('comb-n').value);
    const r = parseInt(document.getElementById('comb-r').value);

    if (isNaN(n) || isNaN(r) || n < 0 || r < 0) {
        alert('Por favor ingrese valores válidos (n ≥ 0, r ≥ 0).');
        return;
    }

    if (r > n) {
        alert('r no puede ser mayor que n.');
        return;
    }

    // Permutation nPr = n! / (n-r)!
    const P = factorial(n) / factorial(n - r);

    // Combination nCr = n! / (r! * (n-r)!)
    const C = factorial(n) / (factorial(r) * factorial(n - r));

    const resBox = document.getElementById('comb-results');
    resBox.innerHTML = `
        <p><strong>Permutaciones (nPr):</strong> ${P}</p>
        <p><strong>Combinaciones (nCr):</strong> ${C}</p>
    `;
    resBox.classList.remove('hidden');
}

function calculateProbability() {
    const fav = parseFloat(document.getElementById('prob-favorable').value);
    const total = parseFloat(document.getElementById('prob-total').value);

    if (isNaN(fav) || isNaN(total) || total <= 0) {
        alert('Ingrese valores válidos. El total debe ser mayor a 0.');
        return;
    }

    if (fav > total) {
        alert('Los casos favorables no pueden superar a los totales.');
        return;
    }

    const prob = fav / total;
    const pct = (prob * 100).toFixed(2);

    const resBox = document.getElementById('prob-results');
    resBox.innerHTML = `
        <p><strong>Probabilidad P(A):</strong> ${prob.toFixed(4)}</p>
        <p><strong>Porcentaje:</strong> ${pct}%</p>
    `;
    resBox.classList.remove('hidden');
}
