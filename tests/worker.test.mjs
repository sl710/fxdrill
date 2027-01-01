import test from 'node:test';
import assert from 'node:assert/strict';

import {
  handleWorkerRequest,
  ALLOWED_ORIGINS,
  ALLOWED_QUESTION_IDS,
  WORKER_LIMITS,
} from '../worker/src/index.js';
import { QUESTION_BANK } from '../src/data/questions/index.js';
import { requestLayer2Diagnosis, DiagnosisCache } from '../src/diagnostics/index.js';
import { ProgressStore } from '../src/state/progressStore.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function makeDiagnoseRequest(body, { origin = 'https://fxdrill.lowkeylab.app', method = 'POST', path = '/api/diagnose' } = {}) {
  const headers = new Headers();
  if (origin !== null) headers.set('Origin', origin);
  if (method === 'POST') headers.set('Content-Type', 'application/json');
  return new Request(`https://api.fxdrill.lowkeylab.app${path}`, {
    method,
    headers,
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
}

test('Worker questionId whitelist stays synced with QUESTION_BANK', () => {
  const bankIds = QUESTION_BANK.map((q) => q.id).sort();
  assert.deepEqual([...ALLOWED_QUESTION_IDS].sort(), bankIds);
});

test('Worker enforces strict CORS whitelist (allows 3 origins, never "*", rejects evil origin)', async () => {
  for (const allowedOrigin of ALLOWED_ORIGINS) {
    const preflight = makeDiagnoseRequest(null, { origin: allowedOrigin, method: 'OPTIONS' });
    const res = await handleWorkerRequest(preflight, {});
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), allowedOrigin);
    assert.notEqual(res.headers.get('Access-Control-Allow-Origin'), '*');
  }

  const evilPreflight = makeDiagnoseRequest(null, { origin: 'https://evil.example.com', method: 'OPTIONS' });
  const evilRes = await handleWorkerRequest(evilPreflight, {});
  assert.equal(evilRes.status, 403);
  assert.equal(evilRes.headers.get('Access-Control-Allow-Origin'), null);

  const evilPost = makeDiagnoseRequest(
    { questionId: 'q001-sumifs-revenue', locale: 'zh-TW', formula: '=SUM(D2:D9)' },
    { origin: 'https://evil.example.com' }
  );
  const evilPostRes = await handleWorkerRequest(evilPost, {});
  assert.equal(evilPostRes.status, 403);
});

test('Worker rejects non-/api/diagnose routes and non-POST methods with 404 JSON', async () => {
  const getRes = await handleWorkerRequest(
    makeDiagnoseRequest(null, { method: 'GET', path: '/api/diagnose' }),
    {}
  );
  assert.equal(getRes.status, 404);
  const getBody = await getRes.json();
  assert.equal(getBody.ok, false);

  const otherRes = await handleWorkerRequest(
    makeDiagnoseRequest({}, { method: 'POST', path: '/api/unknown' }),
    {}
  );
  assert.equal(otherRes.status, 404);
});

test('Worker rejects oversized formula (> 300 chars) and invalid questionId with 400 JSON', async () => {
  const longFormula = '=' + 'A'.repeat(WORKER_LIMITS.MAX_FORMULA_LENGTH + 5);
  const resLong = await handleWorkerRequest(
    makeDiagnoseRequest({
      questionId: 'q001-sumifs-revenue',
      locale: 'zh-TW',
      formula: longFormula,
    }),
    {}
  );
  assert.equal(resLong.status, 400);
  const bodyLong = await resLong.json();
  assert.equal(bodyLong.ok, false);

  const resBadQ = await handleWorkerRequest(
    makeDiagnoseRequest({
      questionId: 'q999-injected-id',
      locale: 'en-US',
      formula: '=SUM(A1:A5)',
    }),
    {}
  );
  assert.equal(resBadQ.status, 400);
});

test('Worker calls Groq first and returns structured Layer 2 diagnosis on success', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                summary: '條件範圍漏了金額門檻',
                likelyCause: '只篩選了門市與狀態，尚未加上 >=1000 條件。',
                nextStep: '在 SUMIFS 最後補上一組 D2:D9, ">=1000"。',
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const res = await handleWorkerRequest(
    makeDiagnoseRequest(
      {
        questionId: 'q001-sumifs-revenue',
        locale: 'zh-TW',
        formula: '=SUMIFS(D2:D9, B2:B9, "台北", C2:C9, "已付款")',
      },
      { origin: 'http://127.0.0.1:4173' }
    ),
    { GROQ_API_KEY: 'test-groq-token', GEMINI_API_KEY: 'test-gemini-token' },
    { fetchImpl: mockFetch }
  );

  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'http://127.0.0.1:4173');
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.includes('api.groq.com'));

  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.layer, 2);
  assert.equal(data.provider, 'groq');
  assert.equal(data.diagnosis.summary, '條件範圍漏了金額門檻');
});

test('Worker automatically fails over from Groq (429) to Gemini Flash', async () => {
  const calledUrls = [];
  const mockFetch = async (url) => {
    calledUrls.push(url);
    if (url.includes('api.groq.com')) {
      return new Response(JSON.stringify({ error: 'rate_limit_exceeded' }), { status: 429 });
    }
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    summary: 'Missing amount filter in SUMIFS',
                    likelyCause: 'Invoices under $500 are still included.',
                    nextStep: 'Add D2:D9, ">=500" as the final criteria pair.',
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const res = await handleWorkerRequest(
    makeDiagnoseRequest(
      {
        questionId: 'q001-sumifs-revenue',
        locale: 'en-US',
        formula: '=SUMIFS(D2:D9, B2:B9, "North", C2:C9, "Paid")',
      },
      { origin: 'http://localhost:4173' }
    ),
    { GROQ_API_KEY: 'test-groq-token', GEMINI_API_KEY: 'test-gemini-token' },
    { fetchImpl: mockFetch }
  );

  assert.equal(res.status, 200);
  assert.equal(calledUrls.length, 2);
  assert.ok(calledUrls[0].includes('api.groq.com'));
  assert.ok(calledUrls[1].includes('generativelanguage.googleapis.com'));

  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.layer, 2);
  assert.equal(data.provider, 'gemini');
  assert.equal(data.diagnosis.summary, 'Missing amount filter in SUMIFS');
});

test('Worker degrades honestly to Layer 3 JSON when both Groq and Gemini fail or time out', async () => {
  // Case A: Both hit HTTP 429
  const mock429Fetch = async () => new Response('Too Many Requests', { status: 429 });
  const res429 = await handleWorkerRequest(
    makeDiagnoseRequest({
      questionId: 'q002-index-match-lookup',
      locale: 'en-US',
      formula: '=INDEX(A2:A7, MATCH(E2, B2:B7, 0))',
    }),
    { GROQ_API_KEY: 'k1', GEMINI_API_KEY: 'k2' },
    { fetchImpl: mock429Fetch }
  );
  assert.equal(res429.status, 200);
  const body429 = await res429.json();
  assert.deepEqual(body429, { ok: false, fallback: 'layer3', reason: 'rate_limited' });

  // Case B: Both hang and trigger AbortController timeout
  const mockTimeoutFetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        const err = new Error('Aborted');
        err.name = 'AbortError';
        reject(err);
      });
    });

  const resTimeout = await handleWorkerRequest(
    makeDiagnoseRequest({
      questionId: 'q002-index-match-lookup',
      locale: 'zh-TW',
      formula: '=INDEX(A2:A7, MATCH(E2, B2:B7, 0))',
    }),
    { GROQ_API_KEY: 'k1', GEMINI_API_KEY: 'k2' },
    { fetchImpl: mockTimeoutFetch, timeoutMs: 25 }
  );
  assert.equal(resTimeout.status, 200);
  const bodyTimeout = await resTimeout.json();
  assert.deepEqual(bodyTimeout, { ok: false, fallback: 'layer3', reason: 'timeout' });
});

test('Frontend Layer 2 client enforces 10s cooldown, daily quota cap, caching, and seamless Layer 3 fallback', async () => {
  const storage = createMemoryStorage();
  let nowMs = new Date(2027, 0, 1, 10, 0, 0).getTime();
  const store = new ProgressStore({ storage, now: () => new Date(nowMs) });
  const cache = new DiagnosisCache();
  const q1 = QUESTION_BANK[0];

  let fetchCalls = 0;
  const mockWorkerFetch = async () => {
    fetchCalls += 1;
    return new Response(
      JSON.stringify({
        ok: true,
        layer: 2,
        provider: 'groq',
        model: 'llama-3.1-8b-instant',
        diagnosis: {
          summary: 'Missing threshold',
          likelyCause: 'Need >=500 criteria',
          nextStep: 'Append D2:D9, ">=500"',
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  // First call hits mock worker -> Layer 2
  const r1 = await requestLayer2Diagnosis({
    question: q1,
    locale: 'en-US',
    formula: '=SUMIFS(D2:D9, B2:B9, "North")',
    progressStore: store,
    cache,
    apiUrl: 'http://127.0.0.1:8787/api/diagnose',
    fetchImpl: mockWorkerFetch,
  });
  assert.equal(r1.layer, 2);
  assert.equal(r1.provider, 'groq');
  assert.equal(fetchCalls, 1);

  // Same formula immediately hits Layer 2 cache (0 network calls)
  const r1Cached = await requestLayer2Diagnosis({
    question: q1,
    locale: 'en-US',
    formula: '=SUMIFS(D2:D9, B2:B9, "North")',
    progressStore: store,
    cache,
    apiUrl: 'http://127.0.0.1:8787/api/diagnose',
    fetchImpl: mockWorkerFetch,
  });
  assert.equal(r1Cached.fromCache, true);
  assert.equal(fetchCalls, 1);

  // Different formula within 10s -> blocked by cooldown
  nowMs += 3000;
  const rCooldown = await requestLayer2Diagnosis({
    question: q1,
    locale: 'en-US',
    formula: '=SUMIFS(D2:D9, C2:C9, "Paid")',
    progressStore: store,
    cache,
    apiUrl: 'http://127.0.0.1:8787/api/diagnose',
    fetchImpl: mockWorkerFetch,
  });
  assert.equal(rCooldown.blockedByCooldown, true);
  assert.equal(rCooldown.cooldownRemainingSec, 7);

  // Advance past cooldown and exhaust daily limit (dailyLimit = 1 for fast test) -> Layer 3 fallback
  nowMs += 10_000;
  const rQuota = await requestLayer2Diagnosis({
    question: q1,
    locale: 'en-US',
    formula: '=SUMIFS(D2:D9, C2:C9, "Paid")',
    progressStore: store,
    cache,
    apiUrl: 'http://127.0.0.1:8787/api/diagnose',
    fetchImpl: mockWorkerFetch,
    dailyLimit: 1,
  });
  assert.equal(rQuota.layer, 3);
  assert.equal(rQuota.certainty, 'reference_fallback');
  assert.equal(rQuota.fallback.reason, 'quota_reached');

  // Worker returns { ok: false, fallback: 'layer3' } -> seamless Layer 3 fallback
  const rFallback = await requestLayer2Diagnosis({
    question: q1,
    locale: 'en-US',
    formula: '=SUM(D2:D9)',
    progressStore: store,
    cache,
    apiUrl: 'http://127.0.0.1:8787/api/diagnose',
    fetchImpl: async () =>
      new Response(JSON.stringify({ ok: false, fallback: 'layer3', reason: 'rate_limited' }), {
        status: 200,
      }),
    dailyLimit: 10,
  });
  assert.equal(rFallback.layer, 3);
  assert.equal(rFallback.fallback.reason, 'rate_limited');
});
