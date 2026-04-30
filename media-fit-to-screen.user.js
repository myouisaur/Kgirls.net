// ==UserScript==
// @name         [Kgirls.net] Media Viewport Fitter
// @namespace    https://github.com/myouisaur/Kgirls.net
// @icon         https://www.kgirls.net/files/attach/xeicon/favicon.ico
// @version      3.0
// @description  Automatically scales down media files inside the main content div to fit the browser window.
// @author       Xiv
// @match        *://*.kgirls.net/*
// @grant        GM_addStyle
// @run-at       document-idle
// @updateURL    https://myouisaur.github.io/Kgirls.net/media-fit-to-screen.user.js
// @downloadURL  https://myouisaur.github.io/Kgirls.net/media-fit-to-screen.user.js
// ==/UserScript==

(function() {
    'use strict';

    // ============================================================================
    // 1. BULLETPROOF STYLES
    // ============================================================================
    const STYLES = `
        /* Main Media Resizing */
        .main_content .ues-media-fit {
            max-height: 98vh !important;
            max-width: 98vw !important;
            object-fit: contain !important;
            box-sizing: border-box !important;
            height: auto !important;
            width: auto !important;
            margin-left: auto !important;
            margin-right: auto !important;
            display: block !important;
        }

        /* TikTok Style Navigation UI */
        #ues-media-nav {
            position: fixed !important;
            right: 24px !important;
            top: 50% !important;
            transform: translateY(-50%) !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            gap: 12px !important;
            z-index: 2147483647 !important;
            pointer-events: none !important;
        }

        .ues-nav-btn {
            pointer-events: auto !important;
            width: 48px !important;
            height: 48px !important;
            border-radius: 50% !important;
            background-color: rgba(30, 30, 30, 0.85) !important;
            color: #ffffff !important;
            border: 1px solid rgba(255, 255, 255, 0.1) !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            cursor: pointer !important;
            transition: all 0.2s ease !important;
            backdrop-filter: blur(4px) !important;
            -webkit-backdrop-filter: blur(4px) !important;
            padding: 0 !important;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3) !important;
        }

        .ues-nav-btn:hover {
            background-color: rgba(60, 60, 60, 0.95) !important;
            transform: scale(1.05) !important;
        }

        .ues-nav-btn svg {
            width: 24px !important;
            height: 24px !important;
            fill: none !important;
            stroke: currentColor !important;
            stroke-width: 2.5 !important;
            stroke-linecap: round !important;
            stroke-linejoin: round !important;
        }

        /* Counter Pill */
        #ues-media-counter {
            background-color: rgba(30, 30, 30, 0.85) !important;
            color: #ffffff !important;
            font-family: system-ui, -apple-system, sans-serif !important;
            font-size: 13px !important;
            font-weight: 600 !important;
            padding: 4px 12px !important;
            border-radius: 20px !important;
            border: 1px solid rgba(255, 255, 255, 0.1) !important;
            backdrop-filter: blur(4px) !important;
            -webkit-backdrop-filter: blur(4px) !important;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3) !important;
            pointer-events: auto !important;
            user-select: none !important;
            min-width: 48px !important;
            text-align: center !important;
            box-sizing: border-box !important;
        }
    `;

    if (typeof GM_addStyle !== 'undefined') {
        GM_addStyle(STYLES);
    } else {
        const style = document.createElement('style');
        style.textContent = STYLES;
        document.head.appendChild(style);
    }

    // ============================================================================
    // 2. TIKTOK SCROLL LOGIC & UI INJECTION
    // ============================================================================

    let updateTimeout;

    // Dynamically updates the "4 / 10" counter text based on scroll position
    function updateCounter() {
        const mediaElements = document.querySelectorAll('.main_content .ues-media-fit');
        const counterEl = document.getElementById('ues-media-counter');

        if (!counterEl || mediaElements.length === 0) return;

        const centerLine = window.innerHeight / 2;
        let closestIndex = 0;
        let minDistance = Infinity;

        // Find which item is currently occupying the center of the screen
        mediaElements.forEach((el, index) => {
            const rect = el.getBoundingClientRect();
            const elCenter = rect.top + (rect.height / 2);
            const distance = Math.abs(elCenter - centerLine);

            if (distance < minDistance) {
                minDistance = distance;
                closestIndex = index;
            }
        });

        counterEl.textContent = `${closestIndex + 1} / ${mediaElements.length}`;
    }

    function injectNavigationUI() {
        if (document.getElementById('ues-media-nav')) {
            updateCounter(); // If UI already exists, just update the total count
            return;
        }

        const navContainer = document.createElement('div');
        navContainer.id = 'ues-media-nav';

        const btnUp = document.createElement('button');
        btnUp.className = 'ues-nav-btn';
        btnUp.innerHTML = `<svg viewBox="0 0 24 24"><path d="M18 15l-6-6-6 6"></path></svg>`;
        btnUp.addEventListener('click', () => navigateMedia('up'));

        const counter = document.createElement('div');
        counter.id = 'ues-media-counter';
        counter.textContent = '- / -';

        const btnDown = document.createElement('button');
        btnDown.className = 'ues-nav-btn';
        btnDown.innerHTML = `<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"></path></svg>`;
        btnDown.addEventListener('click', () => navigateMedia('down'));

        navContainer.appendChild(btnUp);
        navContainer.appendChild(counter);
        navContainer.appendChild(btnDown);
        document.body.appendChild(navContainer);

        // Attach highly efficient scroll listener for the counter
        window.addEventListener('scroll', () => {
            if (updateTimeout) cancelAnimationFrame(updateTimeout);
            updateTimeout = requestAnimationFrame(updateCounter);
        }, { passive: true });

        window.addEventListener('resize', updateCounter, { passive: true });

        updateCounter();
    }

    function navigateMedia(direction) {
        const mediaElements = Array.from(document.querySelectorAll('.main_content .ues-media-fit'));
        if (mediaElements.length === 0) return;

        const centerLine = window.innerHeight / 2;
        let targetElement = null;

        // SPATIAL LOGIC: Instead of guessing the closest index, we physically
        // look for the very next element that rests beyond our viewport's center.
        // We use a 10px buffer so it doesn't get stuck on an already-centered image.
        if (direction === 'down') {
            targetElement = mediaElements.find(el => {
                const rect = el.getBoundingClientRect();
                const elCenter = rect.top + (rect.height / 2);
                return elCenter > centerLine + 10;
            });
        } else if (direction === 'up') {
            // We reverse the array to find the *last* element positioned above the center
            targetElement = [...mediaElements].reverse().find(el => {
                const rect = el.getBoundingClientRect();
                const elCenter = rect.top + (rect.height / 2);
                return elCenter < centerLine - 10;
            });
        }

        if (targetElement) {
            targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    // ============================================================================
    // 3. CORE EVALUATION LOGIC
    // ============================================================================

    function evaluateAndTag(element) {
        if (!element.closest('.main_content')) return;
        if (element.dataset.uesEvaluated) return;

        element.dataset.uesEvaluated = 'pending';

        const checkSize = () => {
            try {
                let naturalH = 0;
                let naturalW = 0;

                if (element.tagName === 'IMG') {
                    naturalH = element.naturalHeight;
                    naturalW = element.naturalWidth;
                } else if (element.tagName === 'VIDEO') {
                    naturalH = element.videoHeight;
                    naturalW = element.videoWidth;
                }

                if (naturalH > 250 || naturalW > 250) {
                    element.classList.add('ues-media-fit');
                    injectNavigationUI();
                }

                element.dataset.uesEvaluated = 'done';
            } catch (e) {}
        };

        if ((element.tagName === 'IMG' && element.complete) ||
            (element.tagName === 'VIDEO' && element.readyState >= 1)) {
            checkSize();
        } else {
            element.addEventListener(element.tagName === 'IMG' ? 'load' : 'loadedmetadata', checkSize, { once: true });
        }
    }

    // ============================================================================
    // 4. MUTATION OBSERVER
    // ============================================================================

    function initObserver() {
        const mainContainer = document.querySelector('.main_content');
        if (!mainContainer) return;

        const existingMedia = mainContainer.querySelectorAll('img, video');
        existingMedia.forEach(evaluateAndTag);

        const observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        if (node.tagName === 'IMG' || node.tagName === 'VIDEO') {
                            evaluateAndTag(node);
                        }
                        const nestedMedia = node.querySelectorAll('img, video');
                        nestedMedia.forEach(evaluateAndTag);
                    }
                }
            }
        });

        observer.observe(mainContainer, { childList: true, subtree: true });
    }

    // ============================================================================
    // 5. INITIALIZATION
    // ============================================================================

    const checkExist = setInterval(() => {
        if (document.querySelector('.main_content')) {
            initObserver();
            clearInterval(checkExist);
        }
    }, 100);

})();
