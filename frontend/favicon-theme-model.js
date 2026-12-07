/**
 * NINJA SWING TRADE — FAVICON THEME MODEL
 * 
 * Dynamic favicon management synchronized with the platform's active theme:
 * - Black Mode -> assets/brand/ninja-favicon-dark.svg (white N-Fold shield on #111111)
 * - White Mode -> assets/brand/ninja-favicon-light.svg (black N-Fold shield on #FFFFFF)
 * 
 * Anti-Flicker Architecture:
 * 1. Inlined SVG Data URIs: zero network latency, zero disk read latency, instantaneous tab painting.
 * 2. Re-assertion on Navigation: Re-attaches favicon link nodes on theme switch, safePushState,
 *    safeReplaceState, popstate, and window.go() so Chromium/Edge binds the new history hash
 *    to the active theme with 0ms delay.
 * 3. Clean DOM: strictly removes old link elements, preventing link duplication in document.head.
 * 4. Graceful fallback: handles SSR/Node environments, file:// protocols, and missing storage safely.
 */

(function(root) {
  'use strict';

  const CACHE_VERSION = '20261205-1';
  const DEFAULT_FAVICON = 'assets/brand/ninja-favicon-dark.svg';

  const FAVICON_MAP = {
    black: 'assets/brand/ninja-favicon-dark.svg',
    white: 'assets/brand/ninja-favicon-light.svg'
  };

  const FAVICON_SVGS = {
    black: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="14" fill="#111111"/><path d="M32 8L52 17V34C52 45 43.5 53.5 32 57C20.5 53.5 12 45 12 34V17L32 8Z" fill="#FFFFFF"/><path d="M22.5 43V21L41.5 43V21" stroke="#111111" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    white: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="14" fill="#FFFFFF"/><path d="M32 8L52 17V34C52 45 43.5 53.5 32 57C20.5 53.5 12 45 12 34V17L32 8Z" fill="#111111"/><path d="M22.5 43V21L41.5 43V21" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  /**
   * Normalizes theme identifier to 'black' or 'white', mapping legacy theme IDs safely.
   * @param {string} theme 
   * @returns {'black' | 'white'}
   */
  function normalizeTheme(theme) {
    const raw = String(theme || '').trim().toLowerCase();
    if (raw === 'white' || raw === 'light' || raw === 'healthy' || raw === 'pigeon') {
      return 'white';
    }
    return 'black';
  }

  /**
   * Returns the asset URL for the given theme.
   * @param {string} theme 
   * @param {boolean} [withVersion=true]
   * @returns {string}
   */
  function getFaviconPath(theme, withVersion = true) {
    const key = normalizeTheme(theme);
    const path = FAVICON_MAP[key] || DEFAULT_FAVICON;
    if (withVersion && CACHE_VERSION) {
      return `${path}?v=${CACHE_VERSION}`;
    }
    return path;
  }

  /**
   * Returns the inline SVG string for the given theme.
   * @param {string} theme 
   * @returns {string}
   */
  function getFaviconSvg(theme) {
    const key = normalizeTheme(theme);
    return FAVICON_SVGS[key] || FAVICON_SVGS.healthy;
  }

  /**
   * Returns an inline data URI for the given theme's SVG.
   * Data URIs execute with zero network latency and zero disk delay in Chrome/Edge.
   * @param {string} theme 
   * @returns {string}
   */
  function getFaviconDataUri(theme) {
    const svg = getFaviconSvg(theme);
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  /**
   * Resolves the current theme from DOM or localStorage.
   * @param {Document} [doc]
   * @returns {string}
   */
  function resolveCurrentTheme(doc) {
    const targetDoc = doc || (typeof document !== 'undefined' ? document : null);
    if (targetDoc) {
      const bodyTheme = targetDoc.body?.dataset?.theme;
      if (bodyTheme) {
        return normalizeTheme(bodyTheme);
      }
      const htmlTheme = targetDoc.documentElement?.dataset?.theme;
      if (htmlTheme) {
        return normalizeTheme(htmlTheme);
      }
    }
    try {
      if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem('healthy-trend-theme');
        if (stored) {
          return normalizeTheme(stored);
        }
      }
    } catch (_) {}
    return 'black';
  }

  /**
   * Updates or creates the link elements in document.head.
   * Uses Data URI as the primary icon source for instant 0ms painting without
   * disk fetch latency, eliminating any intermediate fallback flicker.
   * 
   * @param {string} [theme]
   * @param {Document} [doc]
   * @param {{ useDataUri?: boolean }} [options]
   * @returns {{ theme: string, href: string, dataUri: string, iconUpdated: boolean, appleTouchUpdated: boolean }}
   */
  function updateFavicon(theme, doc, options = {}) {
    const targetDoc = doc || (typeof document !== 'undefined' ? document : null);
    const resolvedTheme = normalizeTheme(theme || resolveCurrentTheme(targetDoc));
    const filePath = getFaviconPath(resolvedTheme);
    const dataUri = getFaviconDataUri(resolvedTheme);
    const useDataUri = options.useDataUri !== false;

    if (!targetDoc || !targetDoc.head) {
      return {
        theme: resolvedTheme,
        href: filePath,
        dataUri,
        iconUpdated: false,
        appleTouchUpdated: false
      };
    }

    const iconHref = useDataUri ? dataUri : filePath;

    // 1. Manage link[rel="icon"]
    // Re-attaching the link tag forces Chromium/Edge to immediately bind the active
    // navigation hash to this icon with zero latency or fallback.
    const existingIcons = Array.from(targetDoc.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]'));
    const newIcon = targetDoc.createElement('link');
    newIcon.id = 'appFavicon';
    newIcon.rel = 'icon';
    newIcon.type = 'image/svg+xml';
    newIcon.href = iconHref;

    targetDoc.head.appendChild(newIcon);
    existingIcons.forEach(el => {
      if (el !== newIcon) {
        el.remove();
      }
    });

    // 2. Manage link[rel="apple-touch-icon"]
    const existingApples = Array.from(targetDoc.querySelectorAll('link[rel="apple-touch-icon"]'));
    const newApple = targetDoc.createElement('link');
    newApple.id = 'appAppleTouchIcon';
    newApple.rel = 'apple-touch-icon';
    newApple.href = filePath;

    targetDoc.head.appendChild(newApple);
    existingApples.forEach(el => {
      if (el !== newApple) {
        el.remove();
      }
    });

    // 3. Dispatch notification event
    try {
      if (typeof targetDoc.dispatchEvent === 'function') {
        targetDoc.dispatchEvent(new CustomEvent('healthyTrend:faviconUpdated', {
          detail: {
            theme: resolvedTheme,
            href: filePath,
            dataUri: dataUri
          }
        }));
      }
    } catch (_) {}

    return {
      theme: resolvedTheme,
      href: filePath,
      dataUri,
      iconUpdated: true,
      appleTouchUpdated: true
    };
  }

  // Exposed API
  const model = {
    CACHE_VERSION,
    DEFAULT_FAVICON,
    FAVICON_MAP,
    FAVICON_SVGS,
    normalizeTheme,
    getFaviconPath,
    getFaviconSvg,
    getFaviconDataUri,
    resolveCurrentTheme,
    updateFavicon
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = model;
  }
  root.FaviconThemeModel = model;
  root.updateThemeFavicon = updateFavicon;

})(typeof window !== 'undefined' ? window : globalThis);
