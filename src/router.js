/**
 * Clean-URL route definitions & matcher for FxDrill.
 * Strictly supports '/', '/privacy', '/terms', '/support' only (zero payment routes).
 */

export const VALID_ROUTES = Object.freeze(['/', '/privacy', '/terms', '/support']);

/**
 * Normalize a pathname into a clean route key.
 * @param {string} pathname
 * @returns {'/' | '/privacy' | '/terms' | '/support' | 'not-found'}
 */
export function resolveRoute(pathname) {
  const clean = String(pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/index.html') return '/';
  if (clean === '/privacy' || clean === '/privacy/index.html') return '/privacy';
  if (clean === '/terms' || clean === '/terms/index.html') return '/terms';
  if (clean === '/support' || clean === '/support/index.html') return '/support';
  return 'not-found';
}

/**
 * Navigate using History API when in browser.
 * @param {string} path
 * @param {() => void} onRouteChange
 */
export function navigateTo(path, onRouteChange) {
  const target = VALID_ROUTES.includes(path) ? path : '/';
  if (typeof window !== 'undefined' && window.history && window.location.pathname !== target) {
    window.history.pushState({}, '', target);
  }
  onRouteChange();
}
