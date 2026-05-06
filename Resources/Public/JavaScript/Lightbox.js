(() => {
    'use strict';

    const LIGHTBOX_SELECTORS = {
        trigger: '[data-lightbox="true"]',
        lightbox: '.grw-lightbox',
        overlay: '.grw-lightbox-overlay',
        content: '.grw-lightbox-content',
        image: '.grw-lightbox-image',
        caption: '.grw-lightbox-caption',
        close: '.grw-lightbox-close',
        prev: '.grw-lightbox-prev',
        next: '.grw-lightbox-next',
        counter: '.grw-lightbox-counter'
    };

    class GoogleReviewsLightbox {
        constructor() {
            this.isOpen = false;
            this.currentIndex = 0;
            this.images = [];
            this.lightboxElement = null;
            
            this.init();
        }

        init() {
            this.createLightboxHTML();
            this.bindEvents();
        }

        createLightboxHTML() {
            const lightboxHTML = `
                <div class="grw-lightbox" data-lightbox-modal role="dialog" aria-hidden="true" aria-labelledby="lightbox-title">
                    <div class="grw-lightbox-overlay"></div>
                    <div class="grw-lightbox-content">
                        <button class="grw-lightbox-close" type="button" aria-label="Close lightbox">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <line x1="18" y1="6" x2="6" y2="18"></line>
                                <line x1="6" y1="6" x2="18" y2="18"></line>
                            </svg>
                        </button>
                        <button class="grw-lightbox-prev" type="button" aria-label="Previous image">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="15,18 9,12 15,6"></polyline>
                            </svg>
                        </button>
                        <button class="grw-lightbox-next" type="button" aria-label="Next image">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="9,18 15,12 9,6"></polyline>
                            </svg>
                        </button>
                        <div class="grw-lightbox-image-wrapper">
                            <img class="grw-lightbox-image" src="" alt="" />
                        </div>
                        <div class="grw-lightbox-caption" id="lightbox-title"></div>
                        <div class="grw-lightbox-counter">
                            <span class="grw-lightbox-current">1</span>
                            <span class="grw-lightbox-separator"> / </span>
                            <span class="grw-lightbox-total">1</span>
                        </div>
                    </div>
                </div>
            `;

            document.body.insertAdjacentHTML('beforeend', lightboxHTML);
            this.lightboxElement = document.querySelector(LIGHTBOX_SELECTORS.lightbox);
        }

        bindEvents() {
            // Open lightbox on image click
            document.addEventListener('click', (e) => {
                const trigger = e.target.closest(LIGHTBOX_SELECTORS.trigger);
                if (trigger) {
                    e.preventDefault();
                    this.openLightbox(trigger);
                }
            });

            // Lightbox control events
            if (this.lightboxElement) {
                // Close button
                this.lightboxElement.querySelector(LIGHTBOX_SELECTORS.close)?.addEventListener('click', () => {
                    this.closeLightbox();
                });

                // Overlay click to close
                this.lightboxElement.querySelector(LIGHTBOX_SELECTORS.overlay)?.addEventListener('click', () => {
                    this.closeLightbox();
                });

                // Navigation buttons
                this.lightboxElement.querySelector(LIGHTBOX_SELECTORS.prev)?.addEventListener('click', () => {
                    this.showPrevious();
                });

                this.lightboxElement.querySelector(LIGHTBOX_SELECTORS.next)?.addEventListener('click', () => {
                    this.showNext();
                });

                // Keyboard navigation
                document.addEventListener('keydown', (e) => {
                    if (!this.isOpen) return;

                    switch (e.key) {
                        case 'Escape':
                            this.closeLightbox();
                            break;
                        case 'ArrowLeft':
                            this.showPrevious();
                            break;
                        case 'ArrowRight':
                            this.showNext();
                            break;
                    }
                });
            }
        }

        openLightbox(triggerElement) {
            const gallery = triggerElement.closest('[data-lightbox-gallery]');
            const galleryImages = gallery ? gallery.querySelectorAll(LIGHTBOX_SELECTORS.trigger) : [triggerElement];
            
            this.images = Array.from(galleryImages).map(img => ({
                src: img.dataset.lightboxSrc || img.src,
                caption: img.dataset.lightboxCaption || img.alt || '',
                alt: img.alt || 'Review photo'
            }));

            // Find current image index
            this.currentIndex = this.images.findIndex(img => img.src === (triggerElement.dataset.lightboxSrc || triggerElement.src));
            if (this.currentIndex === -1) this.currentIndex = 0;

            this.showImage();
            this.showLightbox();
        }

        showLightbox() {
            if (!this.lightboxElement) return;

            this.isOpen = true;
            document.body.style.overflow = 'hidden';
            this.lightboxElement.setAttribute('aria-hidden', 'false');
            this.lightboxElement.style.display = 'flex';
            
            // Trigger animation after display is set
            requestAnimationFrame(() => {
                this.lightboxElement.classList.add('grw-lightbox--open');
            });

            // Focus management for accessibility
            this.lightboxElement.focus();
        }

        closeLightbox() {
            if (!this.lightboxElement || !this.isOpen) return;

            this.isOpen = false;
            document.body.style.overflow = '';
            this.lightboxElement.setAttribute('aria-hidden', 'true');
            this.lightboxElement.classList.remove('grw-lightbox--open');
            
            setTimeout(() => {
                this.lightboxElement.style.display = 'none';
            }, 300); // Match CSS transition duration
        }

        showImage() {
            if (!this.lightboxElement || this.images.length === 0) return;

            const currentImage = this.images[this.currentIndex];
            const imageEl = this.lightboxElement.querySelector(LIGHTBOX_SELECTORS.image);
            const captionEl = this.lightboxElement.querySelector(LIGHTBOX_SELECTORS.caption);
            const contentEl = this.lightboxElement.querySelector(LIGHTBOX_SELECTORS.content);
            const currentEl = this.lightboxElement.querySelector('.grw-lightbox-current');
            const totalEl = this.lightboxElement.querySelector('.grw-lightbox-total');
            const prevBtn = this.lightboxElement.querySelector(LIGHTBOX_SELECTORS.prev);
            const nextBtn = this.lightboxElement.querySelector(LIGHTBOX_SELECTORS.next);
            const counterEl = this.lightboxElement.querySelector(LIGHTBOX_SELECTORS.counter);

            // Set single/multiple image attribute for CSS styling
            if (contentEl) {
                contentEl.setAttribute('data-single-image', this.images.length === 1 ? 'true' : 'false');
            }

            if (imageEl) {
                imageEl.src = currentImage.src;
                imageEl.alt = currentImage.alt;
            }

            if (captionEl) {
                captionEl.textContent = currentImage.caption;
                captionEl.style.display = currentImage.caption ? 'block' : 'none';
            }

            // Update counter
            if (currentEl) currentEl.textContent = this.currentIndex + 1;
            if (totalEl) totalEl.textContent = this.images.length;
            
            // Show/hide counter based on image count
            if (counterEl) {
                counterEl.style.display = this.images.length > 1 ? 'block' : 'none';
            }

            // Show/hide navigation buttons
            if (prevBtn) {
                prevBtn.style.display = this.images.length > 1 ? 'block' : 'none';
                prevBtn.disabled = this.images.length <= 1;
            }
            
            if (nextBtn) {
                nextBtn.style.display = this.images.length > 1 ? 'block' : 'none';
                nextBtn.disabled = this.images.length <= 1;
            }
        }

        showPrevious() {
            if (this.images.length <= 1) return;
            
            this.currentIndex = (this.currentIndex - 1 + this.images.length) % this.images.length;
            this.showImage();
        }

        showNext() {
            if (this.images.length <= 1) return;
            
            this.currentIndex = (this.currentIndex + 1) % this.images.length;
            this.showImage();
        }
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            new GoogleReviewsLightbox();
        });
    } else {
        new GoogleReviewsLightbox();
    }

})();