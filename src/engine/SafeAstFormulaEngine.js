import { ExcelErrorCode, FormulaError, FormulaSyntaxError, isFormulaError } from './errors.js';
import {
  FormulaEngineAdapter,
  WHITELIST_SET,
  normalizeGrid,
} from './FormulaEngineAdapter.js';
import { parseFormula, walkAst } from './parser.js';
import {
  OMITTED_ARG,
  WHITELIST_FUNCTION_IMPLS,
  asScalar,
  compareExcelScalars,
  isRangeValue,
  toNumber,
  toText,
} from './functions.js';

/**
 * Safe, zero-dependency, MIT-licensed AST formula evaluator.
 * Strictly avoids eval / new Function and enforces the 16-function FxDrill whitelist.
 */
export class SafeAstFormulaEngine extends FormulaEngineAdapter {
  constructor() {
    super({
      name: 'FxDrill-SafeAST',
      version: '1.2.0',
      license: 'MIT',
    });
  }

  /**
   * @param {string} formula
   * @param {{ allowMissingEquals?: boolean }} [options]
   */
  validateSyntax(formula, options = {}) {
    try {
      const { ast } = parseFormula(formula, options);
      return {
        valid: true,
        errorCode: null,
        message: null,
        position: -1,
        ast,
      };
    } catch (err) {
      if (err instanceof FormulaSyntaxError) {
        return {
          valid: false,
          errorCode: err.errorCode,
          message: err.message,
          position: err.position,
          ast: null,
        };
      }
      return {
        valid: false,
        errorCode: 'SYNTAX_ERROR',
        message: err instanceof Error ? err.message : String(err),
        position: -1,
        ast: null,
      };
    }
  }

  /**
   * @param {string} formula
   * @returns {string[]}
   */
  extractFunctions(formula) {
    const validation = this.validateSyntax(formula, { allowMissingEquals: true });
    if (!validation.valid || !validation.ast) return [];
    const fns = new Set();
    walkAst(validation.ast, (node) => {
      if (node.type === 'FunctionCall') {
        fns.add(node.name);
      }
    });
    return Array.from(fns);
  }

  /**
   * @param {string} formula
   * @param {import('./FormulaEngineAdapter.d.ts').SheetGridInput} gridInput
   * @param {import('./FormulaEngineAdapter.d.ts').EvaluateOptions} [options]
   */
  evaluate(formula, gridInput, options = {}) {
    const validation = this.validateSyntax(formula, options);
    if (!validation.valid || !validation.ast) {
      const err = new FormulaError(ExcelErrorCode.ERROR, validation.message || 'Syntax error');
      return {
        ok: false,
        value: err,
        errorCode: validation.errorCode || ExcelErrorCode.ERROR,
        errorDetail: validation.message || 'Syntax error',
        usedFunctions: [],
        referencedCells: [],
        hasCellReference: false,
      };
    }

    const grid = normalizeGrid(gridInput);
    const usedFunctions = new Set();
    const referencedCells = new Set();

    walkAst(validation.ast, (node) => {
      if (node.type === 'FunctionCall') usedFunctions.add(node.name);
      if (node.type === 'CellRef') referencedCells.add(node.ref.normalized);
      if (node.type === 'RangeRef') {
        referencedCells.add(`${node.startRef.normalized}:${node.endRef.normalized}`);
      }
    });

    const evalNode = (node) => {
      switch (node.type) {
        case 'NumberLiteral':
        case 'StringLiteral':
        case 'BooleanLiteral':
          return node.value;

        case 'OmittedArg':
          return OMITTED_ARG;

        case 'CellRef':
          return grid.getCell(node.ref.col, node.ref.row);

        case 'RangeRef':
          try {
            return grid.getRangeMatrix(
              node.startRef.col,
              node.startRef.row,
              node.endRef.col,
              node.endRef.row
            );
          } catch (err) {
            return new FormulaError(
              ExcelErrorCode.REF,
              err instanceof Error ? err.message : 'Invalid range reference'
            );
          }

        case 'Identifier':
          return new FormulaError(ExcelErrorCode.NAME, `Unknown identifier "${node.raw}"`);

        case 'UnaryOp': {
          const val = toNumber(evalNode(node.operand));
          if (isFormulaError(val)) return val;
          return node.operator === '-' ? -val : val;
        }

        case 'PostfixPercent': {
          const val = toNumber(evalNode(node.operand));
          if (isFormulaError(val)) return val;
          return val / 100;
        }

        case 'BinaryOp': {
          const leftVal = asScalar(evalNode(node.left));
          if (isFormulaError(leftVal)) return leftVal;
          const rightVal = asScalar(evalNode(node.right));
          if (isFormulaError(rightVal)) return rightVal;

          switch (node.operator) {
            case '&': {
              const ls = toText(leftVal);
              if (isFormulaError(ls)) return ls;
              const rs = toText(rightVal);
              if (isFormulaError(rs)) return rs;
              return ls + rs;
            }
            case '=':
              return compareExcelScalars(leftVal, rightVal) === 0;
            case '<>':
              return compareExcelScalars(leftVal, rightVal) !== 0;
            case '<':
              return compareExcelScalars(leftVal, rightVal) < 0;
            case '<=':
              return compareExcelScalars(leftVal, rightVal) <= 0;
            case '>':
              return compareExcelScalars(leftVal, rightVal) > 0;
            case '>=':
              return compareExcelScalars(leftVal, rightVal) >= 0;
            case '+':
            case '-':
            case '*':
            case '/':
            case '^': {
              const ln = toNumber(leftVal);
              if (isFormulaError(ln)) return ln;
              const rn = toNumber(rightVal);
              if (isFormulaError(rn)) return rn;
              if (node.operator === '+') return ln + rn;
              if (node.operator === '-') return ln - rn;
              if (node.operator === '*') return ln * rn;
              if (node.operator === '/') {
                if (rn === 0) return new FormulaError(ExcelErrorCode.DIV_ZERO, 'Division by zero');
                return ln / rn;
              }
              if (node.operator === '^') {
                const res = Math.pow(ln, rn);
                if (!Number.isFinite(res)) return new FormulaError(ExcelErrorCode.NUM, 'Invalid power operation');
                return res;
              }
              return new FormulaError(ExcelErrorCode.ERROR, `Unsupported operator ${node.operator}`);
            }
            default:
              return new FormulaError(ExcelErrorCode.ERROR, `Unsupported operator ${node.operator}`);
          }
        }

        case 'FunctionCall': {
          const fnName = node.name;
          if (!WHITELIST_SET.has(fnName)) {
            return new FormulaError(
              ExcelErrorCode.NAME,
              `Function "${fnName}" is not in the FxDrill 16-function whitelist`
            );
          }
          const impl = WHITELIST_FUNCTION_IMPLS[fnName];
          if (impl.lazy) {
            return impl.fn(node.args, evalNode);
          }
          const evaluatedArgs = node.args.map((argNode) => evalNode(argNode));
          return impl.fn(evaluatedArgs);
        }

        default:
          return new FormulaError(ExcelErrorCode.ERROR, `Unsupported AST node: ${node.type}`);
      }
    };

    const rawResult = evalNode(validation.ast);
    const finalResult = isRangeValue(rawResult) ? asScalar(rawResult) : rawResult;

    if (isFormulaError(finalResult)) {
      return {
        ok: false,
        value: finalResult,
        errorCode: finalResult.code,
        errorDetail: finalResult.detail,
        usedFunctions: Array.from(usedFunctions),
        referencedCells: Array.from(referencedCells),
        hasCellReference: referencedCells.size > 0,
      };
    }

    return {
      ok: true,
      value: finalResult,
      errorCode: null,
      errorDetail: null,
      usedFunctions: Array.from(usedFunctions),
      referencedCells: Array.from(referencedCells),
      hasCellReference: referencedCells.size > 0,
    };
  }
}
