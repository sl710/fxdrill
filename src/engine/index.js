export {
  FormulaEngineAdapter,
  WHITELISTED_FUNCTIONS,
  WHITELIST_SET,
  ENGINE_LIMITS,
  colLettersToIndex,
  indexToColLetters,
  parseA1Reference,
  normalizeGrid,
  compareCellValues,
} from './FormulaEngineAdapter.js';
export { SafeAstFormulaEngine } from './SafeAstFormulaEngine.js';
export { ExcelErrorCode, FormulaError, FormulaSyntaxError, isFormulaError } from './errors.js';
export { parseFormula, walkAst } from './parser.js';

import { SafeAstFormulaEngine } from './SafeAstFormulaEngine.js';

/**
 * Factory returning the default MIT-licensed FormulaEngineAdapter implementation.
 * @returns {import('./FormulaEngineAdapter.d.ts').FormulaEngineAdapter}
 */
export function createDefaultFormulaEngine() {
  return new SafeAstFormulaEngine();
}
