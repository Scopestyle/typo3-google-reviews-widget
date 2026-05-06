(() => {
    'use strict';

    class ExpandableText {
        constructor() {
            this.init();
        }

        init() {
            this.bindEvents();
            this.processExistingText();
        }

        bindEvents() {
            // Use event delegation for dynamic content
            document.addEventListener('click', (e) => {
                const toggle = e.target.closest('[data-grw-text-toggle]');
                if (toggle) {
                    e.preventDefault();
                    this.toggleText(toggle);
                }
            });
        }

        processExistingText() {
            // Process any existing expandable text elements
            const expandableElements = document.querySelectorAll('[data-grw-expandable-text]');
            console.log('Found expandable elements:', expandableElements.length);
            expandableElements.forEach(element => {
                this.setupExpandableText(element);
            });
        }

        setupExpandableText(element) {
            const textContent = element.querySelector('.grw-text-content');
            const toggle = element.querySelector('[data-grw-text-toggle]');
            
            if (!textContent || !toggle) return;

            const fullText = textContent.textContent;
            
            // If text is short enough, hide the toggle
            if (fullText.length <= 150) {
                toggle.style.display = 'none';
                element.classList.remove('grw-text-collapsed');
                return;
            }

            // Store the full text for later use
            element.dataset.fullText = fullText;
            
            // Create truncated version (approximately 150 characters but break at word boundary)
            const truncatedText = this.truncateText(fullText, 150);
            element.dataset.truncatedText = truncatedText;
            
            // Set initial truncated text
            textContent.textContent = truncatedText;
            
            // Set initial toggle text
            this.updateToggleText(toggle, false);
        }

        truncateText(text, maxLength) {
            if (text.length <= maxLength) return text;
            
            // Find a good breaking point (space, punctuation)
            let breakPoint = maxLength;
            const goodBreaks = ['. ', '! ', '? ', ', '];
            
            // Look for good break points before maxLength
            for (let i = maxLength; i >= maxLength * 0.7; i--) {
                const char = text.substring(i, i + 2);
                if (goodBreaks.includes(char)) {
                    breakPoint = i + 1;
                    break;
                }
            }
            
            // If no good break point found, look for space
            if (breakPoint === maxLength) {
                for (let i = maxLength; i >= maxLength * 0.8; i--) {
                    if (text.charAt(i) === ' ') {
                        breakPoint = i;
                        break;
                    }
                }
            }
            
            return text.substring(0, breakPoint).trim();
        }

        toggleText(toggle) {
            const expandableElement = toggle.closest('[data-grw-expandable-text]');
            const textContent = expandableElement.querySelector('.grw-text-content');
            
            if (!expandableElement || !textContent) return;

            const isExpanded = !expandableElement.classList.contains('grw-text-collapsed');
            const fullText = expandableElement.dataset.fullText;
            const truncatedText = expandableElement.dataset.truncatedText;

            if (isExpanded) {
                // Collapse: show truncated text
                textContent.textContent = truncatedText;
                expandableElement.classList.add('grw-text-collapsed');
                this.updateToggleText(toggle, false);
            } else {
                // Expand: show full text
                textContent.textContent = fullText;
                expandableElement.classList.remove('grw-text-collapsed');
                this.updateToggleText(toggle, true);
            }
        }

        updateToggleText(toggle, isExpanded) {
            const moreText = toggle.dataset.moreText || toggle.getAttribute('data-more-text') || 'More';
            const lessText = toggle.dataset.lessText || toggle.getAttribute('data-less-text') || 'Less';
            toggle.textContent = isExpanded ? lessText : moreText;
        }

        // Method to reinitialize for dynamically loaded content
        refresh() {
            this.processExistingText();
        }
    }

    // Auto-initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.grwExpandableText = new ExpandableText();
        });
    } else {
        window.grwExpandableText = new ExpandableText();
    }

    // Make available globally for manual initialization
    window.GoogleReviewsExpandableText = ExpandableText;

})();