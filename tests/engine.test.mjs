import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createDefaultFormulaEngine,
  WHITELISTED_FUNCTIONS,
  ExcelErrorCode,
} from '../src/engine/index.js';
import {
  DiagnosisCache,
  diagnoseLayer1,
  buildLayer3Fallback,
  runLayer1StaticRules,
} from '../src/diagnostics/index.js';
import { QUESTION_BANK } from '../src/data/questions/index.js';

const engine = createDefaultFormulaEngine();

const SAMPLE_GRID = {
  headers: ['ID', 'Region', 'Status', 'Amount', 'Date', 'RawName'],
  rows: [
    ['A-01', 'North', 'Paid', 1000, '2026-01-15', '  Alice   Chen  '],
    ['A-02', 'South', 'Paid', 500, '2026-02-20', 'Bob Wu'],
    ['A-03', 'North', 'Pending', 750, '2026-03-05', '  Carol  '],
    ['A-04', 'North', 'Paid', 2500, '2026-03-22', 'Dave Lin'],
  ],
  startRow: 1,
  extraCells: {
    H1: 0,
    H2: 100,
    H3: 500,
    H4: 1000,
    H5: 2000,
    I1: 'Tier1',
    I2: 'Tier2',
    I3: 'Tier3',
    I4: 'Tier4',
    I5: 'Tier5',
  },
};

test('Engine metadata enforces MIT license and exact 14 whitelisted functions', () => {
  const meta = engine.getEngineMeta();
  assert.equal(meta.license, 'MIT');
  assert.equal(meta.supportedFunctions.length, 14);
  assert.deepEqual([...meta.supportedFunctions], [...WHITELISTED_FUNCTIONS]);
});

test('1. SUM handles ranges, ignores text/booleans in ranges, and sums scalars', () => {
  const r1 = engine.evaluate('=SUM(D2:D5)', SAMPLE_GRID);
  assert.equal(r1.ok, true);
  assert.equal(r1.value, 4750);

  const r2 = engine.evaluate('=SUM(D2:D5, B2:B5, 250)', SAMPLE_GRID);
  assert.equal(r2.ok, true);
  assert.equal(r2.value, 5000);
});

test('2 & 3. IF and IFS support lazy evaluation and #N/A fallback behavior', () => {
  // Lazy evaluation must prevent #DIV/0! when branch is not taken
  const lazyIf = engine.evaluate('=IF(H1=0, "Safe", 100/H1)', SAMPLE_GRID);
  assert.equal(lazyIf.ok, true);
  assert.equal(lazyIf.value, 'Safe');

  const ifsMatch = engine.evaluate('=IFS(D2>=2000, "High", D2>=1000, "Mid", TRUE, "Low")', SAMPLE_GRID);
  assert.equal(ifsMatch.ok, true);
  assert.equal(ifsMatch.value, 'Mid');

  const ifsNoMatch = engine.evaluate('=IFS(D2>5000, "Huge", D2<0, "Neg")', SAMPLE_GRID);
  assert.equal(ifsNoMatch.ok, false);
  assert.equal(ifsNoMatch.errorCode, ExcelErrorCode.NA);
});

test('4 & 5. SUMIFS and COUNTIFS support multi-criteria, operators, and wildcards', () => {
  const sumifs = engine.evaluate('=SUMIFS(D2:D5, B2:B5, "North", C2:C5, "Paid", D2:D5, ">=1000")', SAMPLE_GRID);
  assert.equal(sumifs.ok, true);
  assert.equal(sumifs.value, 3500);

  const countWildcard = engine.evaluate('=COUNTIFS(A2:A5, "A-0*", C2:C5, "<>Pending")', SAMPLE_GRID);
  assert.equal(countWildcard.ok, true);
  assert.equal(countWildcard.value, 3);

  const mismatch = engine.evaluate('=SUMIFS(D2:D5, B2:B4, "North")', SAMPLE_GRID);
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.errorCode, ExcelErrorCode.VALUE);
});

test('6. VLOOKUP supports exact match, approximate match, wildcards, and error codes', () => {
  const exact = engine.evaluate('=VLOOKUP("A-04", A2:D5, 4, FALSE)', SAMPLE_GRID);
  assert.equal(exact.ok, true);
  assert.equal(exact.value, 2500);

  const approx = engine.evaluate('=VLOOKUP(750, H1:I5, 2, TRUE)', SAMPLE_GRID);
  assert.equal(approx.ok, true);
  assert.equal(approx.value, 'Tier3');

  const outOfCols = engine.evaluate('=VLOOKUP("A-01", A2:B5, 3, FALSE)', SAMPLE_GRID);
  assert.equal(outOfCols.ok, false);
  assert.equal(outOfCols.errorCode, ExcelErrorCode.REF);

  const notFound = engine.evaluate('=VLOOKUP("Z-99", A2:D5, 2, FALSE)', SAMPLE_GRID);
  assert.equal(notFound.ok, false);
  assert.equal(notFound.errorCode, ExcelErrorCode.NA);
});

test('7 & 8. INDEX + MATCH handle exact, ascending, descending, and whole-column slicing', () => {
  const leftLookup = engine.evaluate('=INDEX(A2:A5, MATCH("Pending", C2:C5, 0))', SAMPLE_GRID);
  assert.equal(leftLookup.ok, true);
  assert.equal(leftLookup.value, 'A-03');

  const colSum = engine.evaluate('=SUM(INDEX(A2:D5, 0, 4))', SAMPLE_GRID);
  assert.equal(colSum.ok, true);
  assert.equal(colSum.value, 4750);

  const matchAsc = engine.evaluate('=MATCH(1200, H1:H5, 1)', SAMPLE_GRID);
  assert.equal(matchAsc.ok, true);
  assert.equal(matchAsc.value, 4);
});

test('9, 10, 11, 12. LEFT, RIGHT, MID, TRIM clean and slice text accurately', () => {
  assert.equal(engine.evaluate('=TRIM(F2)', SAMPLE_GRID).value, 'Alice Chen');
  assert.equal(engine.evaluate('=LEFT(TRIM(F2), 5)', SAMPLE_GRID).value, 'Alice');
  assert.equal(engine.evaluate('=RIGHT(TRIM(F2), 4)', SAMPLE_GRID).value, 'Chen');
  assert.equal(engine.evaluate('=MID(A2, 3, 2)', SAMPLE_GRID).value, '01');
});

test('13 & 14. TEXT formats numbers/percentages/dates and CONCAT joins scalars + ranges', () => {
  assert.equal(engine.evaluate('=TEXT(D5, "$#,##0")', SAMPLE_GRID).value, '$2,500');
  assert.equal(engine.evaluate('=TEXT(0.125, "0.0%")', SAMPLE_GRID).value, '12.5%');
  assert.equal(engine.evaluate('=TEXT(E2, "yyyy/mm/dd")', SAMPLE_GRID).value, '2026/01/15');
  assert.equal(engine.evaluate('=TEXT(42, "0000")', SAMPLE_GRID).value, '0042');
  assert.equal(engine.evaluate('=CONCAT(A2:B2, "-", D2)', SAMPLE_GRID).value, 'A-01North-1000');
});

test('Operators, precedence, percentages, and security boundaries work properly', () => {
  assert.equal(engine.evaluate('=10 + 2 * 3^2', SAMPLE_GRID).value, 28);
  assert.equal(engine.evaluate('=200 * 15%', SAMPLE_GRID).value, 30);
  assert.equal(engine.evaluate('="Hello" & " " & "FxDrill"', SAMPLE_GRID).value, 'Hello FxDrill');

  // Non-whitelisted function must return #NAME?
  const xlookup = engine.evaluate('=XLOOKUP("A-01", A2:A5, D2:D5)', SAMPLE_GRID);
  assert.equal(xlookup.ok, false);
  assert.equal(xlookup.errorCode, ExcelErrorCode.NAME);

  // Oversized formula rejected
  const hugeFormula = '=' + '1+'.repeat(300) + '1';
  const tooLong = engine.validateSyntax(hugeFormula);
  assert.equal(tooLong.valid, false);
  assert.equal(tooLong.errorCode, 'FORMULA_TOO_LONG');

  // Oversized range rejected
  const hugeRange = engine.evaluate('=SUM(A1:Z1000)', SAMPLE_GRID);
  assert.equal(hugeRange.ok, false);
  assert.equal(hugeRange.errorCode, ExcelErrorCode.REF);
});

test('Layer 1 cache hits with zero re-computation and LRU eviction works', () => {
  const cache = new DiagnosisCache({ maxEntries: 2 });
  const q1 = QUESTION_BANK[0];

  const first = diagnoseLayer1({ question: q1, locale: 'zh-TW', formula: '=5700', cache });
  assert.equal(first.layer, 1);
  assert.equal(first.fromCache, false);
  assert.equal(first.certainty, 'fact');
  assert.ok(first.findings.some((f) => f.ruleId === 'HARDCODED_CONSTANT'));

  const second = diagnoseLayer1({ question: q1, locale: 'zh-TW', formula: '=5700', cache });
  assert.equal(second.fromCache, true);

  // Trigger LRU eviction
  diagnoseLayer1({ question: q1, locale: 'zh-TW', formula: '=SUM(D2:D9)', cache });
  diagnoseLayer1({ question: q1, locale: 'en-US', formula: '=SUM(D2:D9)', cache });
  assert.equal(cache.size, 2);
});

test('Layer 1 detects full-width characters and Layer 3 fallback returns clean reference guide', () => {
  const fwFindings = runLayer1StaticRules({
    formula: '=SUMIFS(D2:D9，B2:B9，"台北")',
    locale: 'zh-TW',
  });
  assert.ok(fwFindings.some((f) => f.ruleId === 'FULLWIDTH_CHARACTERS' && f.certainty === 'fact'));

  const fallback = buildLayer3Fallback({
    question: QUESTION_BANK[1],
    locale: 'en-US',
    reason: 'rate_limited',
  });
  assert.equal(fallback.layer, 3);
  assert.equal(fallback.certainty, 'reference_fallback');
  assert.equal(fallback.canEscalateToLayer2, false);
  assert.ok(fallback.fallback.formula.includes('INDEX'));
  assert.ok(fallback.fallback.versionCompatibility.includes('XLOOKUP'));
});

test('Layer 1 static error findings in zh-TW always include a plain-language next-step suggestion', () => {
  const sampleCases = [
    '',
    'SUM(D2:D9)',
    '=SUMIFS(D2:D9，B2:B9，"台北")',
    '=SUMIFS(D2:D9, B2:B9, "台北)',
    '=SUMIFS(D2:D9, B2:B9, "台北"',
    '=XLOOKUP(E2, B2:B7, A2:A7)',
    '=VLOOKUP(E2, A2:B7, 5, FALSE)',
    '=MATCH(E2, B2:B7)',
    '=SUMIFS(D2:D9, B2:B8, "台北")',
    '=COUNTIFS(B2:B9)',
    '=IFS(B2>=100, "A")',
    '=5700',
  ];

  for (const formula of sampleCases) {
    const findings = runLayer1StaticRules({
      formula,
      locale: 'zh-TW',
      requiredFunctions: ['SUMIFS'],
    });
    assert.ok(findings.length > 0, `Expected findings for "${formula}"`);
    for (const f of findings) {
      assert.ok(
        typeof f.suggestion === 'string' && f.suggestion.includes('下一步：'),
        `Finding ${f.ruleId} for "${formula}" must include a plain-language next-step suggestion`
      );
    }
  }
});
