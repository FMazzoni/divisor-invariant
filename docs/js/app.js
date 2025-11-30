/**
 * Main Application
 * Manages Pyodide, data loading, charts, and UI interactions
 */

// Application state
const AppState = {
    pyodide: null,
    dataLoader: null,
    gridRenderer: null,
    statsCharts: null,
    maxNumber: 1_000_000,
    startNumber: 0,
    pyodideLoading: false,
    pyodideReady: false
};

/**
 * Initialize Pyodide (loads asynchronously without blocking)
 */
async function initPyodide() {
    if (AppState.pyodideLoading || AppState.pyodideReady) {
        return;
    }
    
    AppState.pyodideLoading = true;
    updatePyodideStatus('Loading Pyodide...');
    
    try {
        console.log('Loading Pyodide...');
        AppState.pyodide = await loadPyodide();
        
        const response = await fetch('pyodide_module.py');
        if (!response.ok) {
            throw new Error(`Failed to load pyodide_module.py: HTTP ${response.status}`);
        }
        const pythonCode = await response.text();
        await AppState.pyodide.runPython(pythonCode);
        
        AppState.pyodideReady = true;
        AppState.pyodideLoading = false;
        updatePyodideStatus('Pyodide ready');
        document.getElementById('investigateBtn').disabled = false;
        console.log('Pyodide loaded successfully');
        
        // Auto-investigate the default number if one is set
        const investigateInput = document.getElementById('investigateNumber');
        if (investigateInput && investigateInput.value) {
            // Small delay to ensure UI is ready
            setTimeout(() => {
                investigateNumber();
            }, 100);
        }
    } catch (error) {
        AppState.pyodideLoading = false;
        updatePyodideStatus('Error loading Pyodide', true);
        console.error('Pyodide loading error:', error);
    }
}

/**
 * Update Pyodide status in UI
 */
function updatePyodideStatus(message, isError = false) {
    const statusSpan = document.getElementById('pyodideStatus');
    if (statusSpan) {
        const className = isError ? 'status-error' : (AppState.pyodideReady ? 'status-ready' : 'status-loading');
        statusSpan.innerHTML = `<span class="${className}"></span>`;
    }
}

/**
 * Load invariant numbers data
 */
async function loadInvariantData() {
    const script = document.createElement('script');
    script.src = 'js/data-loader.js';
    document.head.appendChild(script);
    
    await new Promise((resolve) => {
        script.onload = resolve;
    });
    
    AppState.dataLoader = window.invariantDataLoader;
    await AppState.dataLoader.load();
    AppState.maxNumber = AppState.dataLoader.maxNumber;
    
    return AppState.dataLoader;
}

/**
 * Initialize grid renderer
 */
function initGrid() {
    AppState.gridRenderer = new GridRenderer('gridContainer', AppState.dataLoader, {
        maxNumber: AppState.maxNumber,
        startNumber: AppState.startNumber || 0
    });
}

/**
 * Investigate a number
 */
async function investigateNumber() {
    if (!AppState.pyodide || !AppState.pyodideReady) {
        alert('Pyodide is still loading. Please wait...');
        return;
    }
    
    const num = parseInt(document.getElementById('investigateNumber').value);
    if (isNaN(num) || num < 0) {
        alert('Please enter a valid non-negative number');
        return;
    }
    
    const resultsDiv = document.getElementById('investigationResults');
    resultsDiv.innerHTML = '<div>Analyzing...</div>';
    
    try {
        const result = AppState.pyodide.runPython(`
import json
result = analyze_number(${num})
json.dumps(result)
        `);
        
        const data = JSON.parse(result);
        
        let html = `
            <div class="result-item">
                <span class="label">Number:</span> <span class="value">${data.number}</span>
            </div>
            <div class="result-item">
                <span class="label">Number of Divisors:</span> <span class="value">${data.number_of_divisors}</span>
            </div>
            <div class="result-item">
                <span class="label">Is Divisor Permutation Invariant:</span> 
                <span class="value ${data.is_divisor_permutation_invariant ? 'invariant-yes' : 'invariant-no'}">
                    ${data.is_divisor_permutation_invariant ? 'Yes' : 'No'}
                </span>
            </div>
            <div class="result-item">
                <span class="label">Unique Permutations:</span> <span class="value">${data.unique_permutation_count}</span>
            </div>
            <div class="result-item">
                <span class="label">Permutations:</span>
                <div style="margin-top: 8px; max-height: 200px; overflow-y: auto;">
        `;
        
        data.permutations.forEach(perm => {
            html += `
                <div style="padding: 4px; border-bottom: 1px solid #e9ecef;">
                    ${perm.number}: ${perm.divisors} divisors
                </div>
            `;
        });
        
        html += '</div></div>';
        resultsDiv.innerHTML = html;
    } catch (error) {
        resultsDiv.innerHTML = `<div style="color: #dc2626;">Error: ${error.message}</div>`;
    }
}

/**
 * Event handlers
 */
function setupEventListeners() {
    // Start number
    document.getElementById('updateStartNumber').addEventListener('click', () => {
        const newStart = parseInt(document.getElementById('startNumber').value);
        if (!isNaN(newStart) && newStart >= 0 && newStart < AppState.maxNumber) {
            AppState.startNumber = newStart;
            if (AppState.gridRenderer) {
                AppState.gridRenderer.setStartNumber(newStart);
            }
        } else if (newStart >= AppState.maxNumber) {
            alert(`Start number must be less than ${AppState.maxNumber.toLocaleString()} (max supported range)`);
        }
    });
    
    document.getElementById('startNumber').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            document.getElementById('updateStartNumber').click();
        }
    });
    
    // Reset view
    document.getElementById('resetView').addEventListener('click', () => {
        if (AppState.gridRenderer) {
            AppState.gridRenderer.resetView();
        }
    });
    
    // Number investigator
    document.getElementById('investigateBtn').addEventListener('click', investigateNumber);
    document.getElementById('investigateNumber').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            investigateNumber();
        }
    });
    
    // Window resize
    window.addEventListener('resize', () => {
        if (AppState.gridRenderer) {
            AppState.gridRenderer.resize();
        }
    });
}

/**
 * Setup ResizeObserver to watch for grid container size changes
 */
function setupGridResizeObserver() {
    const gridContainer = document.getElementById('gridContainer');
    if (!gridContainer || !window.ResizeObserver) {
        return;
    }
    
    const resizeObserver = new ResizeObserver(entries => {
        // Debounce resize calls
        clearTimeout(resizeObserver._timeout);
        resizeObserver._timeout = setTimeout(() => {
            if (AppState.gridRenderer) {
                AppState.gridRenderer.resize();
            }
        }, 50);
    });
    
    resizeObserver.observe(gridContainer);
    
    // Also observe the side panel to catch tab changes
    const sidePanel = document.querySelector('.side-panel');
    if (sidePanel) {
        resizeObserver.observe(sidePanel);
    }
}

/**
 * Initialize dark mode
 */
function initDarkMode() {
    // Check for saved theme preference or default to dark mode
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    
    // Setup dark mode toggle
    const toggle = document.getElementById('darkModeToggle');
    if (toggle) {
        toggle.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
        });
    }
}

/**
 * Initialize application
 */
async function init() {
    console.log('Initializing application...');
    
    // Initialize dark mode first
    initDarkMode();
    
    try {
        // Load data
        await loadInvariantData();
        
        // Hide loading overlay (data is loaded, page is usable)
        document.getElementById('loadingOverlay').classList.add('hidden');
        
        // Initialize grid
        initGrid();
        
        // Initialize stats and charts
        if (window.StatsCharts) {
            AppState.statsCharts = new StatsCharts(AppState.dataLoader);
            AppState.statsCharts.initialize();
        }
        
        // Set up event listeners
        setupEventListeners();
        
        // Set random three-digit number as default
        const randomThreeDigit = Math.floor(Math.random() * 900) + 100; // 100-999
        const investigateInput = document.getElementById('investigateNumber');
        if (investigateInput) {
            investigateInput.value = randomThreeDigit;
        }
        
        // Setup tabs
        if (window.setupTabs) {
            window.setupTabs();
        }
        
        // Setup ResizeObserver for grid container to handle side panel size changes
        setupGridResizeObserver();
        
        // Force grid resize multiple times to ensure proper sizing
        // Sometimes the layout needs multiple passes to settle
        setTimeout(() => {
            if (AppState.gridRenderer) {
                AppState.gridRenderer.resize();
            }
        }, 50);
        
        setTimeout(() => {
            if (AppState.gridRenderer) {
                AppState.gridRenderer.resize();
            }
        }, 200);
        
        setTimeout(() => {
            if (AppState.gridRenderer) {
                AppState.gridRenderer.resize();
            }
        }, 500);
        
        // Load Pyodide asynchronously (non-blocking)
        // This will happen in the background and update the UI when ready
        initPyodide().catch(error => {
            console.error('Pyodide initialization error:', error);
        });
        
        console.log('Application initialized');
    } catch (error) {
        console.error('Initialization error:', error);
        document.getElementById('loadingOverlay').innerHTML = 
            '<div class="loading-content"><p style="color: #f87171;">Error loading application. Please refresh the page.</p></div>';
    }
}

// Start the application
init().catch(console.error);
