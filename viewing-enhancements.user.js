// ==UserScript==
// @name         [Kgirls.net] Viewing Enhancements
// @namespace    https://github.com/myouisaur/Kgirls.net
// @icon         https://www.kgirls.net/files/attach/xeicon/favicon.ico
// @version      7.1
// @description  Automatically scales down media files inside the main content div to fit the browser window, custom navigation, and smart auto-play function.
// @author       Xiv
// @match        *://*.kgirls.net/*
// @grant        GM_addStyle
// @run-at       document-idle
// @updateURL    https://myouisaur.github.io/Kgirls.net/viewing-enhancements.user.js
// @downloadURL  https://myouisaur.github.io/Kgirls.net/viewing-enhancements.user.js
// ==/UserScript==

(function() {
    'use strict';

    // ============================================================================
    // 1. BULLETPROOF STYLES
    // ============================================================================
    const STYLES = `
        .main_content .ues-media-fit {
            object-fit: contain !important;
            box-sizing: border-box !important;
            margin-left: auto !important;
            margin-right: auto !important;
            display: block !important;
        }

        /* Wide media (width > height): respect parent container width first,
           still cap at 98vh so it never overflows vertically either. */
        .main_content .ues-media-fit.ues-wide {
            max-width: 100% !important;
            max-height: 98vh !important;
            width: 100% !important;
            height: auto !important;
        }

        /* Tall / square media (height >= width): cap height first,
           fall back to 98vw so it never overflows horizontally either. */
        .main_content .ues-media-fit.ues-tall {
            max-height: 98vh !important;
            max-width: 98vw !important;
            height: auto !important;
            width: auto !important;
        }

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
            background-color: #262626 !important;
            color: #ffffff !important;
            border: none !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            cursor: pointer !important;
            transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1) !important;
            padding: 0 !important;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2) !important;
        }

        .ues-nav-btn:hover {
            background-color: #ff4b72 !important;
            color: #ffffff !important;
            transform: translateY(-2px) scale(1.05) !important;
            box-shadow: 0 6px 16px rgba(255, 75, 114, 0.4) !important;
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

        #ues-media-counter {
            background-color: #262626 !important;
            color: #ffffff !important;
            font-family: system-ui, -apple-system, sans-serif !important;
            font-size: 14px !important;
            font-weight: 600 !important;
            padding: 6px 16px !important;
            border-radius: 20px !important;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2) !important;
            pointer-events: auto !important;
            user-select: none !important;
            min-width: 54px !important;
            text-align: center !important;
            letter-spacing: 0.5px !important;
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
    // 2. SMOOTH SCROLL ENGINE
    // ============================================================================

    function customSmoothScroll(targetY) {
        const startY = window.pageYOffset;
        const distance = targetY - startY;
        const duration = 500;
        let start = null;

        function step(timestamp) {
            if (!start) start = timestamp;
            const progress = timestamp - start;
            const time = Math.min(progress / duration, 1);
            const ease = 1 - Math.pow(1 - time, 3);
            window.scrollTo(0, startY + (distance * ease));
            if (progress < duration) {
                requestAnimationFrame(step);
            }
        }
        requestAnimationFrame(step);
    }

    // ============================================================================
    // 3. NAVIGATION LOGIC
    // ============================================================================

    let updateTimeout;

    function updateCounter() {
        const mediaElements = document.querySelectorAll('.main_content .ues-media-fit');
        const counterEl = document.getElementById('ues-media-counter');
        if (!counterEl || mediaElements.length === 0) return;

        const centerLine = window.innerHeight / 2;
        let closestIndex = 0;
        let minDistance = Infinity;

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

    function navigateMedia(direction) {
        const mediaElements = Array.from(document.querySelectorAll('.main_content .ues-media-fit'));
        if (mediaElements.length === 0) return false;

        const centerLine = window.innerHeight / 2;
        let targetElement = null;

        if (direction === 'down') {
            targetElement = mediaElements.find(el => {
                const rect = el.getBoundingClientRect();
                const elCenter = rect.top + (rect.height / 2);
                return elCenter > centerLine + 25;
            });
        } else if (direction === 'up') {
            targetElement = [...mediaElements].reverse().find(el => {
                const rect = el.getBoundingClientRect();
                const elCenter = rect.top + (rect.height / 2);
                return elCenter < centerLine - 25;
            });
        }

        if (targetElement) {
            const rect = targetElement.getBoundingClientRect();
            const targetY = rect.top + window.pageYOffset - (window.innerHeight / 2) + (rect.height / 2);
            customSmoothScroll(targetY);
            return true;
        }
        return false;
    }

    // ============================================================================
    // 4. UI INJECTION & EVENTS
    // ============================================================================

    function injectNavigationUI() {
        if (document.getElementById('ues-media-nav')) {
            updateCounter();
            return;
        }

        const navContainer = document.createElement('div');
        navContainer.id = 'ues-media-nav';

        const btnUp = document.createElement('button');
        btnUp.className = 'ues-nav-btn';
        btnUp.innerHTML = `<svg viewBox="0 0 24 24"><path d="M18 15l-6-6-6 6"></path></svg>`;
        btnUp.addEventListener('click', (e) => { e.preventDefault(); navigateMedia('up'); });

        const counter = document.createElement('div');
        counter.id = 'ues-media-counter';
        counter.textContent = '- / -';

        const btnDown = document.createElement('button');
        btnDown.className = 'ues-nav-btn';
        btnDown.innerHTML = `<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"></path></svg>`;
        btnDown.addEventListener('click', (e) => { e.preventDefault(); navigateMedia('down'); });

        navContainer.appendChild(btnUp);
        navContainer.appendChild(counter);
        navContainer.appendChild(btnDown);
        document.body.appendChild(navContainer);

        window.addEventListener('scroll', () => {
            if (updateTimeout) cancelAnimationFrame(updateTimeout);
            updateTimeout = requestAnimationFrame(updateCounter);
        }, { passive: true });

        updateCounter();
    }

    window.addEventListener('keydown', (e) => {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return;

        let direction = null;
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') direction = 'up';
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') direction = 'down';

        if (direction && navigateMedia(direction)) {
            e.preventDefault();
        }
    });

    // ============================================================================
    // 5. EVALUATION & OBSERVATION
    // ============================================================================

    function evaluateAndTag(element) {
        if (!element.closest('.main_content') || element.dataset.uesEvaluated) return;
        element.dataset.uesEvaluated = 'pending';

        const checkSize = () => {
            let naturalH = (element.tagName === 'IMG') ? element.naturalHeight : element.videoHeight;
            let naturalW = (element.tagName === 'IMG') ? element.naturalWidth : element.videoWidth;

            if (naturalH > 250 || naturalW > 250) {
                element.classList.add('ues-media-fit');

                // Apply aspect-ratio-aware sizing class:
                // Wide media respects the parent container width (avoids overflow/cropping).
                // Tall/square media respects the viewport height as before.
                if (naturalW > naturalH) {
                    element.classList.add('ues-wide');
                } else {
                    element.classList.add('ues-tall');
                }

                injectNavigationUI();

                // Trigger visibility optimization if it's a video
                if (element.tagName === 'VIDEO') optimizeMediaVisibility(element);
            }
            element.dataset.uesEvaluated = 'done';
        };

        if ((element.tagName === 'IMG' && element.complete) || (element.tagName === 'VIDEO' && element.readyState >= 1)) {
            checkSize();
        } else {
            element.addEventListener(element.tagName === 'IMG' ? 'load' : 'loadedmetadata', checkSize, { once: true });
        }
    }

    function initObserver() {
        const mainContainer = document.querySelector('.main_content');
        if (!mainContainer) return;
        mainContainer.querySelectorAll('img, video').forEach(evaluateAndTag);

        new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        if (node.tagName === 'IMG' || node.tagName === 'VIDEO') evaluateAndTag(node);
                        node.querySelectorAll('img, video').forEach(evaluateAndTag);
                    }
                }
            }
        }).observe(mainContainer, { childList: true, subtree: true });
    }

    // ============================================================================
    // 6. VIEWPORT AUTOPLAY MANAGER (CPU/Memory Optimization)
    // ============================================================================

    const visibilityObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            const video = entry.target;
            if (entry.isIntersecting) {
                const playPromise = video.play();
                if (playPromise !== undefined) {
                    playPromise.catch(() => { /* Auto-play block handle */ });
                }
            } else {
                video.pause();
            }
        });
    }, { threshold: 0.15 });

    function optimizeMediaVisibility(element) {
        if (element.tagName === 'VIDEO' && !element.dataset.uesOptimized) {
            element.dataset.uesOptimized = 'true';
            element.removeAttribute('autoplay'); // Stop browser aggressive autoplay
            visibilityObserver.observe(element);
        }
    }

    const checkExist = setInterval(() => {
        if (document.querySelector('.main_content')) {
            initObserver();
            clearInterval(checkExist);
        }
    }, 100);

})();
