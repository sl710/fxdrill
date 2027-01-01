import { APP_CONFIG } from '../config/appConfig.js';
import { DiagnosisCache } from './diagnosisCache.js';
import { runLayer1StaticRules } from './layer1Rules.js';

export { DiagnosisCache } from './diagnosisCache.js';
export { runLayer1StaticRules } from './layer1Rules.js';

/**
 * Layer 3 seamless fallback builder.
 * Triggered automatically on HTTP 429, timeout, network error, unconfigured endpoint, or daily AI limit reached.
 * Never surfaces alarming red errors or blocks the learner.
 *
 * @param {{
 *   question: any,
 *   locale: 'zh-TW' | 'en-US',
 *   reason?: 'rate_limited' | 'timeout' | 'quota_reached' | 'offline' | 'unconfigured' | 'upstream_unavailable' | 'manual',
 * }} params
 * @returns {import('./index.d.ts').DiagnosisResult}
 */
export function buildLayer3Fallback({ question, locale = 'zh-TW', reason = 'rate_limited' }) {
  const localized = question.locales[locale] || question.locales['zh-TW'];
  const ref = localized.referenceSolution;

  const enReasons = {
    rate_limited:
      'Free AI tier is currently busy (HTTP 429). Seamlessly switched to the built-in offline reference solution and compatibility notes.',
    timeout:
      'AI response timed out after 8 seconds. Seamlessly switched to the built-in offline reference solution and compatibility notes.',
    quota_reached:
      'You have used all free AI diagnostics for today. Seamlessly switched to the built-in offline reference solution and compatibility notes.',
    offline:
      'AI endpoint is currently unreachable or offline. Showing the built-in offline reference solution and compatibility notes.',
    unconfigured:
      'Live AI proxy is not configured on this environment. Showing the built-in offline reference solution and compatibility notes.',
    upstream_unavailable:
      'Upstream AI models are temporarily unavailable. Showing the built-in offline reference solution and compatibility notes.',
    manual: 'Showing the built-in offline reference solution and Excel version compatibility notes.',
  };

  const zhReasons = {
    rate_limited:
      '免費 AI 服務尖峰限流（HTTP 429），已無縫切換為 Layer 3 離線參考解與新舊版相容性提示：',
    timeout:
      'AI 回應超過 8 秒逾時，已無縫切換為 Layer 3 離線參考解與新舊版相容性提示：',
    quota_reached:
      '今日免費 AI 診斷次數已用完，已無縫切換為 Layer 3 離線參考解與新舊版相容性提示：',
    offline:
      '目前無法連線至 AI 代理或處於離線模式，已自動顯示 Layer 3 離線參考解與相容性提示：',
    unconfigured:
      '此環境尚未設定即時 AI 代理，已自動顯示 Layer 3 離線參考解與相容性提示：',
    upstream_unavailable:
      '上游免費模型暫時忙碌中，已無縫切換為 Layer 3 離線參考解與相容性提示：',
    manual: '以下為題庫內建 Layer 3 離線參考解與 Excel 版本相容性提示：',
  };

  const reasonText = (locale === 'en-US' ? enReasons : zhReasons)[reason] ||
    (locale === 'en-US' ? enReasons.upstream_unavailable : zhReasons.upstream_unavailable);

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
        title:
          locale === 'en-US'
            ? 'Layer 3 Offline Reference Solution'
            : 'Layer 3 離線參考解與相容性提示',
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
    canEscalateToLayer2: !allPassed && !hasFactError,
  };

  if (cache) {
    cache.set(cacheKey, result);
  }

  return result;
}

/**
 * Map Worker degradation reason strings into Layer 3 fallback reason codes.
 * @param {unknown} rawReason
 */
function normalizeDegradeReason(rawReason) {
  const allowed = new Set([
    'rate_limited',
    'timeout',
    'quota_reached',
    'offline',
    'unconfigured',
    'upstream_unavailable',
  ]);
  return typeof rawReason === 'string' && allowed.has(rawReason) ? rawReason : 'upstream_unavailable';
}

/**
 * Request Layer 2 AI diagnosis via Cloudflare Worker `/api/diagnose` with:
 * - Layer 2 local cache check (0 cost on repeat)
 * - 10-second client cooldown guard
 * - Daily local quota cap (default 10/day) -> seamless Layer 3 fallback
 * - 8-second AbortController timeout -> seamless Layer 3 fallback
 * - HTTP 429 / network error / Worker `{ fallback: 'layer3' }` -> seamless Layer 3 fallback
 *
 * @param {{
 *   question: any,
 *   locale: 'zh-TW' | 'en-US',
 *   formula: string,
 *   testSuiteResult?: import('../engine/FormulaEngineAdapter.d.ts').TestSuiteResult | null,
 *   progressStore?: any,
 *   cache?: DiagnosisCache | null,
 *   apiUrl?: string,
 *   fetchImpl?: typeof fetch,
 *   timeoutMs?: number,
 *   dailyLimit?: number,
 *   cooldownMs?: number,
 * }} params
 * @returns {Promise<import('./index.d.ts').DiagnosisResult>}
 */
export async function requestLayer2Diagnosis({
  question,
  locale = 'zh-TW',
  formula,
  testSuiteResult = null,
  progressStore = null,
  cache = null,
  apiUrl = APP_CONFIG.aiDiagnostics.apiUrl,
  fetchImpl = globalThis.fetch,
  timeoutMs = APP_CONFIG.aiDiagnostics.timeoutMs,
  dailyLimit = APP_CONFIG.aiDiagnostics.dailyLimit,
  cooldownMs = APP_CONFIG.aiDiagnostics.cooldownMs,
}) {
  const trimmedFormula = String(formula ?? '').trim();
  const l2CacheKey = `l2::${DiagnosisCache.makeKey(question.id, locale, trimmedFormula)}`;

  if (cache) {
    const cached = cache.get(l2CacheKey);
    if (cached) {
      return { ...cached, fromCache: true };
    }
  }

  // Enforce daily quota & 10-second cooldown
  if (progressStore) {
    const quota = progressStore.getAiQuotaStatus(dailyLimit, cooldownMs);
    if (quota.isDailyLimitReached) {
      return buildLayer3Fallback({ question, locale, reason: 'quota_reached' });
    }
    if (quota.cooldownRemainingMs > 0) {
      return {
        layer: 2,
        fromCache: false,
        locale,
        certainty: 'ai_suggestion',
        findings: [],
        canEscalateToLayer2: false,
        blockedByCooldown: true,
        cooldownRemainingSec: quota.cooldownRemainingSec,
      };
    }
  }

  // Empty API URL or oversized formula gracefully degrades to Layer 3
  if (!apiUrl || typeof fetchImpl !== 'function') {
    return buildLayer3Fallback({ question, locale, reason: 'unconfigured' });
  }
  if (!trimmedFormula || trimmedFormula.length > APP_CONFIG.aiDiagnostics.maxFormulaLength) {
    return buildLayer3Fallback({ question, locale, reason: 'manual' });
  }

  // Build concise, non-sensitive test failure summary for Layer 2 context
  const failedCase = testSuiteResult?.results?.find((r) => !r.passed);
  const errorSummary = failedCase
    ? `Case "${failedCase.id}": expected=${JSON.stringify(failedCase.expected)}, actual=${JSON.stringify(failedCase.actual)}${failedCase.errorCode ? ` (${failedCase.errorCode})` : ''}`
    : '';
  const loc = question.locales[locale] || question.locales['zh-TW'];

  if (progressStore) {
    progressStore.recordAiRequest();
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        questionId: question.id,
        locale,
        formula: trimmedFormula,
        errorSummary: errorSummary.slice(0, 240),
        promptSummary: String(loc.prompt || '').slice(0, 400),
      }),
      signal: controller.signal,
    });

    if (response.status === 429) {
      return buildLayer3Fallback({ question, locale, reason: 'rate_limited' });
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      return buildLayer3Fallback({ question, locale, reason: 'upstream_unavailable' });
    }

    if (!response.ok || !payload || payload.ok !== true || payload.fallback === 'layer3') {
      return buildLayer3Fallback({
        question,
        locale,
        reason: normalizeDegradeReason(payload?.reason),
      });
    }

    const diag = payload.diagnosis || {};
    const disclaimer =
      payload.disclaimer ||
      (locale === 'en-US'
        ? 'AI-generated suggestion for reference only. Verify against test cases.'
        : 'AI 即時診斷建議僅供參考，請以實際測資驗證結果為準。');

    /** @type {import('./index.d.ts').DiagnosisResult} */
    const l2Result = {
      layer: 2,
      fromCache: false,
      locale,
      certainty: 'ai_suggestion',
      provider: payload.provider === 'gemini' ? 'gemini' : 'groq',
      model: typeof payload.model === 'string' ? payload.model : undefined,
      disclaimer,
      canEscalateToLayer2: false,
      findings: [
        {
          ruleId: 'LAYER2_AI_DIAGNOSIS',
          severity: 'info',
          certainty: 'ai_suggestion',
          title:
            diag.summary ||
            (locale === 'en-US' ? 'AI Diagnosis Summary' : 'AI 邏輯診斷摘要'),
          message:
            diag.likelyCause ||
            (locale === 'en-US'
              ? 'Review your formula criteria and cell references.'
              : '請檢查公式中的條件邏輯與儲存格範圍。'),
          suggestion: diag.nextStep || undefined,
        },
      ],
    };

    if (cache) {
      cache.set(l2CacheKey, l2Result);
    }

    return l2Result;
  } catch (err) {
    if (err && typeof err === 'object' && (err.name === 'AbortError' || err.code === 'ABORT_ERR')) {
      return buildLayer3Fallback({ question, locale, reason: 'timeout' });
    }
    return buildLayer3Fallback({ question, locale, reason: 'offline' });
  } finally {
    clearTimeout(timer);
  }
}
