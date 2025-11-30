/**
 * Stats and Charts Module
 * Provides statistics and visualizations for invariant numbers
 */

class StatsCharts {
    constructor(dataLoader) {
        this.dataLoader = dataLoader;
        this.charts = {};
    }

    /**
     * Get theme-aware colors for charts
     */
    getChartColors() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        if (isDark) {
            return {
                primary: 'rgba(59, 130, 246, 0.6)',
                primaryBorder: 'rgba(59, 130, 246, 1)',
                secondary: 'rgba(34, 197, 94, 0.6)',
                secondaryBorder: 'rgba(34, 197, 94, 1)',
                gridColor: 'rgba(255, 255, 255, 0.1)',
                textColor: 'rgba(233, 236, 239, 0.8)'
            };
        } else {
            return {
                primary: 'rgba(37, 99, 235, 0.6)',
                primaryBorder: 'rgba(37, 99, 235, 1)',
                secondary: 'rgba(22, 163, 74, 0.6)',
                secondaryBorder: 'rgba(22, 163, 74, 1)',
                gridColor: 'rgba(0, 0, 0, 0.1)',
                textColor: 'rgba(33, 37, 41, 0.8)'
            };
        }
    }

    /**
     * Calculate basic statistics
     */
    calculateStats() {
        if (!this.dataLoader || !this.dataLoader.bitmap) {
            return null;
        }

        const maxNumber = this.dataLoader.maxNumber;
        const totalCount = this.dataLoader.count;
        
        // Calculate density
        const density = (totalCount / maxNumber) * 100;
        
        // Count by ranges
        const ranges = [
            { label: '0-999', start: 0, end: 1000 },
            { label: '1K-9K', start: 1000, end: 10000 },
            { label: '10K-99K', start: 10000, end: 100000 },
            { label: '100K-999K', start: 100000, end: 1000000 }
        ];
        
        const countsByRange = ranges.map(range => ({
            ...range,
            count: this.dataLoader.countInRange(range.start, range.end)
        }));

        // Find first and last invariant
        let firstInvariant = null;
        let lastInvariant = null;
        
        for (let i = 0; i < maxNumber; i++) {
            if (this.dataLoader.isInvariant(i)) {
                if (firstInvariant === null) firstInvariant = i;
                lastInvariant = i;
            }
        }

        // Calculate average gap (approximate)
        const avgGap = totalCount > 1 ? (lastInvariant - firstInvariant) / (totalCount - 1) : 0;

        return {
            totalCount,
            maxNumber,
            density: density.toFixed(4),
            firstInvariant,
            lastInvariant,
            avgGap: Math.round(avgGap),
            countsByRange
        };
    }

    /**
     * Render statistics
     */
    renderStats() {
        const stats = this.calculateStats();
        if (!stats) {
            document.getElementById('statsContent').innerHTML = 
                '<div class="chart-message">Loading statistics...</div>';
            return;
        }

        const html = `
            <div class="stats-content">
                <div class="stat-item">
                    <span class="stat-label">Total Invariants</span>
                    <span class="stat-value">${stats.totalCount.toLocaleString()}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Max Number (Range)</span>
                    <span class="stat-value">${stats.maxNumber.toLocaleString()}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Density</span>
                    <span class="stat-value">${stats.density}%</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">First Invariant</span>
                    <span class="stat-value">${stats.firstInvariant !== null ? stats.firstInvariant.toLocaleString() : 'N/A'}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Last Invariant</span>
                    <span class="stat-value">${stats.lastInvariant !== null ? stats.lastInvariant.toLocaleString() : 'N/A'}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Avg Gap</span>
                    <span class="stat-value">~${stats.avgGap.toLocaleString()}</span>
                </div>
            </div>
        `;

        document.getElementById('statsContent').innerHTML = html;
    }

    /**
     * Render distribution chart by range
     */
    renderDistributionChart() {
        const stats = this.calculateStats();
        if (!stats) return;

        const ctx = document.getElementById('distributionChart');
        if (!ctx) return;

        // Destroy existing chart if it exists
        if (this.charts.distribution) {
            this.charts.distribution.destroy();
        }

        const labels = stats.countsByRange.map(r => r.label);
        const data = stats.countsByRange.map(r => r.count);
        const colors = this.getChartColors();

        this.charts.distribution = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Invariant Numbers',
                    data: data,
                    backgroundColor: colors.primary,
                    borderColor: colors.primaryBorder,
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return `Count: ${context.parsed.y.toLocaleString()}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return value.toLocaleString();
                            },
                            color: colors.textColor
                        },
                        grid: {
                            color: colors.gridColor
                        }
                    },
                    x: {
                        ticks: {
                            color: colors.textColor
                        },
                        grid: {
                            color: colors.gridColor
                        }
                    }
                }
            }
        });
    }


    /**
     * Render cumulative chart
     */
    renderCumulativeChart() {
        if (!this.dataLoader || !this.dataLoader.bitmap) return;

        const ctx = document.getElementById('cumulativeChart');
        if (!ctx) return;

        // Destroy existing chart if it exists
        if (this.charts.cumulative) {
            this.charts.cumulative.destroy();
        }

        // Sample cumulative count every 50K numbers
        const sampleSize = 20; // 20 samples across 1M range = 50K per sample
        const step = Math.floor(this.dataLoader.maxNumber / sampleSize);
        const labels = [];
        const cumulative = [];

        let runningTotal = 0;
        for (let i = 0; i < sampleSize; i++) {
            const start = i * step;
            const end = Math.min(start + step, this.dataLoader.maxNumber);
            const count = this.dataLoader.countInRange(start, end);
            runningTotal += count;
            
            labels.push(`${(end / 1000).toFixed(0)}K`);
            cumulative.push(runningTotal);
        }

        const colors = this.getChartColors();
        
        this.charts.cumulative = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Cumulative Count',
                    data: cumulative,
                    borderColor: colors.secondaryBorder,
                    backgroundColor: colors.secondary,
                    borderWidth: 1.5,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return `Total: ${context.parsed.y.toLocaleString()}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return value.toLocaleString();
                            },
                            color: colors.textColor
                        },
                        grid: {
                            color: colors.gridColor
                        }
                    },
                    x: {
                        ticks: {
                            maxTicksLimit: 10,
                            color: colors.textColor
                        },
                        grid: {
                            color: colors.gridColor
                        }
                    }
                }
            }
        });
    }

    /**
     * Render list of invariant numbers in a range
     */
    renderInvariantList(customStart = null, customEnd = null, maxCount = 50) {
        if (!this.dataLoader || !this.dataLoader.bitmap) {
            document.getElementById('invariantList').innerHTML = 
                '<div class="chart-message">Data not loaded</div>';
            return;
        }

        const maxNumber = this.dataLoader.maxNumber;
        let start = customStart !== null ? Math.max(0, Math.min(customStart, maxNumber)) : 0;
        let end = customEnd !== null ? Math.max(start, Math.min(customEnd, maxNumber)) : Math.min(10000, maxNumber);
        
        // Ensure valid range
        if (end <= start) {
            end = Math.min(start + 1000, maxNumber);
        }

        const invariants = [];
        let count = 0;
        
        for (let i = start; i < end && count < maxCount; i++) {
            if (this.dataLoader.isInvariant(i)) {
                invariants.push(i);
                count++;
            }
        }

        const listDiv = document.getElementById('invariantList');
        if (!listDiv) return;

        if (invariants.length === 0) {
            listDiv.innerHTML = `
                <div class="chart-message">
                    No invariant numbers found in range ${start.toLocaleString()} - ${end.toLocaleString()}
                </div>
            `;
            return;
        }

        // Check if there are more numbers beyond what we're showing
        let hasMore = false;
        if (count >= maxCount) {
            // Check if there are more invariants after the last one we found
            for (let i = invariants[invariants.length - 1] + 1; i < end; i++) {
                if (this.dataLoader.isInvariant(i)) {
                    hasMore = true;
                    break;
                }
            }
        }

        let html = `
            <div class="list-header">
                <strong>Found ${invariants.length}${hasMore ? '+' : ''} invariant${invariants.length !== 1 ? 's' : ''} in range ${start.toLocaleString()} - ${end.toLocaleString()}</strong>
            </div>
            <div class="list-items">
        `;

        invariants.forEach(num => {
            html += `
                <div class="list-item" data-number="${num}">
                    <span class="list-number">${num.toLocaleString()}</span>
                </div>
            `;
        });

        if (hasMore) {
            html += `
                <div class="list-more">
                    <small>... and more (showing first ${maxCount})</small>
                </div>
            `;
        }

        html += '</div>';
        listDiv.innerHTML = html;

        // Add click handlers to list items
        listDiv.querySelectorAll('.list-item').forEach(item => {
            item.addEventListener('click', () => {
                const number = parseInt(item.dataset.number);
                const investigateInput = document.getElementById('investigateNumber');
                if (investigateInput) {
                    investigateInput.value = number;
                    // Optionally trigger investigation
                    // investigateInput.dispatchEvent(new Event('change'));
                }
            });
        });
    }

    /**
     * Initialize all stats and charts
     */
    initialize() {
        this.renderStats();
        this.renderDistributionChart();
        this.renderCumulativeChart();
        this.setupListControls();
        
        // Watch for theme changes and update charts
        const observer = new MutationObserver(() => {
            if (this.charts.distribution) {
                this.charts.distribution.destroy();
                this.renderDistributionChart();
            }
            if (this.charts.cumulative) {
                this.charts.cumulative.destroy();
                this.renderCumulativeChart();
            }
        });
        
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['data-theme']
        });
    }


    /**
     * Setup event listeners for invariant list custom range
     */
    setupListControls() {
        const updateBtn = document.getElementById('updateList');
        const startInput = document.getElementById('listStart');
        const endInput = document.getElementById('listEnd');

        if (!updateBtn || !startInput || !endInput) return;

        const updateList = () => {
            const start = parseInt(startInput.value) || 0;
            const end = parseInt(endInput.value) || Math.min(10000, this.dataLoader.maxNumber);
            this.renderInvariantList(start, end, 50);
        };

        updateBtn.addEventListener('click', updateList);
        
        // Allow Enter key to update
        startInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') updateList();
        });
        
        endInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') updateList();
        });
    }

    /**
     * Cleanup charts
     */
    destroy() {
        Object.values(this.charts).forEach(chart => {
            if (chart) chart.destroy();
        });
        this.charts = {};
    }
}

/**
 * Tab management for side panel
 */
function setupTabs() {
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabContents = document.querySelectorAll('.tab-content');

    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const targetTab = button.dataset.tab;

            // Remove active class from all buttons and contents
            tabButtons.forEach(btn => btn.classList.remove('active'));
            tabContents.forEach(content => content.classList.remove('active'));

            // Add active class to clicked button and corresponding content
            button.classList.add('active');
            document.getElementById(`tab-${targetTab}`).classList.add('active');
            
            // Trigger grid resize after tab switch (with small delay to allow layout to settle)
            setTimeout(() => {
                if (window.AppState && window.AppState.gridRenderer) {
                    window.AppState.gridRenderer.resize();
                }
            }, 100);
        });
    });
}

// Export
if (typeof window !== 'undefined') {
    window.StatsCharts = StatsCharts;
    window.setupTabs = setupTabs;
}

