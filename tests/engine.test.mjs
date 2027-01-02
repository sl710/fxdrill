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

test('Engine metadata enforces MIT license, version 1.3.0, and exact 18 whitelisted functions', () => {
  const meta = engine.getEngineMeta();
  assert.equal(meta.license, 'MIT');
  assert.equal(meta.version, '1.3.0');
  assert.equal(meta.supportedFunctions.length, 18);
  assert.ok(meta.supportedFunctions.includes('IFERROR'));
  assert.ok(meta.supportedFunctions.includes('XLOOKUP'));
  assert.ok(meta.supportedFunctions.includes('ROUND'));
  assert.ok(meta.supportedFunctions.includes('SUMPRODUCT'));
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

test('15. IFERROR supports lazy evaluation and catches all Excel runtime error codes', () => {
  // Lazy evaluation: 2nd argument (1/0) must NOT be evaluated when 1st argument succeeds
  const lazyOk = engine.evaluate('=IFERROR(D2/2, 1/H1)', SAMPLE_GRID);
  assert.equal(lazyOk.ok, true);
  assert.equal(lazyOk.value, 500);

  // Preserves valid falsy scalar outputs (0, FALSE, empty string) without triggering fallback
  assert.equal(engine.evaluate('=IFERROR(H1, 999)', SAMPLE_GRID).value, 0);
  assert.equal(engine.evaluate('=IFERROR(D2<0, "Err")', SAMPLE_GRID).value, false);

  // Catches #DIV/0!, #N/A, #VALUE!, #REF!, #NUM!, #NAME?
  assert.equal(engine.evaluate('=IFERROR(D2/H1, "DivZero")', SAMPLE_GRID).value, 'DivZero');
  assert.equal(engine.evaluate('=IFERROR(VLOOKUP("Z-99", A2:D5, 2, FALSE), "Missing")', SAMPLE_GRID).value, 'Missing');
  assert.equal(engine.evaluate('=IFERROR(B2 + 1, 0)', SAMPLE_GRID).value, 0);
  assert.equal(engine.evaluate('=IFERROR(VLOOKUP("A-01", A2:B5, 5, FALSE), "BadRef")', SAMPLE_GRID).value, 'BadRef');
  assert.equal(engine.evaluate('=IFERROR(10^1000, -1)', SAMPLE_GRID).value, -1);
  assert.equal(engine.evaluate('=IFERROR(HLOOKUP("A-01", A2:D5, 2, FALSE), "BadName")', SAMPLE_GRID).value, 'BadName');

  // Wrong argument count -> #VALUE!
  const badArity = engine.evaluate('=IFERROR(D2)', SAMPLE_GRID);
  assert.equal(badArity.ok, false);
  assert.equal(badArity.errorCode, ExcelErrorCode.VALUE);
});

test('16. XLOOKUP supports exact match, custom if_not_found, vertical/horizontal reverse lookup, and match_mode', () => {
  // Exact vertical forward lookup (default match_mode = 0)
  const forward = engine.evaluate('=XLOOKUP("A-04", A2:A5, D2:D5)', SAMPLE_GRID);
  assert.equal(forward.ok, true);
  assert.equal(forward.value, 2500);

  // Exact vertical reverse (leftward) lookup
  const reverseVert = engine.evaluate('=XLOOKUP("Pending", C2:C5, A2:A5)', SAMPLE_GRID);
  assert.equal(reverseVert.ok, true);
  assert.equal(reverseVert.value, 'A-03');

  // Exact horizontal forward & reverse (upward) lookup
  const horizForward = engine.evaluate('=XLOOKUP("Amount", A1:F1, A2:F2)', SAMPLE_GRID);
  assert.equal(horizForward.ok, true);
  assert.equal(horizForward.value, 1000);

  const horizReverse = engine.evaluate('=XLOOKUP(1000, A2:F2, A1:F1)', SAMPLE_GRID);
  assert.equal(horizReverse.ok, true);
  assert.equal(horizReverse.value, 'Amount');

  // Not found: omitted [if_not_found] returns #N/A; custom [if_not_found] returns fallback value
  const missingNa = engine.evaluate('=XLOOKUP("Z-99", A2:A5, D2:D5)', SAMPLE_GRID);
  assert.equal(missingNa.ok, false);
  assert.equal(missingNa.errorCode, ExcelErrorCode.NA);

  const missingCustom = engine.evaluate('=XLOOKUP("Z-99", A2:A5, D2:D5, "查無資料")', SAMPLE_GRID);
  assert.equal(missingCustom.ok, true);
  assert.equal(missingCustom.value, '查無資料');

  const missingZero = engine.evaluate('=XLOOKUP("Z-99", A2:A5, D2:D5, 0)', SAMPLE_GRID);
  assert.equal(missingZero.ok, true);
  assert.equal(missingZero.value, 0);

  // match_mode: -1 (exact or next smaller), 1 (exact or next larger), 2 (wildcard), including omitted 4th arg
  assert.equal(engine.evaluate('=XLOOKUP(750, H1:H5, I1:I5, "None", -1)', SAMPLE_GRID).value, 'Tier3');
  assert.equal(engine.evaluate('=XLOOKUP(750, H1:H5, I1:I5, , -1)', SAMPLE_GRID).value, 'Tier3');
  assert.equal(engine.evaluate('=XLOOKUP(750, H1:H5, I1:I5, "None", 1)', SAMPLE_GRID).value, 'Tier4');
  assert.equal(engine.evaluate('=XLOOKUP("*Carol*", F2:F5, A2:A5, "None", 2)', SAMPLE_GRID).value, 'A-03');

  // Omitted 4th arg with match_mode when not found -> #N/A
  const omittedFallbackNa = engine.evaluate('=XLOOKUP(-50, H1:H5, I1:I5, , -1)', SAMPLE_GRID);
  assert.equal(omittedFallbackNa.ok, false);
  assert.equal(omittedFallbackNa.errorCode, ExcelErrorCode.NA);

  // Combined IFERROR + XLOOKUP
  const combined = engine.evaluate('=IFERROR(XLOOKUP("Z-99", A2:A5, D2:D5), "CaughtNA")', SAMPLE_GRID);
  assert.equal(combined.ok, true);
  assert.equal(combined.value, 'CaughtNA');

  // Dimension mismatch / 2D range / invalid match_mode -> #VALUE!
  assert.equal(engine.evaluate('=XLOOKUP("A-01", A2:A5, D2:D4)', SAMPLE_GRID).errorCode, ExcelErrorCode.VALUE);
  assert.equal(engine.evaluate('=XLOOKUP("A-01", A2:B5, D2:D5)', SAMPLE_GRID).errorCode, ExcelErrorCode.VALUE);
  assert.equal(engine.evaluate('=XLOOKUP("A-01", A2:A5, D2:D5, "None", 3)', SAMPLE_GRID).errorCode, ExcelErrorCode.VALUE);
});

test('17. ROUND supports positive/zero/negative num_digits and Excel half-away-from-zero semantics', () => {
  // Positive decimal places (including tricky IEEE 754 binary fractions)
  assert.equal(engine.evaluate('=ROUND(3.14159, 2)', SAMPLE_GRID).value, 3.14);
  assert.equal(engine.evaluate('=ROUND(1.005, 2)', SAMPLE_GRID).value, 1.01);
  assert.equal(engine.evaluate('=ROUND(2.675, 2)', SAMPLE_GRID).value, 2.68);
  assert.equal(engine.evaluate('=ROUND(2.3 * 1.15, 2)', SAMPLE_GRID).value, 2.65);

  // Zero decimal places & half-away-from-zero on negative numbers
  assert.equal(engine.evaluate('=ROUND(2.5, 0)', SAMPLE_GRID).value, 3);
  assert.equal(engine.evaluate('=ROUND(-2.5, 0)', SAMPLE_GRID).value, -3);
  assert.equal(engine.evaluate('=ROUND(-1.005, 2)', SAMPLE_GRID).value, -1.01);

  // Negative num_digits (tens, hundreds, thousands) & cell references
  assert.equal(engine.evaluate('=ROUND(1234.56, -2)', SAMPLE_GRID).value, 1200);
  assert.equal(engine.evaluate('=ROUND(1250, -2)', SAMPLE_GRID).value, 1300);
  assert.equal(engine.evaluate('=ROUND(-1250, -2)', SAMPLE_GRID).value, -1300);
  assert.equal(engine.evaluate('=ROUND(D4 / 3, 1)', SAMPLE_GRID).value, 250);
  assert.equal(engine.evaluate('=ROUND(0, 2)', SAMPLE_GRID).value, 0);
  assert.equal(engine.evaluate('=ROUND(12.345, 1.9)', SAMPLE_GRID).value, 12.3);

  // Wrong argument count or multi-cell range -> #VALUE!
  assert.equal(engine.evaluate('=ROUND(3.14)', SAMPLE_GRID).errorCode, ExcelErrorCode.VALUE);
  assert.equal(engine.evaluate('=ROUND(3.14, 1, 2)', SAMPLE_GRID).errorCode, ExcelErrorCode.VALUE);
  assert.equal(engine.evaluate('=ROUND(D2:D5, 0)', SAMPLE_GRID).errorCode, ExcelErrorCode.VALUE);
});

test('18. SUMPRODUCT supports single and multiple same-size 1D ranges, ignores non-numeric cells, and enforces dimensions', () => {
  const weightedGrid = {
    headers: ['Item', 'Price', 'Qty', 'Weight', 'Note'],
    rows: [
      ['Alpha', 100, 2, 0.5, 'ok'],
      ['Beta', 250, 4, 0.25, 10],
      ['Gamma', 80, 5, 0.1, null],
      ['Delta', 'N/A', 3, 0.15, true],
    ],
    startRow: 1,
    extraCells: {
      G1: 2,
      H1: 3,
      I1: 4,
      G2: 10,
      H2: 20,
      I2: 30,
    },
  };

  // Single 1D range -> sums numeric cells, ignores text
  const single = engine.evaluate('=SUMPRODUCT(B2:B5)', weightedGrid);
  assert.equal(single.ok, true);
  assert.equal(single.value, 430);

  // Two vertical 1D ranges (Price * Qty): 100*2 + 250*4 + 80*5 + 0*3 = 1600
  const twoRanges = engine.evaluate('=SUMPRODUCT(B2:B5, C2:C5)', weightedGrid);
  assert.equal(twoRanges.ok, true);
  assert.equal(twoRanges.value, 1600);

  // Three vertical 1D ranges: 100*2*0.5 + 250*4*0.25 + 80*5*0.1 + 0 = 100 + 250 + 40 = 390
  const threeRanges = engine.evaluate('=SUMPRODUCT(B2:B5, C2:C5, D2:D5)', weightedGrid);
  assert.equal(threeRanges.ok, true);
  assert.equal(threeRanges.value, 390);

  // Horizontal 1D ranges: 2*10 + 3*20 + 4*30 = 200
  const horiz = engine.evaluate('=SUMPRODUCT(G1:I1, G2:I2)', weightedGrid);
  assert.equal(horiz.ok, true);
  assert.equal(horiz.value, 200);

  // Non-numeric text/blank/boolean cells in range treated as 0 (only row 3 -> 250*10 = 2500)
  const mixedTypes = engine.evaluate('=SUMPRODUCT(B2:B5, E2:E5)', weightedGrid);
  assert.equal(mixedTypes.ok, true);
  assert.equal(mixedTypes.value, 2500);

  // Combined ROUND + SUMPRODUCT
  const combo = engine.evaluate('=ROUND(SUMPRODUCT(B2:B4, C2:C4) / SUM(C2:C4), 2)', weightedGrid);
  assert.equal(combo.ok, true);
  assert.equal(combo.value, 145.45);

  // Dimension mismatch / orientation mismatch / empty / omitted args -> #VALUE!
  assert.equal(engine.evaluate('=SUMPRODUCT(B2:B5, C2:C4)', weightedGrid).errorCode, ExcelErrorCode.VALUE);
  assert.equal(engine.evaluate('=SUMPRODUCT(B2:B4, G1:I1)', weightedGrid).errorCode, ExcelErrorCode.VALUE);
  assert.equal(engine.evaluate('=SUMPRODUCT()', weightedGrid).errorCode, ExcelErrorCode.VALUE);
  assert.equal(engine.evaluate('=SUMPRODUCT(B2:B5, , C2:C5)', weightedGrid).errorCode, ExcelErrorCode.VALUE);
  assert.equal(engine.evaluate('=SUMPRODUCT(B2:B5, )', weightedGrid).ok, false);
});

test('Operators, precedence, percentages, and security boundaries work properly', () => {
  assert.equal(engine.evaluate('=10 + 2 * 3^2', SAMPLE_GRID).value, 28);
  assert.equal(engine.evaluate('=200 * 15%', SAMPLE_GRID).value, 30);
  assert.equal(engine.evaluate('="Hello" & " " & "FxDrill"', SAMPLE_GRID).value, 'Hello FxDrill');

  // Non-whitelisted function must return #NAME?
  const hlookup = engine.evaluate('=HLOOKUP("A-01", A2:D5, 2, FALSE)', SAMPLE_GRID);
  assert.equal(hlookup.ok, false);
  assert.equal(hlookup.errorCode, ExcelErrorCode.NAME);

  // Oversized formula rejected
  const hugeFormula = '=' + '1+'.repeat(300) + '1';
  const tooLong = engine.validateSyntax(hugeFormula);
  assert.equal(tooLong.valid, false);
  assert.equal(tooLong.errorCode, 'FORMULA_TOO_LONG');

  // Oversized range rejected
  const hugeRange = engine.evaluate('=SUM(A1:Z1000)', SAMPLE_GRID);
  assert.equal(hugeRange.ok, false);
  assert.equal(hugeRange.errorCode, ExcelErrorCode.REF);

  // Realistic 4-level nested combo parses cleanly; excessive nesting (> 32 levels) still rejected
  const nested4 = engine.evaluate('=IFERROR(VLOOKUP(LEFT(TRIM("  A-04 / rush  "), 4), A2:D5, 4, FALSE), 0)', SAMPLE_GRID);
  assert.equal(nested4.ok, true);
  assert.equal(nested4.value, 2500);

  const tooDeep = engine.validateSyntax('=' + '('.repeat(34) + '1' + ')'.repeat(34));
  assert.equal(tooDeep.valid, false);
  assert.equal(tooDeep.errorCode, 'MAX_DEPTH_EXCEEDED');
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

test('Layer 1 static rules accept IFERROR & XLOOKUP without UNSUPPORTED_FUNCTION and give helpful guidance', () => {
  const okIferror = runLayer1StaticRules({
    formula: '=IFERROR(VLOOKUP(E2, A2:D7, 3, FALSE), "無資料")',
    locale: 'zh-TW',
  });
  assert.equal(okIferror.some((f) => f.ruleId === 'UNSUPPORTED_FUNCTION'), false);

  const okXlookup = runLayer1StaticRules({
    formula: '=XLOOKUP(E2, B2:B7, A2:A7, "查無資料")',
    locale: 'zh-TW',
  });
  assert.equal(okXlookup.some((f) => f.ruleId === 'UNSUPPORTED_FUNCTION'), false);
  const compatHint = okXlookup.find((f) => f.ruleId === 'XLOOKUP_LEGACY_COMPAT_HINT');
  assert.ok(compatHint, 'Expected legacy Excel compatibility hint for XLOOKUP');
  assert.equal(compatHint.certainty, 'hint');
  assert.ok(compatHint.suggestion.includes('下一步：'));
  assert.ok(compatHint.suggestion.includes('INDEX + MATCH'));

  const badIferror = runLayer1StaticRules({ formula: '=IFERROR(A2/B2)', locale: 'zh-TW' });
  assert.ok(badIferror.some((f) => f.ruleId === 'IFERROR_INVALID_ARGS' && f.suggestion.includes('下一步：')));

  const badXlookupRange = runLayer1StaticRules({ formula: '=XLOOKUP(E2, B2:B7, A2:A6)', locale: 'zh-TW' });
  assert.ok(badXlookupRange.some((f) => f.ruleId === 'XLOOKUP_RANGE_MISMATCH' && f.suggestion.includes('下一步：')));

  const badXlookupMode = runLayer1StaticRules({ formula: '=XLOOKUP(E2, B2:B7, A2:A7, "無", 9)', locale: 'zh-TW' });
  assert.ok(badXlookupMode.some((f) => f.ruleId === 'XLOOKUP_INVALID_MATCH_MODE' && f.suggestion.includes('下一步：')));
});

test('Layer 1 static rules accept ROUND & SUMPRODUCT and flag argument/dimension errors', () => {
  const okRound = runLayer1StaticRules({ formula: '=ROUND(D2/3, 2)', locale: 'zh-TW' });
  assert.equal(okRound.some((f) => f.ruleId === 'UNSUPPORTED_FUNCTION'), false);

  const okSumproduct = runLayer1StaticRules({ formula: '=SUMPRODUCT(B2:B6, C2:C6)', locale: 'zh-TW' });
  assert.equal(okSumproduct.some((f) => f.ruleId === 'UNSUPPORTED_FUNCTION'), false);

  const badRound = runLayer1StaticRules({ formula: '=ROUND(D2)', locale: 'zh-TW' });
  assert.ok(badRound.some((f) => f.ruleId === 'ROUND_INVALID_ARGS' && f.suggestion.includes('下一步：')));

  const badSpEmpty = runLayer1StaticRules({ formula: '=SUMPRODUCT()', locale: 'zh-TW' });
  assert.ok(badSpEmpty.some((f) => f.ruleId === 'SUMPRODUCT_INVALID_ARGS' && f.suggestion.includes('下一步：')));

  const badSpDims = runLayer1StaticRules({ formula: '=SUMPRODUCT(B2:B6, C2:C5)', locale: 'zh-TW' });
  assert.ok(badSpDims.some((f) => f.ruleId === 'SUMPRODUCT_RANGE_MISMATCH' && f.suggestion.includes('下一步：')));
});

test('Layer 1 static error findings in zh-TW always include a plain-language next-step suggestion', () => {
  const sampleCases = [
    '',
    'SUM(D2:D9)',
    '=SUMIFS(D2:D9，B2:B9，"台北")',
    '=SUMIFS(D2:D9, B2:B9, "台北)',
    '=SUMIFS(D2:D9, B2:B9, "台北"',
    '=HLOOKUP(E2, A2:D7, 2, FALSE)',
    '=IFERROR(D2/H1)',
    '=XLOOKUP(E2, B2:B7, A2:A7)',
    '=XLOOKUP(E2, B2:B7, A2:A6)',
    '=VLOOKUP(E2, A2:B7, 5, FALSE)',
    '=MATCH(E2, B2:B7)',
    '=SUMIFS(D2:D9, B2:B8, "台北")',
    '=COUNTIFS(B2:B9)',
    '=IFS(B2>=100, "A")',
    '=ROUND(D2)',
    '=SUMPRODUCT(B2:B6, C2:C5)',
    '=ROUNDUP(D2, 0)',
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
