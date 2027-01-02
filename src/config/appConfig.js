/**
 * FxDrill application configuration (SSOT for static metadata & compliance boundaries).
 * Strictly free, no payment flows, voluntary external sponsorship links only.
 * Zero API keys or secrets may ever live in frontend config.
 */

export const PRODUCTION_DIAGNOSE_API_URL = 'https://api.fxdrill.lowkeylab.app/api/diagnose';
export const LOCAL_DIAGNOSE_API_URL = 'http://127.0.0.1:8787/api/diagnose';

/**
 * Optional build-time override injected ONLY into `dist/` by `scripts/build.mjs`
 * when `FXDRILL_DIAGNOSE_API_URL` is configured in CI/CD.
 */
export const BUILD_DIAGNOSE_API_URL = '';

/**
 * Resolve Layer 2 `/api/diagnose` URL cleanly by runtime environment:
 * 1. Explicit runtime global override (`globalThis.__FXDRILL_DIAGNOSE_API_URL__`)
 * 2. Explicit build-time injection (`BUILD_DIAGNOSE_API_URL`)
 * 3. Production domain (`fxdrill.lowkeylab.app`) -> `https://api.fxdrill.lowkeylab.app/api/diagnose`
 * 4. Local development (`127.0.0.1` / `localhost`) -> `http://127.0.0.1:8787/api/diagnose`
 * 5. Unconfigured preview hosts (e.g. `*.pages.dev`) -> `''` (seamless Layer 3 fallback)
 *
 * @param {{ overrideUrl?: string, buildUrl?: string, hostname?: string }} [ctx]
 * @returns {string}
 */
export function resolveDiagnoseApiUrl(ctx = {}) {
  const runtimeOverride =
    typeof ctx.overrideUrl === 'string'
      ? ctx.overrideUrl.trim()
      : typeof globalThis !== 'undefined' && typeof globalThis.__FXDRILL_DIAGNOSE_API_URL__ === 'string'
        ? globalThis.__FXDRILL_DIAGNOSE_API_URL__.trim()
        : '';
  if (runtimeOverride) return runtimeOverride;

  const buildOverride = typeof ctx.buildUrl === 'string' ? ctx.buildUrl.trim() : BUILD_DIAGNOSE_API_URL.trim();
  if (buildOverride) return buildOverride;

  const host =
    typeof ctx.hostname === 'string'
      ? ctx.hostname.toLowerCase()
      : typeof window !== 'undefined' && window.location
        ? window.location.hostname.toLowerCase()
        : '';

  if (host === 'fxdrill.lowkeylab.app' || host === 'www.fxdrill.lowkeylab.app') {
    return PRODUCTION_DIAGNOSE_API_URL;
  }
  if (host === '127.0.0.1' || host === 'localhost') {
    return LOCAL_DIAGNOSE_API_URL;
  }
  return '';
}

export const DIAGNOSE_API_URL = resolveDiagnoseApiUrl();

export const APP_CONFIG = Object.freeze({
  name: 'FxDrill',
  brand: 'lowkeylab.app',
  brandName: 'Lowkey Lab',
  brandUrl: 'https://lowkeylab.app',
  domain: 'fxdrill.lowkeylab.app',
  url: 'https://fxdrill.lowkeylab.app',
  license: 'MIT',
  supportedLocales: Object.freeze(['zh-TW', 'en-US']),
  defaultLocale: 'zh-TW',
  storageKey: 'fxdrill_progress_v1',
  legalRoutes: Object.freeze({
    privacy: '/privacy',
    terms: '/terms',
    support: '/support',
  }),
  sponsorship: Object.freeze({
    // Pure static external links only — strictly voluntary, no quid pro quo.
    kofiUrl: 'https://ko-fi.com/lowkeylab',
    placements: Object.freeze(['navbar-right', 'footer', 'solved-card']),
    disclosure: Object.freeze({
      'zh-TW': '純自願贊助、無對價關係（全站功能皆免費開放）',
      'en-US': 'Voluntary support only — no quid pro quo (all features are 100% free)',
    }),
  }),
  aiDiagnostics: Object.freeze({
    apiUrl: DIAGNOSE_API_URL,
    productionApiUrl: PRODUCTION_DIAGNOSE_API_URL,
    localApiUrl: LOCAL_DIAGNOSE_API_URL,
    endpoint: '/api/diagnose',
    cooldownMs: 10_000,
    dailyLimit: 10,
    timeoutMs: 8_000,
    maxFormulaLength: 300,
  }),
});
