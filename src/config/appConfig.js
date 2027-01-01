/**
 * FxDrill application configuration (SSOT for static metadata & compliance boundaries).
 * Strictly free, no payment flows, voluntary external sponsorship links only.
 */

export const APP_CONFIG = Object.freeze({
  name: 'FxDrill',
  brand: 'lowkeylab.app',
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
    buyMeACoffeeUrl: 'https://buymeacoffee.com/lowkeylab',
    kofiUrl: 'https://ko-fi.com/lowkeylab',
    placements: Object.freeze(['navbar-right', 'footer', 'solved-card']),
    disclosure: Object.freeze({
      'zh-TW': '純自願贊助、無對價關係（全站功能皆免費開放）',
      'en-US': 'Voluntary support only — no quid pro quo (all features are 100% free)',
    }),
  }),
  aiDiagnostics: Object.freeze({
    endpoint: '/api/diagnose',
    cooldownMs: 10_000,
    dailyLimit: 15,
    timeoutMs: 8_000,
  }),
});
