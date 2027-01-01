/**
 * Standard Excel error codes supported by FxDrill's FormulaEngineAdapter.
 */
export const ExcelErrorCode = Object.freeze({
  NA: '#N/A',
  VALUE: '#VALUE!',
  REF: '#REF!',
  DIV_ZERO: '#DIV/0!',
  NAME: '#NAME?',
  NUM: '#NUM!',
  ERROR: '#ERROR!',
});

export class FormulaError extends Error {
  /**
   * @param {string} code - Excel error code (e.g. '#N/A', '#VALUE!')
   * @param {string} [detail] - Human-readable cause for Layer 1 diagnostics
   */
  constructor(code, detail = '') {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'FormulaError';
    this.code = code;
    this.detail = detail;
    this.isFormulaError = true;
  }

  toString() {
    return this.code;
  }
}

export class FormulaSyntaxError extends Error {
  /**
   * @param {string} errorCode - Machine-readable syntax error code
   * @param {string} message - Human-readable message
   * @param {number} [position] - 0-based character offset in formula
   */
  constructor(errorCode, message, position = -1) {
    super(message);
    this.name = 'FormulaSyntaxError';
    this.errorCode = errorCode;
    this.position = position;
  }
}

/**
 * @param {unknown} value
 * @returns {value is FormulaError}
 */
export function isFormulaError(value) {
  return Boolean(value && typeof value === 'object' && value.isFormulaError === true);
}
