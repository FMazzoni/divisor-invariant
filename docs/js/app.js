/**
 * Main Application
 * Manages Pyodide, data loading, charts, and UI interactions
 */

// Attribution information - update here to change attribution site-wide
// DISCOVERER: The person who discovered/identified this sequence (planning OEIS submission)
const DISCOVERER_NAME = "Billy Wehring";
const DISCOVERER_URL = "https://billy-wehring.com";
// DEVELOPER: The person who built this visualization tool
const DEVELOPER_NAME = "Fernando Mazzoni";

// Application state
const AppState = {
    pyodide: null,
    dataLoader: null,
    gridRenderer: null,
    statsCharts: null,
    maxNumber: 1_000_000,
    startNumber: 0,
    pyodideLoading: false,
    pyodideReady: false,
    currentDataset: 'all'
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
async function loadInvariantData(dataset = 'all') {
    // If data loader already exists, just reload with new dataset
    if (AppState.dataLoader) {
        await AppState.dataLoader.load(dataset);
        AppState.maxNumber = AppState.dataLoader.maxNumber;
        AppState.currentDataset = dataset;
        return AppState.dataLoader;
    }
    
    // Otherwise, load the script first
    const script = document.createElement('script');
    script.src = 'js/data-loader.js';
    document.head.appendChild(script);
    
    await new Promise((resolve) => {
        script.onload = resolve;
    });
    
    AppState.dataLoader = window.invariantDataLoader;
    await AppState.dataLoader.load(dataset);
    AppState.maxNumber = AppState.dataLoader.maxNumber;
    AppState.currentDataset = dataset;
    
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
 * Switch dataset and reload all components
 */
async function switchDataset(dataset) {
    if (AppState.currentDataset === dataset) {
        return; // Already on this dataset
    }
    
    // Show loading overlay
    const loadingOverlay = document.getElementById('loadingOverlay');
    loadingOverlay.classList.remove('hidden');
    
    try {
        // Reload data
        await loadInvariantData(dataset);
        
        // Reinitialize grid - clear container and create new renderer
        if (AppState.gridRenderer) {
            // Clear the container
            const gridContainer = document.getElementById('gridContainer');
            if (gridContainer) {
                gridContainer.innerHTML = '';
            }
            // Destroy Konva stages if they exist
            if (AppState.gridRenderer.stage) {
                AppState.gridRenderer.stage.destroy();
            }
            if (AppState.gridRenderer.markersStage) {
                AppState.gridRenderer.markersStage.destroy();
            }
            if (AppState.gridRenderer.markersStageX) {
                AppState.gridRenderer.markersStageX.destroy();
            }
        }
        initGrid();
        
        // Reinitialize stats and charts
        if (window.StatsCharts) {
            if (AppState.statsCharts && typeof AppState.statsCharts.destroy === 'function') {
                AppState.statsCharts.destroy();
            }
            AppState.statsCharts = new StatsCharts(AppState.dataLoader);
            AppState.statsCharts.initialize();
        }
        
        // Update list if it exists
        const updateListBtn = document.getElementById('updateList');
        if (updateListBtn) {
            updateListBtn.click();
        }
        
        // Update subtitle
        const subtitle = document.querySelector('.subtitle');
        if (subtitle) {
            if (dataset === 'smallest') {
                subtitle.textContent = 'Numbers where all permutations of digits have the same number of divisors, and the number is the smallest in its permutation group (up to 1,000,000)';
            } else {
                subtitle.textContent = 'Numbers where all permutations of digits have the same number of divisors (up to 1,000,000)';
            }
        }
        
        // Hide loading overlay
        loadingOverlay.classList.add('hidden');
        
        console.log(`Switched to ${dataset === 'smallest' ? 'smallest' : 'all'} dataset`);
    } catch (error) {
        console.error('Error switching dataset:', error);
        loadingOverlay.classList.add('hidden');
        alert('Error switching dataset. Please refresh the page.');
    }
}

/**
 * Event handlers
 */
function setupEventListeners() {
    // Dataset selector
    const datasetRadios = document.querySelectorAll('input[name="dataset"]');
    datasetRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            if (e.target.checked) {
                switchDataset(e.target.value);
            }
        });
    });
    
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
