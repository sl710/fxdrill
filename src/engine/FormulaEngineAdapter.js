import { isFormulaError } from './errors.js';

/**
 * Locked 18 core Excel functions supported by FxDrill V1.3+.
 * Any function outside this whitelist returns #NAME? and triggers Layer 1 guidance.
 */
export const WHITELISTED_FUNCTIONS = Object.freeze([
  'SUM',
  'IF',
  'IFS',
  'IFERROR',
  'SUMIFS',
  'COUNTIFS',
  'VLOOKUP',
  'XLOOKUP',
  'INDEX',
  'MATCH',
  'LEFT',
  'RIGHT',
  'MID',
  'TRIM',
  'TEXT',
  'CONCAT',
  'ROUND',
  'SUMPRODUCT',
]);

export const WHITELIST_SET = new Set(WHITELISTED_FUNCTIONS);

export const ENGINE_LIMITS = Object.freeze({
  MAX_FORMULA_LENGTH: 500,
  MAX_AST_DEPTH: 32,
  MAX_RANGE_CELLS: 10_000,
  DEFAULT_NUMERIC_TOLERANCE: 1e-6,
});

/**
 * Convert Excel column letters (e.g. 'A', 'Z', 'AA') to 0-based column index.
 * @param {string} letters
 * @returns {number}
 */
export function colLettersToIndex(letters) {
  const upper = letters.toUpperCase();
  let index = 0;
  for (let i = 0; i < upper.length; i += 1) {
    const code = upper.charCodeAt(i);
    if (code < 65 || code > 90) {
      throw new Error(`Invalid column label: ${letters}`);
    }
    index = index * 26 + (code - 64);
  }
  return index - 1;
}

/**
 * Convert 0-based column index to Excel column letters.
 * @param {number} index
 * @returns {string}
 */
export function indexToColLetters(index) {
  let n = index + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

/**
 * Parse an A1-style cell reference (supports optional $ anchors).
 * @param {string} ref
 * @returns {{ col: number, row: number, colAbsolute: boolean, rowAbsolute: boolean, normalized: string } | null}
 */
export function parseA1Reference(ref) {
  const match = /^(\$?)([A-Za-z]{1,3})(\$?)([1-9]\d*)$/.exec(ref.trim());
  if (!match) return null;
  const colAbsolute = match[1] === '$';
  const colLetters = match[2].toUpperCase();
  const rowAbsolute = match[3] === '$';
  const rowNumber = Number.parseInt(match[4], 10);
  if (rowNumber < 1 || rowNumber > 1_048_576) return null;
  const col = colLettersToIndex(colLetters);
  if (col < 0 || col > 16_383) return null;
  return {
    col,
    row: rowNumber - 1,
    colAbsolute,
    rowAbsolute,
    normalized: `${colLetters}${rowNumber}`,
  };
}

/**
 * Normalize dataset / matrix grid input into a uniform accessor object.
 * @param {import('./FormulaEngineAdapter.d.ts').SheetGridInput} gridInput
 */
export function normalizeGrid(gridInput) {
  /** @type {Map<string, string | number | boolean | null>} */
  const cellMap = new Map();

  if (Array.isArray(gridInput)) {
    for (let r = 0; r < gridInput.length; r += 1) {
      const row = gridInput[r];
      if (!Array.isArray(row)) continue;
      for (let c = 0; c < row.length; c += 1) {
        cellMap.set(`${c}:${r}`, row[c] ?? null);
      }
    }
  } else if (gridInput && typeof gridInput === 'object') {
    if ('headers' in gridInput && 'rows' in gridInput) {
      const startRowIdx = Math.max(0, (gridInput.startRow ?? 1) - 1);
      if (Array.isArray(gridInput.headers)) {
        for (let c = 0; c < gridInput.headers.length; c += 1) {
          cellMap.set(`${c}:${startRowIdx}`, gridInput.headers[c] ?? null);
        }
      }
      if (Array.isArray(gridInput.rows)) {
        for (let r = 0; r < gridInput.rows.length; r += 1) {
          const row = gridInput.rows[r];
          if (!Array.isArray(row)) continue;
          for (let c = 0; c < row.length; c += 1) {
            cellMap.set(`${c}:${startRowIdx + 1 + r}`, row[c] ?? null);
          }
        }
      }
    } else if ('matrix' in gridInput && Array.isArray(gridInput.matrix)) {
      for (let r = 0; r < gridInput.matrix.length; r += 1) {
        const row = gridInput.matrix[r];
        if (!Array.isArray(row)) continue;
        for (let c = 0; c < row.length; c += 1) {
          cellMap.set(`${c}:${r}`, row[c] ?? null);
        }
      }
    }

    if ('extraCells' in gridInput && gridInput.extraCells && typeof gridInput.extraCells === 'object') {
      for (const [ref, val] of Object.entries(gridInput.extraCells)) {
        const parsed = parseA1Reference(ref);
        if (parsed) {
          cellMap.set(`${parsed.col}:${parsed.row}`, val ?? null);
        }
      }
    }
  }

  return {
    /**
     * @param {number} col
     * @param {number} row
     */
    getCell(col, row) {
      const key = `${col}:${row}`;
      return cellMap.has(key) ? cellMap.get(key) : null;
    },
    /**
     * @param {number} c1
     * @param {number} r1
     * @param {number} c2
     * @param {number} r2
     */
    getRangeMatrix(c1, r1, c2, r2) {
      const minCol = Math.min(c1, c2);
      const maxCol = Math.max(c1, c2);
      const minRow = Math.min(r1, r2);
      const maxRow = Math.max(r1, r2);
      const rowCount = maxRow - minRow + 1;
      const colCount = maxCol - minCol + 1;
      if (rowCount * colCount > ENGINE_LIMITS.MAX_RANGE_CELLS) {
        throw new Error(`Range exceeds maximum cell limit (${ENGINE_LIMITS.MAX_RANGE_CELLS})`);
      }
      const matrix = [];
      for (let r = minRow; r <= maxRow; r += 1) {
        const rowArr = [];
        for (let c = minCol; c <= maxCol; c += 1) {
          rowArr.push(this.getCell(c, r));
        }
        matrix.push(rowArr);
      }
      return {
        type: 'range',
        rows: rowCount,
        cols: colCount,
        matrix,
      };
    },
  };
}

/**
 * Compare evaluated cell value against expected test case output.
 * @param {unknown} actual
 * @param {unknown} expected
 * @param {number} [tolerance]
 * @returns {boolean}
 */
export function compareCellValues(actual, expected, tolerance = ENGINE_LIMITS.DEFAULT_NUMERIC_TOLERANCE) {
  if (isFormulaError(actual)) {
    return typeof expected === 'string' && actual.code === expected;
  }
  if (expected === null || expected === undefined) {
    return actual === null || actual === undefined || actual === '';
  }
  if (typeof expected === 'number') {
    if (typeof actual !== 'number' || !Number.isFinite(actual)) return false;
    return Math.abs(actual - expected) <= tolerance;
  }
  if (typeof expected === 'boolean') {
    return actual === expected;
  }
  if (typeof expected === 'string') {
    return typeof actual === 'string' && actual === expected;
  }
  return false;
}

/**
 * Abstract FormulaEngineAdapter base class.
 * Decouples FxDrill UI, diagnostics, and validators from the underlying evaluator implementation.
 */
export class FormulaEngineAdapter {
  /**
   * @param {{ name: string, version: string, license: 'MIT' }} meta
   */
  constructor(meta) {
    if (new.target === FormulaEngineAdapter) {
      throw new TypeError('FormulaEngineAdapter is abstract and must be subclassed');
    }
    if (meta.license !== 'MIT') {
      throw new Error(`Compliance violation: engine license must be MIT, received ${meta.license}`);
    }
    this.name = meta.name;
    this.version = meta.version;
    this.license = meta.license;
  }

  getEngineMeta() {
    return Object.freeze({
      name: this.name,
      version: this.version,
      license: this.license,
      supportedFunctions: WHITELISTED_FUNCTIONS,
    });
  }

  getSupportedFunctions() {
    return WHITELISTED_FUNCTIONS;
  }

  /** @param {string} _formula */
  validateSyntax(_formula) {
    throw new Error('validateSyntax() must be implemented by subclass');
  }

  /** @param {string} _formula */
  extractFunctions(_formula) {
    throw new Error('extractFunctions() must be implemented by subclass');
  }

  /**
   * @param {string} _formula
   * @param {import('./FormulaEngineAdapter.d.ts').SheetGridInput} _grid
   * @param {import('./FormulaEngineAdapter.d.ts').EvaluateOptions} [_options]
   */
  evaluate(_formula, _grid, _options) {
    throw new Error('evaluate() must be implemented by subclass');
  }

  /**
   * Evaluate a formula across all test cases of a question.
   * @param {string} formula
   * @param {readonly import('./FormulaEngineAdapter.d.ts').QuestionTestCase[]} testCases
   * @param {import('./FormulaEngineAdapter.d.ts').EvaluateOptions} [options]
   */
  evaluateAgainstTestCases(formula, testCases, options = {}) {
    const results = [];
    const fnSet = new Set();
    let hasCellReference = false;

    for (const tc of testCases) {
      const evalRes = this.evaluate(formula, tc.grid, options);
      for (const fn of evalRes.usedFunctions) fnSet.add(fn);
      if (evalRes.hasCellReference) hasCellReference = true;

      const passed =
        evalRes.ok &&
        compareCellValues(
          evalRes.value,
          tc.expected,
          tc.tolerance ?? ENGINE_LIMITS.DEFAULT_NUMERIC_TOLERANCE
        );

      results.push({
        id: tc.id,
        label: tc.label,
        passed,
        expected: tc.expected,
        actual: evalRes.value,
        errorCode: evalRes.errorCode,
        errorDetail: evalRes.errorDetail,
      });
    }

    const passedCount = results.filter((r) => r.passed).length;
    return {
      allPassed: results.length > 0 && passedCount === results.length,
      passedCount,
      totalCount: results.length,
      results,
      usedFunctions: Array.from(fnSet),
      hasCellReference,
    };
  }
}
