import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ProgressStore,
  diffLocalDateKeys,
  validateProgressPayload,
} from '../src/state/progressStore.js';
import { resolveRoute } from '../src/router.js';
import { renderSpreadsheetHtml } from '../src/ui/spreadsheetView.js';
import { resolveQuestionIdFromSearch, buildDrillShareUrl } from '../src/ui/appController.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

test('ProgressStore tracks streak across same day, consecutive day, and broken streak', () => {
  const storage = createMemoryStorage();
  let currentDate = new Date(2027, 0, 1, 10, 0, 0);
  const store = new ProgressStore({ storage, now: () => currentDate });

  assert.equal(store.getActiveStreak(), 0);

  // Day 1 solve
  store.recordSolved('q001-sumifs-revenue', '=SUMIFS(D2:D9,B2:B9,"台北",C2:C9,"已付款",D2:D9,">=1000")');
  assert.equal(store.getActiveStreak(), 1);

  // Same day second solve -> streak remains 1
  store.recordSolved('q002-index-match-lookup', '=INDEX(A2:A7,MATCH(E2,B2:B7,0))');
  assert.equal(store.getActiveStreak(), 1);

  // Day 2 solve -> streak increments to 2
  currentDate = new Date(2027, 0, 2, 9, 0, 0);
  store.recordSolved('q003-text-cleaning-ifs', '=CONCAT(LEFT(TRIM(A2),2))');
  assert.equal(store.getActiveStreak(), 2);
  assert.equal(store.getState().streak.longest, 2);

  // Day 5 (gap > 1 day) -> active streak expires to 0, new solve restarts at 1 while longest stays 2
  currentDate = new Date(2027, 0, 5, 9, 0, 0);
  assert.equal(store.getActiveStreak(), 0);
  store.recordSolved('q001-sumifs-revenue', '=SUMIFS(D2:D9,B2:B9,"台北",C2:C9,"已付款",D2:D9,">=1000")');
  assert.equal(store.getActiveStreak(), 1);
  assert.equal(store.getState().streak.longest, 2);
});

test('ProgressStore isolates bilingual drafts and round-trips JSON export/import cleanly', () => {
  const storageA = createMemoryStorage();
  const fixedNow = () => new Date(2027, 0, 1, 12, 0, 0);
  const storeA = new ProgressStore({ storage: storageA, now: fixedNow });

  storeA.setLocale('en-US');
  storeA.setDraft('q001-sumifs-revenue', 'zh-TW', '=SUMIFS(D2:D9,B2:B9,"台北")');
  storeA.setDraft('q001-sumifs-revenue', 'en-US', '=SUMIFS(D2:D9,B2:B9,"North")');
  storeA.recordSolved('q001-sumifs-revenue', '=SUMIFS(D2:D9,B2:B9,"North",C2:C9,"Paid",D2:D9,">=500")');

  const exported = storeA.exportJson();

  const storageB = createMemoryStorage();
  const storeB = new ProgressStore({ storage: storageB, now: fixedNow });
  const importRes = storeB.importJson(exported);
  assert.equal(importRes.ok, true);
  assert.equal(importRes.solvedCount, 1);
  assert.equal(storeB.getState().locale, 'en-US');
  assert.equal(storeB.getDraft('q001-sumifs-revenue', 'zh-TW'), '=SUMIFS(D2:D9,B2:B9,"台北")');
  assert.equal(storeB.getDraft('q001-sumifs-revenue', 'en-US'), '=SUMIFS(D2:D9,B2:B9,"North")');
});

test('ProgressStore rejects malformed or invalid schemaVersion JSON safely', () => {
  const store = new ProgressStore({ storage: createMemoryStorage() });

  assert.equal(store.importJson('{not valid json').ok, false);
  assert.equal(store.importJson(JSON.stringify({ schemaVersion: 99, solved: {} })).ok, false);
  assert.equal(validateProgressPayload([]).ok, false);
  assert.equal(diffLocalDateKeys('2027-01-01', '2027-01-02'), 1);
});

test('Clean URL router allows /, /privacy, /terms, /support and rejects /refund', () => {
  assert.equal(resolveRoute('/'), '/');
  assert.equal(resolveRoute('/privacy'), '/privacy');
  assert.equal(resolveRoute('/privacy/'), '/privacy');
  assert.equal(resolveRoute('/terms'), '/terms');
  assert.equal(resolveRoute('/support'), '/support');
  assert.equal(resolveRoute('/refund'), 'not-found');
  assert.equal(resolveRoute('/paywall'), 'not-found');
});

test('Spreadsheet renderer escapes HTML and highlights target cell preview', () => {
  const html = renderSpreadsheetHtml({
    dataset: {
      sheetName: '<script>alert(1)</script>',
      headers: ['Item', 'Amount'],
      rows: [['<img src=x>', 1200]],
      startRow: 1,
    },
    targetCell: 'C2',
    targetPreview: { hasRun: true, ok: true, passed: true, value: 1200 },
  });

  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('is-target-pass'));
  assert.ok(html.includes('1,200'));
});

test('URL ?q= query helper resolves valid question IDs, rejects unknown IDs, and builds share URL', () => {
  assert.equal(resolveQuestionIdFromSearch('?q=q005-vlookup-exact'), 'q005-vlookup-exact');
  assert.equal(resolveQuestionIdFromSearch('?foo=1&q=q012-xlookup-iferror-combo'), 'q012-xlookup-iferror-combo');
  assert.equal(resolveQuestionIdFromSearch('?q=nonexistent-id'), null);
  assert.equal(resolveQuestionIdFromSearch('?q='), null);
  assert.equal(resolveQuestionIdFromSearch(''), null);
  assert.equal(
    buildDrillShareUrl('q005-vlookup-exact'),
    'https://fxdrill.lowkeylab.app/?q=q005-vlookup-exact'
  );
});
