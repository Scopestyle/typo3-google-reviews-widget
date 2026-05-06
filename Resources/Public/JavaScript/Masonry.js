/**
 * Google Reviews Widget - Masonry Layout
 * Provides masonry grid functionality for the review wall layout
 */
(function() {
    'use strict';

    class MasonryGrid {
        constructor(container, options = {}) {
            this.container = container;
            this.options = {
                itemSelector: '[data-grw-wall-item]',
                columnWidth: null,
                gutter: 18,
                percentPosition: true,
                transitionDuration: '0.3s',
                ...options
            };

            this.items = [];
            this.columnHeights = [];
            this.containerWidth = 0;
            this.columnWidth = 0;
            this.columns = 0;

            this.init();
        }

        init() {
            this.container.style.position = 'relative';
            this.bindEvents();
            this.layout();
        }

        bindEvents() {
            // Resize handler with debounce
            let resizeTimeout;
            window.addEventListener('resize', () => {
                clearTimeout(resizeTimeout);
                resizeTimeout = setTimeout(() => {
                    this.layout();
                }, 250);
            });

            // Image load handler
            const images = this.container.querySelectorAll('img');
            let loadedImages = 0;
            const totalImages = images.length;

            if (totalImages === 0) {
                return;
            }

            const imageLoadHandler = () => {
                loadedImages++;
                if (loadedImages === totalImages) {
                    setTimeout(() => {
                        this.layout();
                    }, 100);
                }
            };

            images.forEach(img => {
                if (img.complete) {
                    imageLoadHandler();
                } else {
                    img.addEventListener('load', imageLoadHandler);
                    img.addEventListener('error', imageLoadHandler);
                }
            });
        }

        layout() {
            this.items = Array.from(this.container.querySelectorAll(this.options.itemSelector));
            
            if (this.items.length === 0) {
                return;
            }

            this.calculateDimensions();
            this.positionItems();
            this.setContainerHeight();
        }

        calculateDimensions() {
            this.containerWidth = this.container.offsetWidth;
            
            // Get column width from CSS custom property or calculate
            const computedStyle = getComputedStyle(this.container);
            const minWidth = parseInt(computedStyle.getPropertyValue('--grw-wall-item-min-width')) || 300;
            const gap = parseInt(computedStyle.getPropertyValue('--grw-wall-gap')) || 18;
            
            this.options.gutter = gap;
            
            // Calculate number of columns that fit
            this.columns = Math.floor((this.containerWidth + gap) / (minWidth + gap));
            this.columns = Math.max(1, this.columns);
            
            // Calculate actual column width
            this.columnWidth = (this.containerWidth - ((this.columns - 1) * gap)) / this.columns;
            
            // Initialize column heights
            this.columnHeights = new Array(this.columns).fill(0);
        }

        positionItems() {
            this.items.forEach((item, index) => {
                const columnIndex = this.getShortestColumnIndex();
                const x = columnIndex * (this.columnWidth + this.options.gutter);
                const y = this.columnHeights[columnIndex];

                // Set item position
                item.style.position = 'absolute';
                item.style.left = `${x}px`;
                item.style.top = `${y}px`;
                item.style.width = `${this.columnWidth}px`;
                item.style.transition = `transform ${this.options.transitionDuration}, opacity ${this.options.transitionDuration}`;
                
                // Update column height
                const itemHeight = this.getItemHeight(item);
                this.columnHeights[columnIndex] += itemHeight + this.options.gutter;
            });
        }

        getShortestColumnIndex() {
            let shortestIndex = 0;
            let shortestHeight = this.columnHeights[0];

            for (let i = 1; i < this.columnHeights.length; i++) {
                if (this.columnHeights[i] < shortestHeight) {
                    shortestHeight = this.columnHeights[i];
                    shortestIndex = i;
                }
            }

            return shortestIndex;
        }

        getItemHeight(item) {
            // Force layout to get accurate height
            const originalPosition = item.style.position;
            const originalVisibility = item.style.visibility;
            
            item.style.position = 'static';
            item.style.visibility = 'hidden';
            
            const height = item.offsetHeight;
            
            item.style.position = originalPosition;
            item.style.visibility = originalVisibility;
            
            return height;
        }

        setContainerHeight() {
            const maxHeight = Math.max(...this.columnHeights);
            this.container.style.height = `${maxHeight - this.options.gutter}px`;
        }

        // Public methods for external control
        relayout() {
            this.layout();
        }

        destroy() {
            this.items.forEach(item => {
                item.style.position = '';
                item.style.left = '';
                item.style.top = '';
                item.style.width = '';
                item.style.transition = '';
            });
            
            this.container.style.height = '';
        }
    }

    // Auto-initialize masonry grids
    function initMasonryGrids() {
        const containers = document.querySelectorAll('[data-grw-masonry]');
        
        containers.forEach(container => {
            if (!container.grwMasonry) {
                container.grwMasonry = new MasonryGrid(container);
            }
        });
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMasonryGrids);
    } else {
        initMasonryGrids();
    }

    // Expose for manual initialization
    window.GRWMasonry = MasonryGrid;

})();