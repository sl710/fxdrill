import { DiagnosisCache } from './diagnosisCache.js';
import { runLayer1StaticRules } from './layer1Rules.js';

export { DiagnosisCache } from './diagnosisCache.js';
export { runLayer1StaticRules } from './layer1Rules.js';

/**
 * Layer 3 seamless fallback builder.
 * Triggered automatically on HTTP 429, timeout, network error, or daily AI limit reached.
 * Never surfaces alarming red errors or blocks the learner.
 *
 * @param {{
 *   question: any,
 *   locale: 'zh-TW' | 'en-US',
 *   reason?: 'rate_limited' | 'timeout' | 'quota_reached' | 'offline' | 'manual',
 * }} params
 * @returns {import('./index.d.ts').DiagnosisResult}
 */
export function buildLayer3Fallback({ question, locale = 'zh-TW', reason = 'rate_limited' }) {
  const localized = question.locales[locale] || question.locales['zh-TW'];
  const ref = localized.referenceSolution;

  const reasonText =
    locale === 'en-US'
      ? {
          rate_limited: 'AI diagnostics are temporarily busy (429). Showing the verified reference solution & compatibility notes instead.',
          timeout: 'AI response timed out. Showing the verified reference solution & compatibility notes instead.',
          quota_reached: 'Daily free AI diagnostics limit reached. Showing the built-in reference solution & compatibility notes.',
          offline: 'Offline mode: showing the built-in reference solution & compatibility notes.',
          manual: 'Showing the built-in reference solution & compatibility notes.',
        }[reason]
      : {
          rate_limited: '目前免費 AI 診斷尖峰流量較高（已自動降級），改為提供題庫預寫最佳解與新舊版相容性提示：',
          timeout: 'AI 回應逾時（已自動降級），改為提供題庫預寫最佳解與新舊版相容性提示：',
          quota_reached: '今日免費 AI 診斷次數已達上限，已無縫切換為題庫內建預寫最佳解與相容性提示：',
          offline: '離線模式：已自動顯示題庫內建預寫最佳解與新舊版相容性提示：',
          manual: '以下為題庫內建預寫最佳解與新舊版相容性提示：',
        }[reason];

  return {
    layer: 3,
    fromCache: false,
    locale,
    certainty: 'reference_fallback',
    findings: [
      {
        ruleId: 'LAYER3_REFERENCE_FALLBACK',
        severity: 'info',
        certainty: 'reference_fallback',
        title: locale === 'en-US' ? 'Reference Solution & Compatibility Guide' : '預寫最佳解與版本相容性提示',
        message: reasonText,
        suggestion: ref.versionCompatibility,
      },
    ],
    canEscalateToLayer2: false,
    fallback: {
      formula: ref.formula,
      explanation: ref.explanation,
      versionCompatibility: ref.versionCompatibility,
      reason,
    },
  };
}

/**
 * Run Layer 1 local diagnosis (cache + deterministic static rules).
 * Layer 2 Cloudflare Worker escalation will plug into this coordinator in Phase 3.
 *
 * @param {{
 *   question: any,
 *   locale: 'zh-TW' | 'en-US',
 *   formula: string,
 *   cache?: DiagnosisCache | null,
 *   evaluationResult?: import('../engine/FormulaEngineAdapter.d.ts').EvaluationResult | null,
 *   testSuiteResult?: import('../engine/FormulaEngineAdapter.d.ts').TestSuiteResult | null,
 * }} params
 * @returns {import('./index.d.ts').DiagnosisResult}
 */
export function diagnoseLayer1({
  question,
  locale = 'zh-TW',
  formula,
  cache = null,
  evaluationResult = null,
  testSuiteResult = null,
}) {
  const cacheKey = DiagnosisCache.makeKey(question.id, locale, formula);
  if (cache) {
    const cached = cache.get(cacheKey);
    if (cached) {
      return { ...cached, fromCache: true };
    }
  }

  const findings = runLayer1StaticRules({
    formula,
    locale,
    evaluationResult,
    testSuiteResult,
    requiredFunctions: question.requiredFunctions ?? [],
    requireCellReference: true,
  });

  const hasFactError = findings.some((f) => f.certainty === 'fact' && f.severity === 'error');
  const allPassed = Boolean(testSuiteResult?.allPassed);

  /** @type {import('./index.d.ts').DiagnosisResult} */
  const result = {
    layer: 1,
    fromCache: false,
    locale,
    certainty: hasFactError ? 'fact' : 'hint',
    findings,
    // Escalate to Layer 2 AI only when the formula parses/runs without deterministic Layer 1 errors yet still produces wrong semantic results
    canEscalateToLayer2: !allPassed && !hasFactError,
  };

  if (cache) {
    cache.set(cacheKey, result);
  }

  return result;
}
