// ==UserScript==
// @name         [Kgirls.net] Media Viewport Fitter
// @namespace    https://github.com/myouisaur/Kgirls.net
// @icon         https://www.kgirls.net/files/attach/xeicon/favicon.ico
// @version      1.2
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
        /* We strictly target media that is a descendant of .main_content */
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
    `;

    if (typeof GM_addStyle !== 'undefined') {
        GM_addStyle(STYLES);
    } else {
        const style = document.createElement('style');
        style.textContent = STYLES;
        document.head.appendChild(style);
    }

    // ============================================================================
    // 2. CORE EVALUATION LOGIC
    // ============================================================================

    function evaluateAndTag(element) {
        // Ensure the element is actually inside the main content container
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

                // Apply class if it's a large media file
                if (naturalH > 250 || naturalW > 250) {
                    element.classList.add('ues-media-fit');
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
    // 3. MUTATION OBSERVER
    // ============================================================================

    function initObserver() {
        // Find the main container
        const mainContainer = document.querySelector('.main_content');
        if (!mainContainer) return;

        // 1. Initial scan of the main content
        const existingMedia = mainContainer.querySelectorAll('img, video');
        existingMedia.forEach(evaluateAndTag);

        // 2. Watch for new media added specifically to main content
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
    // 4. INITIALIZATION
    // ============================================================================

    // We use a slight delay or check periodically if main_content exists
    // since it might be loaded dynamically after document-idle
    const checkExist = setInterval(() => {
        if (document.querySelector('.main_content')) {
            initObserver();
            clearInterval(checkExist);
        }
    }, 100);

})();
