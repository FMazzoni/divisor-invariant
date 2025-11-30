/**
 * Grid Renderer using Konva.js
 * Handles all grid rendering, pan, zoom, and hit detection
 */

class GridRenderer {
    constructor(containerId, dataLoader, options = {}) {
        this.dataLoader = dataLoader;
        this.gridWidth = 100; // Locked to 100
        this.maxNumber = options.maxNumber || 1_000_000;
        this.startNumber = options.startNumber || 0;
        this.gridHeight = Math.ceil((this.maxNumber - this.startNumber) / this.gridWidth);
        
        this.zoomLevel = 1.0;
        this.panX = 0;
        this.panY = 0;
        
        this.container = document.getElementById(containerId);
        this.markersContainer = document.getElementById('markersContainer');
        this.markersContainerX = document.getElementById('markersContainerX');
        this.stage = null;
        this.layer = null;
        this.markersStage = null;
        this.markersLayer = null;
        this.markersStageX = null;
        this.markersLayerX = null;
        
        this.init();
    }

    /**
     * Get theme-aware colors for grid cells
     */
    getCellColors() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        if (isDark) {
            return {
                invariant: '#22c55e',      // Green for invariant
                nonInvariant: '#2d2d2d',    // Dark gray for non-invariant
                stroke: '#3a3a3a',         // Border color
                markerText: '#adb5bd',     // Marker text color
                markerLine: '#3a3a3a'      // Marker line color
            };
        } else {
            return {
                invariant: '#16a34a',       // Green for invariant
                nonInvariant: '#f3f4f6',   // Light gray for non-invariant
                stroke: '#e5e7eb',         // Border color
                markerText: '#6c757d',      // Marker text color
                markerLine: '#dee2e6'      // Marker line color
            };
        }
    }

    init() {
        // Wait for container to be properly sized, then initialize
        const initStage = () => {
            // Use requestAnimationFrame to ensure layout is complete
            requestAnimationFrame(() => {
                const rect = this.container.getBoundingClientRect();
                let width = rect.width || this.container.clientWidth;
                let height = rect.height || this.container.clientHeight;
                
                // Fallback if container doesn't have size yet - try to get from parent
                if (width === 0 || height === 0) {
                    const wrapper = this.container.closest('.grid-wrapper');
                    if (wrapper) {
                        const wrapperRect = wrapper.getBoundingClientRect();
                        width = wrapperRect.width || window.innerWidth - 400;
                        height = wrapperRect.height || Math.max(600, window.innerHeight - 300);
                    } else {
                        // Calculate based on viewport minus side panel
                        width = window.innerWidth - 400;
                        height = Math.max(600, window.innerHeight - 300);
                    }
                }
                
                // Ensure we have valid dimensions
                if (width <= 0) width = window.innerWidth - 400;
                if (height <= 0) height = Math.max(600, window.innerHeight - 300);
                
                // Account for scrollbar width (typically 15-17px)
                // Calculate scrollbar width by comparing offsetWidth to clientWidth
                const scrollbarWidth = (this.container.offsetWidth || width) - (this.container.clientWidth || width);
                const adjustedWidth = width - Math.max(scrollbarWidth, 17);
                
                this.stage = new Konva.Stage({
                    container: this.container,
                    width: adjustedWidth,
                    height: height
                });
                
                this.layer = new Konva.Layer();
                this.stage.add(this.layer);
                
                // Initialize Y-axis markers stage (left side)
                if (this.markersContainer) {
                    const markersRect = this.markersContainer.getBoundingClientRect();
                    const markersHeight = markersRect.height || height;
                    this.markersStage = new Konva.Stage({
                        container: this.markersContainer,
                        width: 60, // Fixed width for markers
                        height: markersHeight
                    });
                    
                    this.markersLayer = new Konva.Layer();
                    this.markersStage.add(this.markersLayer);
                }
                
                // Initialize X-axis markers stage (bottom)
                if (this.markersContainerX) {
                    const markersXRect = this.markersContainerX.getBoundingClientRect();
                    let markersXWidth = markersXRect.width || adjustedWidth;
                    // Account for scrollbar in X markers
                    const scrollbarWidthX = (this.markersContainerX.offsetWidth || markersXWidth) - (this.markersContainerX.clientWidth || markersXWidth);
                    markersXWidth = markersXWidth - Math.max(scrollbarWidthX, 17);
                    this.markersStageX = new Konva.Stage({
                        container: this.markersContainerX,
                        width: markersXWidth,
                        height: 30 // Fixed height for X markers
                    });
                    
                    this.markersLayerX = new Konva.Layer();
                    this.markersStageX.add(this.markersLayerX);
                }
                
                // Set up event handlers
                this.setupEvents();
                
                // Initialize pan to show bottom-left (origin)
                this.panY = 0;
                
                // Initial render
                this.render();
            });
        };
        
        // Try immediately, then retry if needed
        if (this.container.clientWidth > 0 && this.container.clientHeight > 0) {
            initStage();
        } else {
            setTimeout(initStage, 100);
        }
    }

    setupEvents() {
        // Pan with scroll wheel (horizontal and vertical)
        this.stage.on('wheel', (e) => {
            e.evt.preventDefault();
            
            const pointer = this.stage.getPointerPosition();
            
            // Zoom with Ctrl/Cmd + wheel
            if (e.evt.ctrlKey || e.evt.metaKey) {
                const oldZoom = this.zoomLevel;
                const zoomFactor = e.evt.deltaY > 0 ? 0.9 : 1.1;
                this.zoomLevel = Math.max(0.1, Math.min(5, this.zoomLevel * zoomFactor));
                
                // Zoom towards mouse position
                if (pointer) {
                    const zoomChange = this.zoomLevel / oldZoom;
                    this.panX = pointer.x - (pointer.x - this.panX) * zoomChange;
                    this.panY = pointer.y - (pointer.y - this.panY) * zoomChange;
                }
            } else {
                // Shift + wheel = horizontal scroll, wheel = vertical scroll
                if (e.evt.shiftKey || Math.abs(e.evt.deltaX) > Math.abs(e.evt.deltaY)) {
                    // Horizontal scroll
                    this.panX -= e.evt.deltaX * 0.5;
                } else {
                    // Vertical scroll (inverted for bottom-left origin)
                    this.panY += e.evt.deltaY * 0.5;
                }
            }
            
            this.render();
        });
        
        // Also handle scroll on the container wrapper for native scrollbars
        const wrapper = this.container.closest('.grid-wrapper');
        if (wrapper) {
            wrapper.addEventListener('wheel', (e) => {
                // Only handle if not over the stage (to avoid double handling)
                if (e.target === wrapper || !wrapper.contains(e.target)) {
                    e.preventDefault();
                    const deltaY = e.deltaY;
                    const deltaX = e.deltaX;
                    
                    if (e.ctrlKey || e.metaKey) {
                        // Zoom
                        const rect = this.stage.getPointerPosition() || { x: this.stage.width() / 2, y: this.stage.height() / 2 };
                        const oldZoom = this.zoomLevel;
                        const zoomFactor = deltaY > 0 ? 0.9 : 1.1;
                        this.zoomLevel = Math.max(0.1, Math.min(5, this.zoomLevel * zoomFactor));
                        
                        const zoomChange = this.zoomLevel / oldZoom;
                        this.panX = rect.x - (rect.x - this.panX) * zoomChange;
                        this.panY = rect.y - (rect.y - this.panY) * zoomChange;
                    } else if (e.shiftKey || Math.abs(deltaX) > Math.abs(deltaY)) {
                        // Horizontal scroll
                        this.panX -= deltaX * 0.5;
                    } else {
                        // Vertical scroll
                        this.panY += deltaY * 0.5;
                    }
                    
                    this.render();
                }
            }, { passive: false });
        }
        
        // Hover detection
        this.stage.on('mousemove', (e) => {
            this.handleHover(e);
        });
        
        this.stage.on('mouseleave', () => {
            document.getElementById('hoverInfo').classList.remove('visible');
        });
    }

    handleHover(e) {
        const pos = this.stage.getPointerPosition();
        if (!pos) return;
        
        const cellSize = this.getCellSize();
        const gridX = Math.floor((pos.x - this.panX) / cellSize);
        const gridBottomY = this.stage.height() - this.panY;
        // Match the drawing logic: screenY = gridBottomY - ((gridY + 1) * cellSize)
        // Solving: gridY = ceil((gridBottomY - pos.y) / cellSize) - 1
        const gridY = Math.ceil((gridBottomY - pos.y) / cellSize) - 1;
        
        if (gridX >= 0 && gridX < this.gridWidth && gridY >= 0 && gridY < this.gridHeight) {
            const num = this.gridToNumber(gridX, gridY);
            if (num >= this.maxNumber) {
                document.getElementById('hoverInfo').classList.remove('visible');
                return;
            }
            
            const isInvariant = this.dataLoader && this.dataLoader.isInvariant(num);
            const hoverInfo = document.getElementById('hoverInfo');
            hoverInfo.innerHTML = `
                <div class="number">Number: ${num}</div>
                <div class="${isInvariant ? 'invariant' : 'not-invariant'}">
                    ${isInvariant ? '✓ Divisor Permutation Invariant' : '✗ Not Invariant'}
                </div>
            `;
            hoverInfo.classList.add('visible');
            
            // Use fixed positioning relative to viewport for proper z-index
            hoverInfo.style.left = `${e.evt.clientX + 15}px`;
            hoverInfo.style.top = `${e.evt.clientY + 15}px`;
        } else {
            document.getElementById('hoverInfo').classList.remove('visible');
        }
    }

    getCellSize() {
        const baseSize = this.stage.width() / this.gridWidth;
        return Math.max(1, baseSize * this.zoomLevel);
    }

    gridToNumber(x, y) {
        return this.startNumber + (y * this.gridWidth + x);
    }

    render() {
        if (!this.layer || !this.stage) return;
        
        // Re-render on theme change
        const cellSize = this.getCellSize();
        const stageWidth = this.stage.width();
        const stageHeight = this.stage.height();
        
        // Calculate visible range - ensure we cover the entire stage
        const padding = 1; // Small padding for edge cases
        
        // X coordinates
        const startX = Math.floor((-this.panX) / cellSize) - padding;
        const endX = Math.ceil((stageWidth - this.panX) / cellSize) + padding;
        
        // Y coordinates (flipped - origin at bottom)
        const gridBottomY = stageHeight - this.panY;
        
        // Calculate which grid rows are visible
        // For gridY, screenY = gridBottomY - (gridY + 1) * cellSize
        const minGridY = Math.floor((gridBottomY - stageHeight) / cellSize) - 1;
        const maxGridY = Math.ceil(gridBottomY / cellSize);
        
        const startY = Math.max(0, minGridY - padding);
        const endY = Math.min(this.gridHeight, maxGridY + padding);
        
        // Clear layer
        this.layer.destroyChildren();
        
        // Render all visible cells in one pass (no batching needed since we removed text)
        const cellsToRender = [];
        
        for (let gridY = startY; gridY < endY; gridY++) {
            for (let gridX = Math.max(0, startX); gridX < Math.min(this.gridWidth, endX); gridX++) {
                const num = this.gridToNumber(gridX, gridY);
                if (num >= this.maxNumber || num < this.startNumber) continue;
                
                const isInvariant = this.dataLoader && this.dataLoader.isInvariant(num);
                const screenX = gridX * cellSize + this.panX;
                const screenY = gridBottomY - ((gridY + 1) * cellSize);
                
                // Only skip if completely off-screen (with small margin)
                if (screenX + cellSize < -10 || screenX > stageWidth + 10 ||
                    screenY + cellSize < -10 || screenY > stageHeight + 10) {
                    continue;
                }
                
                cellsToRender.push({ gridX, gridY, screenX, screenY, isInvariant });
            }
        }
        
        // Render all cells
        const colors = this.getCellColors();
        cellsToRender.forEach(({ screenX, screenY, isInvariant }) => {
            const rect = new Konva.Rect({
                x: screenX,
                y: screenY,
                width: cellSize - (cellSize > 2 ? 1 : 0),
                height: cellSize - (cellSize > 2 ? 1 : 0),
                fill: isInvariant ? colors.invariant : colors.nonInvariant,
                stroke: cellSize > 2 ? colors.stroke : undefined,
                strokeWidth: 0.5,
                listening: false
            });
            
            this.layer.add(rect);
        });
        
        this.layer.draw();
        
        // Render altitude markers
        this.renderMarkers();
        this.renderMarkersX();
        
        // Watch for theme changes
        if (!this._themeObserver) {
            this._themeObserver = new MutationObserver(() => {
                this.render();
            });
            this._themeObserver.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ['data-theme']
            });
        }
    }
    
    renderMarkers() {
        if (!this.markersLayer || !this.markersStage || !this.stage) return;
        
        const cellSize = this.getCellSize();
        const stageHeight = this.stage.height();
        const markersHeight = this.markersStage.height();
        const gridBottomY = stageHeight - this.panY;
        
        // Calculate visible Y range
        const minGridY = Math.floor((gridBottomY - stageHeight) / cellSize) - 1;
        const maxGridY = Math.ceil(gridBottomY / cellSize);
        
        const startY = Math.max(0, minGridY);
        const endY = Math.min(this.gridHeight, maxGridY);
        
        // Clear markers
        this.markersLayer.destroyChildren();
        
        // Determine marker interval based on zoom level
        // At zoom 1.0, show markers every 10 rows
        // At higher zoom, show more markers
        // At lower zoom, show fewer markers
        const baseInterval = 10;
        const markerInterval = Math.max(1, Math.floor(baseInterval / this.zoomLevel));
        
        // Draw markers
        const markersWidth = 60;
        const lineLength = 8;
        const textOffset = 12;
        
        for (let gridY = startY; gridY <= endY; gridY += markerInterval) {
            const num = this.gridToNumber(0, gridY);
            if (num >= this.maxNumber || num < this.startNumber) continue;
            
            // Calculate screen Y position (matching grid coordinate system)
            const screenY = gridBottomY - ((gridY + 1) * cellSize);
            
            // Only draw if visible
            if (screenY < -20 || screenY > stageHeight + 20) continue;
            
            const colors = this.getCellColors();
            
            // Draw horizontal line
            const line = new Konva.Line({
                points: [markersWidth - lineLength, screenY, markersWidth, screenY],
                stroke: colors.markerLine,
                strokeWidth: 1,
                listening: false
            });
            this.markersLayer.add(line);
            
            // Draw number label
            const text = new Konva.Text({
                x: 0,
                y: screenY - 8,
                text: num.toLocaleString(),
                fontSize: 11,
                fontFamily: 'Arial, sans-serif',
                fill: colors.markerText,
                align: 'right',
                width: markersWidth - textOffset,
                listening: false
            });
            this.markersLayer.add(text);
        }
        
        const colors = this.getCellColors();
        
        // Draw vertical line on the right edge
        const verticalLine = new Konva.Line({
            points: [markersWidth, 0, markersWidth, markersHeight],
            stroke: colors.markerLine,
            strokeWidth: 1,
            listening: false
        });
        this.markersLayer.add(verticalLine);
        
        this.markersLayer.draw();
    }
    
    renderMarkersX() {
        if (!this.markersLayerX || !this.markersStageX || !this.stage) return;
        
        const cellSize = this.getCellSize();
        const stageWidth = this.stage.width();
        const stageHeight = this.stage.height();
        const markersXWidth = this.markersStageX.width();
        const markersXHeight = 30;
        
        // Calculate visible X range
        const startX = Math.floor((-this.panX) / cellSize);
        const endX = Math.ceil((stageWidth - this.panX) / cellSize);
        
        // Clear markers
        this.markersLayerX.destroyChildren();
        
        // Determine marker interval based on zoom level
        const baseInterval = 10;
        const markerInterval = Math.max(1, Math.floor(baseInterval / this.zoomLevel));
        
        // Draw markers
        const lineLength = 6;
        const textOffset = 4;
        
        for (let gridX = startX; gridX <= endX; gridX += markerInterval) {
            if (gridX < 0 || gridX >= this.gridWidth) continue;
            
            // Calculate screen X position
            const screenX = gridX * cellSize + this.panX;
            
            // Only draw if visible
            if (screenX < -20 || screenX > stageWidth + 20) continue;
            
            // Get the number at this column (using the first visible row as reference)
            const gridBottomY = stageHeight - this.panY;
            const minGridY = Math.floor((gridBottomY - stageHeight) / cellSize) - 1;
            const referenceGridY = Math.max(0, minGridY);
            const num = this.gridToNumber(gridX, referenceGridY);
            
            if (num >= this.maxNumber || num < this.startNumber) continue;
            
            const colors = this.getCellColors();
            
            // Draw vertical line
            const line = new Konva.Line({
                points: [screenX, 0, screenX, lineLength],
                stroke: colors.markerLine,
                strokeWidth: 1,
                listening: false
            });
            this.markersLayerX.add(line);
            
            // Draw number label (show column offset, which is gridX)
            const text = new Konva.Text({
                x: screenX,
                y: lineLength + textOffset,
                text: gridX.toString(),
                fontSize: 10,
                fontFamily: 'Arial, sans-serif',
                fill: colors.markerText,
                align: 'center',
                offsetX: 10, // Center the text
                listening: false
            });
            this.markersLayerX.add(text);
        }
        
        const colors = this.getCellColors();
        
        // Draw horizontal line on the top edge
        const horizontalLine = new Konva.Line({
            points: [0, 0, markersXWidth, 0],
            stroke: colors.markerLine,
            strokeWidth: 1,
            listening: false
        });
        this.markersLayerX.add(horizontalLine);
        
        this.markersLayerX.draw();
    }

    resetView() {
        this.zoomLevel = 1.0;
        this.panX = 0;
        this.panY = 0;
        this.render();
    }

    setStartNumber(startNumber) {
        this.startNumber = startNumber;
        this.gridHeight = Math.ceil((this.maxNumber - this.startNumber) / this.gridWidth);
        this.resetView();
    }

    resize() {
        if (!this.stage || !this.container) return;
        
        const rect = this.container.getBoundingClientRect();
        let width = rect.width || this.container.clientWidth;
        let height = rect.height || this.container.clientHeight;
        
        // If we don't have valid dimensions, try to calculate from parent or viewport
        if (width === 0 || height === 0) {
            const wrapper = this.container.closest('.grid-wrapper');
            if (wrapper) {
                const wrapperRect = wrapper.getBoundingClientRect();
                width = wrapperRect.width || (window.innerWidth - 360); // Account for side panel + padding
                height = wrapperRect.height || (window.innerHeight - 180); // Account for header + padding
            } else {
                // Fallback to viewport calculation
                width = window.innerWidth - 360;
                height = window.innerHeight - 180;
            }
        }
        
        // Ensure minimum dimensions - use viewport if still invalid
        if (width <= 0) width = window.innerWidth - 360;
        if (height <= 0) height = window.innerHeight - 180;
        
        // Account for scrollbar width
        const scrollbarWidth = width - this.container.clientWidth;
        const adjustedWidth = Math.max(100, width - (scrollbarWidth > 0 ? scrollbarWidth : 17));
        const adjustedHeight = Math.max(100, height);
        
        // Only update if dimensions actually changed
        if (this.stage.width() !== adjustedWidth || this.stage.height() !== adjustedHeight) {
            this.stage.width(adjustedWidth);
            this.stage.height(adjustedHeight);
        }
        
        if (this.markersStage && this.markersContainer) {
            const markersRect = this.markersContainer.getBoundingClientRect();
            const markersHeight = markersRect.height || adjustedHeight;
            if (this.markersStage.height() !== markersHeight) {
                this.markersStage.height(markersHeight);
            }
        }
        
        if (this.markersStageX && this.markersContainerX) {
            const markersXRect = this.markersContainerX.getBoundingClientRect();
            let markersXWidth = markersXRect.width || adjustedWidth;
            // Account for scrollbar in X markers too
            const scrollbarWidthX = (this.markersContainerX.offsetWidth || markersXWidth) - (this.markersContainerX.clientWidth || markersXWidth);
            markersXWidth = markersXWidth - Math.max(scrollbarWidthX, 17);
            if (this.markersStageX.width() !== markersXWidth) {
                this.markersStageX.width(markersXWidth);
            }
        }
        
        this.render();
    }
}

