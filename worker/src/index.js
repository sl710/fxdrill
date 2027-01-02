/**
 * FxDrill Layer 2 AI Diagnostics Proxy — Cloudflare Worker (`fxdrill-api`)
 * Zero external dependencies, strict CORS whitelist, 8s AbortController timeout,
 * Groq -> Gemini Flash free-tier rotation, and honest Layer 3 degradation contract.
 *
 * Secrets are read ONLY from Cloudflare Worker `env` bindings at runtime.
 */

export const ALLOWED_ORIGINS = Object.freeze([
  'https://fxdrill.lowkeylab.app',
  'http://127.0.0.1:4173',
  'http://localhost:4173',
]);

const ALLOWED_ORIGIN_SET = new Set(ALLOWED_ORIGINS);

export const ALLOWED_QUESTION_IDS = Object.freeze([
  'q001-sumifs-revenue',
  'q002-index-match-lookup',
  'q003-text-cleaning-ifs',
  'q004-countifs-orders',
  'q005-vlookup-exact',
  'q006-mid-right-sku',
  'q007-sum-if-bonus',
  'q008-index-match-2way',
  'q009-iferror-vlookup',
  'q010-xlookup-reverse',
  'q011-iferror-div-margin',
  'q012-xlookup-iferror-combo',
  'q013-round-margin',
  'q014-sumproduct-weighted',
  'q015-if-sumifs-commission',
  'q016-clean-lookup-combo',
]);

const ALLOWED_QUESTION_SET = new Set(ALLOWED_QUESTION_IDS);
const ALLOWED_LOCALES = new Set(['zh-TW', 'en-US']);

export const WORKER_LIMITS = Object.freeze({
  MAX_BODY_BYTES: 4096,
  MAX_FORMULA_LENGTH: 300,
  MAX_CONTEXT_LENGTH: 400,
  UPSTREAM_TIMEOUT_MS: 8000,
});

const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

/**
 * Build strict CORS headers for an allowed origin. Never returns '*'.
 * @param {string | null} origin
 */
function buildCorsHeaders(origin) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (origin && ALLOWED_ORIGIN_SET.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '86400';
  }
  return headers;
}

/**
 * @param {number} status
 * @param {Record<string, any>} payload
 * @param {string | null} origin
 */
function jsonResponse(status, payload, origin) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: buildCorsHeaders(origin),
  });
}

/**
 * Fetch wrapper with strict AbortController timeout.
 * @param {typeof fetch} fetchImpl
 * @param {string} url
 * @param {RequestInit} init
 * @param {number} timeoutMs
 */
async function fetchWithTimeout(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Build compact system & user prompts constrained to FxDrill's 18-function whitelist.
 * @param {{ questionId: string, locale: string, formula: string, errorSummary?: string, promptSummary?: string }} input
 */
function buildDiagnosisPrompt(input) {
  const isZh = input.locale === 'zh-TW';
  const system = isZh
    ? [
        '你是 FxDrill 的 Excel 公式診斷助教，僅可使用 18 個白名單函數：SUM, IF, IFS, IFERROR, SUMIFS, COUNTIFS, VLOOKUP, XLOOKUP, INDEX, MATCH, LEFT, RIGHT, MID, TRIM, TEXT, CONCAT, ROUND, SUMPRODUCT。',
        '請只回傳純 JSON 物件，欄位為 {"summary":"一句話結論","likelyCause":"最可能邏輯錯誤原因","nextStep":"具體修正方向（勿直接洩漏完整答案）"}，總字數不超過 160 字。',
      ].join('\n')
    : [
        'You are the FxDrill Excel formula tutor. Only reference these 18 whitelisted functions: SUM, IF, IFS, IFERROR, SUMIFS, COUNTIFS, VLOOKUP, XLOOKUP, INDEX, MATCH, LEFT, RIGHT, MID, TRIM, TEXT, CONCAT, ROUND, SUMPRODUCT.',
        'Respond strictly with a JSON object: {"summary":"one-line diagnosis","likelyCause":"most likely logic issue","nextStep":"concrete fix direction without giving away the full answer"}. Keep under 120 words.',
      ].join('\n');

  const user = [
    `Question ID: ${input.questionId}`,
    `Locale: ${input.locale}`,
    input.promptSummary ? `Task: ${input.promptSummary}` : '',
    `User Formula: ${input.formula}`,
    input.errorSummary ? `Observed Test Output: ${input.errorSummary}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return { system, user };
}

/**
 * Parse structured JSON from model output gracefully, falling back to plain text summary.
 * @param {string} rawText
 * @param {string} locale
 */
function parseModelDiagnosis(rawText, locale) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return null;

  const cleaned = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && typeof parsed.summary === 'string') {
      return {
        summary: parsed.summary.slice(0, 300),
        likelyCause: typeof parsed.likelyCause === 'string' ? parsed.likelyCause.slice(0, 300) : '',
        nextStep: typeof parsed.nextStep === 'string' ? parsed.nextStep.slice(0, 300) : '',
      };
    }
  } catch {
    // Plain prose fallback
  }

  return {
    summary: cleaned.slice(0, 300),
    likelyCause: '',
    nextStep:
      locale === 'zh-TW'
        ? '請對照表格欄位與測資結果再微調公式參數。'
        : 'Compare your cell ranges and criteria against the failing test case.',
  };
}

/**
 * Classify upstream failure reason for honest Layer 3 degradation reporting.
 * @param {unknown} err
 * @param {number | null} status
 */
function classifyFailure(err, status) {
  if (err && typeof err === 'object' && (err.name === 'AbortError' || err.code === 'ABORT_ERR')) {
    return 'timeout';
  }
  if (status === 429) return 'rate_limited';
  if (status && status >= 500) return 'upstream_error';
  return 'upstream_unavailable';
}

/**
 * Call Groq free-tier OpenAI-compatible chat completions endpoint.
 */
async function callGroqProvider(prompt, env, fetchImpl, timeoutMs) {
  const apiKey = env?.GROQ_API_KEY;
  if (!apiKey || typeof apiKey !== 'string') {
    return { ok: false, reason: 'unconfigured' };
  }

  const model = env?.GROQ_MODEL || DEFAULT_GROQ_MODEL;
  try {
    const res = await fetchWithTimeout(
      fetchImpl,
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 800,
          messages: [
            { role: 'system', content: prompt.system },
            { role: 'user', content: prompt.user },
          ],
        }),
      },
      timeoutMs
    );

    if (!res.ok) {
      return { ok: false, reason: classifyFailure(null, res.status), status: res.status };
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content || typeof content !== 'string') {
      return { ok: false, reason: 'empty_response' };
    }
    return { ok: true, provider: 'groq', model, text: content };
  } catch (err) {
    return { ok: false, reason: classifyFailure(err, null) };
  }
}

/**
 * Call Gemini Flash free-tier generateContent endpoint (API key sent via header).
 */
async function callGeminiProvider(prompt, env, fetchImpl, timeoutMs) {
  const apiKey = env?.GEMINI_API_KEY;
  if (!apiKey || typeof apiKey !== 'string') {
    return { ok: false, reason: 'unconfigured' };
  }

  const model = env?.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  try {
    const res = await fetchWithTimeout(
      fetchImpl,
      endpoint,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: prompt.system }] },
          contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 260,
          },
        }),
      },
      timeoutMs
    );

    if (!res.ok) {
      return { ok: false, reason: classifyFailure(null, res.status), status: res.status };
    }
    const data = await res.json();
    const content = data?.candidates?.[0]?.content?.parts
      ?.map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('')
      .trim();

    if (!content) {
      return { ok: false, reason: 'empty_response' };
    }
    return { ok: true, provider: 'gemini', model, text: content };
  } catch (err) {
    return { ok: false, reason: classifyFailure(err, null) };
  }
}

/**
 * Main testable request handler for FxDrill Cloudflare Worker.
 * @param {Request} request
 * @param {Record<string, any>} [env]
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number }} [options]
 */
export async function handleWorkerRequest(request, env = {}, options = {}) {
  const origin = request.headers.get('Origin');
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? WORKER_LIMITS.UPSTREAM_TIMEOUT_MS;

  try {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    // Strict CORS check whenever an Origin header is supplied
    if (origin && !ALLOWED_ORIGIN_SET.has(origin)) {
      return jsonResponse(403, { ok: false, error: 'CORS origin not allowed' }, null);
    }

    // Handle CORS preflight cleanly
    if (request.method === 'OPTIONS') {
      if (pathname !== '/api/diagnose') {
        return jsonResponse(404, { ok: false, error: 'Not found' }, origin);
      }
      return new Response(null, {
        status: 204,
        headers: buildCorsHeaders(origin),
      });
    }

    // Only POST /api/diagnose is open; all other routes/methods return 404 JSON
    if (pathname !== '/api/diagnose' || request.method !== 'POST') {
      return jsonResponse(404, { ok: false, error: 'Not found' }, origin);
    }

    // Guard body size before parsing
    const contentLength = Number(request.headers.get('Content-Length') || 0);
    if (Number.isFinite(contentLength) && contentLength > WORKER_LIMITS.MAX_BODY_BYTES) {
      return jsonResponse(400, { ok: false, error: 'Request payload too large' }, origin);
    }

    const rawBody = await request.text();
    if (rawBody.length > WORKER_LIMITS.MAX_BODY_BYTES) {
      return jsonResponse(400, { ok: false, error: 'Request payload too large' }, origin);
    }

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON body' }, origin);
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return jsonResponse(400, { ok: false, error: 'Request body must be a JSON object' }, origin);
    }

    const { questionId, locale = 'zh-TW', formula, errorSummary = '', promptSummary = '' } = body;

    if (typeof questionId !== 'string' || !ALLOWED_QUESTION_SET.has(questionId)) {
      return jsonResponse(400, { ok: false, error: 'Invalid or unsupported questionId' }, origin);
    }

    if (typeof locale !== 'string' || !ALLOWED_LOCALES.has(locale)) {
      return jsonResponse(400, { ok: false, error: 'Unsupported locale' }, origin);
    }

    if (typeof formula !== 'string' || formula.trim().length === 0) {
      return jsonResponse(400, { ok: false, error: 'Formula is required' }, origin);
    }

    if (formula.length > WORKER_LIMITS.MAX_FORMULA_LENGTH) {
      return jsonResponse(
        400,
        {
          ok: false,
          error: `Formula exceeds maximum length of ${WORKER_LIMITS.MAX_FORMULA_LENGTH} characters`,
        },
        origin
      );
    }

    const cleanPrompt = buildDiagnosisPrompt({
      questionId,
      locale,
      formula: formula.trim(),
      errorSummary: typeof errorSummary === 'string' ? errorSummary.slice(0, 240) : '',
      promptSummary: typeof promptSummary === 'string' ? promptSummary.slice(0, WORKER_LIMITS.MAX_CONTEXT_LENGTH) : '',
    });

    // Dual free-tier provider rotation: Groq first -> Gemini Flash fallback
    const groqResult = await callGroqProvider(cleanPrompt, env, fetchImpl, timeoutMs);
    let chosen = groqResult;

    if (!groqResult.ok) {
      const geminiResult = await callGeminiProvider(cleanPrompt, env, fetchImpl, timeoutMs);
      chosen = geminiResult;

      if (!geminiResult.ok) {
        // Determine honest degradation reason (prefer rate_limited / timeout over generic unavailable)
        const reasons = [groqResult.reason, geminiResult.reason];
        let degradeReason = 'upstream_unavailable';
        if (reasons.includes('rate_limited')) degradeReason = 'rate_limited';
        else if (reasons.includes('timeout')) degradeReason = 'timeout';
        else if (reasons.every((r) => r === 'unconfigured')) degradeReason = 'unconfigured';

        return jsonResponse(
          200,
          {
            ok: false,
            fallback: 'layer3',
            reason: degradeReason,
          },
          origin
        );
      }
    }

    const parsedDiagnosis = parseModelDiagnosis(chosen.text, locale);
    if (!parsedDiagnosis) {
      return jsonResponse(
        200,
        {
          ok: false,
          fallback: 'layer3',
          reason: 'empty_response',
        },
        origin
      );
    }

    return jsonResponse(
      200,
      {
        ok: true,
        layer: 2,
        provider: chosen.provider,
        model: chosen.model,
        certainty: 'ai_suggestion',
        diagnosis: parsedDiagnosis,
        disclaimer:
          locale === 'zh-TW'
            ? 'AI 即時診斷建議僅供參考，請以測資實際驗證結果與官方 Excel 語法為準。'
            : 'AI diagnosis is generated on demand and may be imperfect. Always verify against the test cases.',
      },
      origin
    );
  } catch {
    // Guaranteed honest degradation: never expose uncaught exceptions or 500 HTML
    return jsonResponse(
      200,
      {
        ok: false,
        fallback: 'layer3',
        reason: 'internal_fallback',
      },
      origin
    );
  }
}

export default {
  /**
   * Cloudflare Worker fetch entrypoint.
   * @param {Request} request
   * @param {Record<string, any>} env
   */
  async fetch(request, env) {
    return handleWorkerRequest(request, env);
  },
};
