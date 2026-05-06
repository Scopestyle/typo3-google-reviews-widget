(() => {
    const rootSelector = '[data-grw-carousel]';

    const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

    const getSlidesPerView = (width, slideCount) => {
        if (width < 700) {
            return 1;
        }

        if (width < 1080) {
            return Math.min(2, slideCount);
        }

        return Math.min(3, slideCount);
    };

    const setupCarousel = (root) => {
        if (!root || root.dataset.grwCarouselReady === 'true') {
            return;
        }

        const viewport = root.querySelector('[data-grw-carousel-viewport]');
        const track = root.querySelector('[data-grw-carousel-track]');
        const slides = Array.from(root.querySelectorAll('[data-grw-carousel-slide]'));
        const prevButton = root.querySelector('[data-grw-carousel-prev]');
        const nextButton = root.querySelector('[data-grw-carousel-next]');
        const dots = Array.from(root.querySelectorAll('[data-grw-carousel-dot]'));

        if (!viewport || !track || slides.length === 0) {
            return;
        }

        let currentIndex = 0;
        let slidesPerView = 1;
        let maxIndex = 0;
        
        // Drag/swipe state
        let isDragging = false;
        let startX = 0;
        let currentX = 0;
        let initialTransform = 0;
        let dragThreshold = 50; // pixels

        const render = (offset = 0) => {
            const boundedIndex = clamp(currentIndex, 0, maxIndex);
            currentIndex = boundedIndex;
            const targetSlide = slides[boundedIndex];
            const offsetLeft = targetSlide ? targetSlide.offsetLeft : 0;

            track.style.transform = `translate3d(${-(offsetLeft + offset)}px, 0, 0)`;

            if (prevButton) {
                prevButton.disabled = boundedIndex <= 0;
            }

            if (nextButton) {
                nextButton.disabled = boundedIndex >= maxIndex;
            }

            dots.forEach((dot, index) => {
                const isVisible = index <= maxIndex;
                const isActive = index === boundedIndex;
                dot.hidden = !isVisible;
                dot.classList.toggle('is-active', isActive);
                dot.setAttribute('aria-current', isActive ? 'true' : 'false');
            });
        };

        const recalculate = () => {
            slidesPerView = getSlidesPerView(root.clientWidth, slides.length);
            maxIndex = Math.max(0, slides.length - slidesPerView);
            root.style.setProperty('--grw-slides-per-view', String(slidesPerView));
            render();
        };

        const getEventX = (event) => {
            return event.type.includes('mouse') ? event.clientX : event.touches[0].clientX;
        };

        const startDrag = (event) => {
            isDragging = true;
            startX = getEventX(event);
            currentX = startX;
            
            const targetSlide = slides[currentIndex];
            initialTransform = targetSlide ? targetSlide.offsetLeft : 0;
            
            track.style.transition = '';
            
            // Prevent text selection during drag
            event.preventDefault();
        };

        const updateDrag = (event) => {
            if (!isDragging) return;
            
            event.preventDefault();
            currentX = getEventX(event);
            const deltaX = startX - currentX;
            
            render(deltaX);
        };

        const endDrag = (event) => {
            if (!isDragging) return;
            
            isDragging = false;
            track.style.transition = 'transform 0.3s ease-out';
            
            const deltaX = startX - currentX;
            const absDelta = Math.abs(deltaX);
            
            if (absDelta > dragThreshold) {
                if (deltaX > 0 && currentIndex < maxIndex) {
                    // Swiped left, go to next
                    currentIndex += 1;
                } else if (deltaX < 0 && currentIndex > 0) {
                    // Swiped right, go to previous
                    currentIndex -= 1;
                }
            }
            
            render();
        };

        // Mouse events
        viewport.addEventListener('mousedown', startDrag);
        
        document.addEventListener('mousemove', updateDrag);
        document.addEventListener('mouseup', endDrag);
        document.addEventListener('mouseleave', endDrag);

        // Touch events
        viewport.addEventListener('touchstart', startDrag, { passive: false });
        viewport.addEventListener('touchmove', updateDrag, { passive: false });
        viewport.addEventListener('touchend', endDrag);
        viewport.addEventListener('touchcancel', endDrag);

        prevButton?.addEventListener('click', () => {
            currentIndex -= 1;
            render();
        });

        nextButton?.addEventListener('click', () => {
            currentIndex += 1;
            render();
        });

        dots.forEach((dot) => {
            dot.addEventListener('click', () => {
                currentIndex = Number.parseInt(dot.dataset.grwCarouselDot || '0', 10) || 0;
                render();
            });
        });

        root.addEventListener('keydown', (event) => {
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                currentIndex -= 1;
                render();
            }

            if (event.key === 'ArrowRight') {
                event.preventDefault();
                currentIndex += 1;
                render();
            }
        });

        if ('ResizeObserver' in window) {
            const observer = new ResizeObserver(() => {
                recalculate();
            });
            observer.observe(root);
        } else {
            window.addEventListener('resize', recalculate, { passive: true });
        }

        root.dataset.grwCarouselReady = 'true';
        recalculate();
    };

    const init = () => {
        document.querySelectorAll(rootSelector).forEach((root) => {
            setupCarousel(root);
        });
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
