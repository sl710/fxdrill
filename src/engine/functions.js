import { ExcelErrorCode, FormulaError, isFormulaError } from './errors.js';

/** Sentinel representing an intentionally omitted optional argument (e.g. XLOOKUP(v, r1, r2, , -1)). */
export const OMITTED_ARG = Symbol.for('fxdrill.omittedArg');

/**
 * Check if a runtime argument was omitted between commas.
 * @param {any} val
 */
export function isOmittedArg(val) {
  return val === OMITTED_ARG;
}

/**
 * Check if a runtime value is an evaluated 2D range object.
 * @param {any} val
 */
export function isRangeValue(val) {
  return Boolean(val && typeof val === 'object' && val.type === 'range' && Array.isArray(val.matrix));
}

/**
 * Ensure a value is scalar (extracts single cell if 1x1 range, otherwise #VALUE!).
 * @param {any} val
 */
export function asScalar(val) {
  if (isOmittedArg(val)) return null;
  if (isFormulaError(val)) return val;
  if (isRangeValue(val)) {
    if (val.rows === 1 && val.cols === 1) {
      return val.matrix[0][0];
    }
    return new FormulaError(ExcelErrorCode.VALUE, 'Expected a single value, received a multi-cell range');
  }
  return val;
}

/**
 * Coerce a scalar value to number per Excel arithmetic semantics.
 * @param {any} raw
 * @returns {number | FormulaError}
 */
export function toNumber(raw) {
  const val = asScalar(raw);
  if (isFormulaError(val)) return val;
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return new FormulaError(ExcelErrorCode.NUM, 'Numeric overflow');
    return val;
  }
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed === '') return 0;
    const n = Number(trimmed);
    if (Number.isFinite(n)) return n;
    return new FormulaError(ExcelErrorCode.VALUE, `Cannot convert text "${val}" to number`);
  }
  return new FormulaError(ExcelErrorCode.VALUE, 'Cannot convert value to number');
}

/**
 * Coerce a scalar value to string per Excel text semantics.
 * @param {any} raw
 * @returns {string | FormulaError}
 */
export function toText(raw) {
  const val = asScalar(raw);
  if (isFormulaError(val)) return val;
  if (val === null || val === undefined) return '';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return String(val);
  return String(val);
}

/**
 * Coerce a scalar value to boolean per Excel logical semantics.
 * @param {any} raw
 * @returns {boolean | FormulaError}
 */
export function toBoolean(raw) {
  const val = asScalar(raw);
  if (isFormulaError(val)) return val;
  if (typeof val === 'boolean') return val;
  if (val === null || val === undefined) return false;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const u = val.trim().toUpperCase();
    if (u === 'TRUE') return true;
    if (u === 'FALSE') return false;
    return new FormulaError(ExcelErrorCode.VALUE, `Cannot interpret text "${val}" as TRUE/FALSE`);
  }
  return new FormulaError(ExcelErrorCode.VALUE, 'Invalid logical condition');
}

/**
 * Excel-style value ordering comparison.
 * Returns -1, 0, or 1. Strings are compared case-insensitively.
 * Type precedence in Excel: number < string < boolean.
 * @param {any} a
 * @param {any} b
 */
export function compareExcelScalars(a, b) {
  const left = a === null || a === undefined ? '' : a;
  const right = b === null || b === undefined ? '' : b;

  // Treat empty vs 0 or "" as equal when matching Excel loose equality
  if (left === '' && right === 0) return 0;
  if (left === 0 && right === '') return 0;
  if (left === '' && right === false) return 0;
  if (left === false && right === '') return 0;

  const typeRank = (v) => {
    if (typeof v === 'number') return 0;
    if (typeof v === 'string') return 1;
    if (typeof v === 'boolean') return 2;
    return 1;
  };

  const ra = typeRank(left);
  const rb = typeRank(right);
  if (ra !== rb) return ra < rb ? -1 : 1;

  if (typeof left === 'number') {
    if (Math.abs(left - right) <= 1e-12) return 0;
    return left < right ? -1 : 1;
  }
  if (typeof left === 'boolean') {
    return left === right ? 0 : left ? 1 : -1;
  }
  const sa = String(left).toLowerCase();
  const sb = String(right).toLowerCase();
  if (sa === sb) return 0;
  return sa < sb ? -1 : 1;
}

/**
 * Linear-time Excel wildcard matcher (* = any sequence, ? = any single char, ~ = escape).
 * Immune to ReDoS. Case-insensitive.
 * @param {string} text
 * @param {string} pattern
 * @returns {boolean}
 */
export function matchExcelWildcard(text, pattern) {
  const s = text.toLowerCase();
  const p = pattern.toLowerCase();

  // Parse pattern tokens accounting for ~ escapes
  /** @type {Array<{ type: 'star' | 'qmark' | 'char', char?: string }>} */
  const tokens = [];
  for (let i = 0; i < p.length; i += 1) {
    if (p[i] === '~' && i + 1 < p.length) {
      tokens.push({ type: 'char', char: p[i + 1] });
      i += 1;
    } else if (p[i] === '*') {
      if (tokens.length === 0 || tokens[tokens.length - 1].type !== 'star') {
        tokens.push({ type: 'star' });
      }
    } else if (p[i] === '?') {
      tokens.push({ type: 'qmark' });
    } else {
      tokens.push({ type: 'char', char: p[i] });
    }
  }

  let si = 0;
  let pi = 0;
  let starPi = -1;
  let starSi = -1;

  while (si < s.length) {
    if (pi < tokens.length && (tokens[pi].type === 'qmark' || (tokens[pi].type === 'char' && tokens[pi].char === s[si]))) {
      si += 1;
      pi += 1;
    } else if (pi < tokens.length && tokens[pi].type === 'star') {
      starPi = pi;
      starSi = si;
      pi += 1;
    } else if (starPi !== -1) {
      pi = starPi + 1;
      starSi += 1;
      si = starSi;
    } else {
      return false;
    }
  }

  while (pi < tokens.length && tokens[pi].type === 'star') {
    pi += 1;
  }

  return pi === tokens.length;
}

/**
 * Parse an ISO-like date string ('YYYY-MM-DD' or 'YYYY/MM/DD') or Excel serial number to UTC Date.
 * @param {any} value
 * @returns {Date | null}
 */
function parseDateValue(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    // Excel serial date (1900 epoch with leap-year bug offset -> Dec 30, 1899)
    const utcMs = Date.UTC(1899, 11, 30) + Math.floor(value) * 86_400_000;
    return new Date(utcMs);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(trimmed);
    if (iso) {
      const y = Number(iso[1]);
      const m = Number(iso[2]);
      const d = Number(iso[3]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return new Date(Date.UTC(y, m - 1, d));
      }
    }
  }
  return null;
}

/**
 * Build a criteria predicate for SUMIFS / COUNTIFS.
 * @param {any} rawCriteria
 * @returns {(cellVal: any) => boolean}
 */
function buildCriteriaPredicate(rawCriteria) {
  const criteria = asScalar(rawCriteria);
  if (isFormulaError(criteria)) {
    return (cell) => isFormulaError(cell) && cell.code === criteria.code;
  }
  if (criteria === null || criteria === undefined || criteria === '') {
    return (cell) => cell === null || cell === undefined || cell === '';
  }
  if (typeof criteria === 'number') {
    return (cell) => {
      if (typeof cell === 'number') return Math.abs(cell - criteria) <= 1e-12;
      if (typeof cell === 'string' && cell.trim() !== '') {
        const n = Number(cell);
        return Number.isFinite(n) && Math.abs(n - criteria) <= 1e-12;
      }
      return false;
    };
  }
  if (typeof criteria === 'boolean') {
    return (cell) => cell === criteria;
  }

  const str = String(criteria);
  const opMatch = /^(<>|>=|<=|>|<|=)(.*)$/.exec(str);
  if (opMatch) {
    const op = opMatch[1];
    const rhsRaw = opMatch[2];
    const rhsTrimmed = rhsRaw.trim();
    const rhsNum = rhsTrimmed !== '' && Number.isFinite(Number(rhsTrimmed)) ? Number(rhsTrimmed) : null;
    const rhsDate = rhsNum === null ? parseDateValue(rhsTrimmed) : null;

    return (cell) => {
      if (isFormulaError(cell)) return false;

      if (op === '=' || op === '<>') {
        let isEq = false;
        if (rhsRaw === '') {
          isEq = cell === null || cell === undefined || cell === '';
        } else if (rhsNum !== null && typeof cell === 'number') {
          isEq = Math.abs(cell - rhsNum) <= 1e-12;
        } else if (rhsDate && typeof cell === 'string') {
          const cellDate = parseDateValue(cell);
          isEq = cellDate ? cellDate.getTime() === rhsDate.getTime() : cell.toLowerCase() === rhsRaw.toLowerCase();
        } else if (typeof cell === 'string' || typeof cell === 'number' || typeof cell === 'boolean') {
          isEq = matchExcelWildcard(String(cell), rhsRaw);
        }
        return op === '=' ? isEq : !isEq;
      }

      // Relational comparisons (> >= < <=)
      if (cell === null || cell === undefined || cell === '') return false;
      if (rhsNum !== null && typeof cell === 'number') {
        if (op === '>') return cell > rhsNum;
        if (op === '>=') return cell >= rhsNum;
        if (op === '<') return cell < rhsNum;
        if (op === '<=') return cell <= rhsNum;
      }
      if (rhsDate) {
        const cellDate = parseDateValue(cell);
        if (cellDate) {
          const a = cellDate.getTime();
          const b = rhsDate.getTime();
          if (op === '>') return a > b;
          if (op === '>=') return a >= b;
          if (op === '<') return a < b;
          if (op === '<=') return a <= b;
        }
      }
      if (typeof cell === 'string') {
        const cmp = cell.toLowerCase().localeCompare(rhsRaw.toLowerCase());
        if (op === '>') return cmp > 0;
        if (op === '>=') return cmp >= 0;
        if (op === '<') return cmp < 0;
        if (op === '<=') return cmp <= 0;
      }
      return false;
    };
  }

  // Plain string criteria (numeric string matches equivalent number too; supports wildcards)
  const numericEquiv = str.trim() !== '' && Number.isFinite(Number(str.trim())) ? Number(str.trim()) : null;
  return (cell) => {
    if (isFormulaError(cell) || cell === null || cell === undefined) return false;
    if (numericEquiv !== null && typeof cell === 'number') {
      return Math.abs(cell - numericEquiv) <= 1e-12;
    }
    if (typeof cell === 'string') {
      return matchExcelWildcard(cell, str);
    }
    if (typeof cell === 'boolean') {
      return String(cell).toUpperCase() === str.trim().toUpperCase();
    }
    return false;
  };
}

/**
 * Format a number or date with common Excel TEXT() format patterns.
 * @param {any} rawValue
 * @param {string} formatCode
 */
function formatExcelText(rawValue, formatCode) {
  const fmt = formatCode.trim();
  const lowerFmt = fmt.toLowerCase();

  // Date formatting
  if (/[ymd]/.test(lowerFmt) && !/[0#%]/.test(lowerFmt)) {
    const dt = parseDateValue(rawValue);
    if (!dt) {
      return typeof rawValue === 'string' ? rawValue : new FormulaError(ExcelErrorCode.VALUE, 'Invalid date for TEXT()');
    }
    const yyyy = String(dt.getUTCFullYear());
    const yy = yyyy.slice(-2);
    const m = dt.getUTCMonth() + 1;
    const mm = String(m).padStart(2, '0');
    const d = dt.getUTCDate();
    const dd = String(d).padStart(2, '0');
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const fullMonths = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];

    return fmt
      .replace(/yyyy/gi, yyyy)
      .replace(/yy/gi, yy)
      .replace(/mmmm/gi, fullMonths[m - 1])
      .replace(/mmm/gi, shortMonths[m - 1])
      .replace(/mm/gi, mm)
      .replace(/dd/gi, dd)
      .replace(/\bm\b/gi, String(m))
      .replace(/\bd\b/gi, String(d));
  }

  // Numeric formatting
  const num = toNumber(rawValue);
  if (isFormulaError(num)) {
    // In Excel, TEXT("abc", "#,##0") passes text through unchanged
    if (typeof rawValue === 'string') return rawValue;
    return num;
  }

  // Percentage format e.g. 0%, 0.0%, 0.00%, #,##0.0%
  if (fmt.endsWith('%')) {
    const core = fmt.slice(0, -1);
    const dotIdx = core.indexOf('.');
    const decimals = dotIdx >= 0 ? core.slice(dotIdx + 1).replace(/[^0#]/g, '').length : 0;
    const scaled = num * 100;
    const useComma = core.includes(',');
    const absFormatted = Math.abs(scaled).toFixed(decimals);
    const [intPart, decPart] = absFormatted.split('.');
    const grouped = useComma ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : intPart;
    const sign = scaled < 0 ? '-' : '';
    return `${sign}${grouped}${decPart !== undefined ? `.${decPart}` : ''}%`;
  }

  // General numeric / currency / zero-padded format
  const match = /^([^0#.,]*?)([0#,]+(?:\.[0#]+)?)([^0#.,]*)$/.exec(fmt);
  if (match) {
    const prefix = match[1].replace(/"/g, '');
    const pattern = match[2];
    const suffix = match[3].replace(/"/g, '');
    const useComma = pattern.includes(',');
    const [intPattern, decPattern = ''] = pattern.split('.');
    const decimals = decPattern.length;
    const minIntDigits = (intPattern.match(/0/g) || []).length;

    const sign = num < 0 ? '-' : '';
    const absFixed = Math.abs(num).toFixed(decimals);
    const [rawInt, rawDec] = absFixed.split('.');
    const paddedInt = minIntDigits > 0 ? rawInt.padStart(minIntDigits, '0') : rawInt;
    const groupedInt = useComma ? paddedInt.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : paddedInt;
    const finalDec = rawDec !== undefined ? `.${rawDec}` : '';

    return `${sign}${prefix}${groupedInt}${finalDec}${suffix}`;
  }

  return String(num);
}

/**
 * Check if a lookup target matches a cell value (exact mode, case-insensitive, wildcard-aware for strings).
 * @param {any} lookupVal
 * @param {any} candidate
 */
function exactMatchEqual(lookupVal, candidate) {
  if (isFormulaError(candidate)) return false;
  if (typeof lookupVal === 'string' && typeof candidate === 'string') {
    return matchExcelWildcard(candidate, lookupVal);
  }
  if (typeof lookupVal === 'number' && typeof candidate === 'number') {
    return Math.abs(lookupVal - candidate) <= 1e-12;
  }
  if (typeof lookupVal === 'boolean' && typeof candidate === 'boolean') {
    return lookupVal === candidate;
  }
  return false;
}

/**
 * Strict literal exact equality for XLOOKUP match_mode = 0 (case-insensitive for strings, no wildcards).
 * @param {any} lookupVal
 * @param {any} candidate
 */
function xlookupExactEqual(lookupVal, candidate) {
  if (isFormulaError(candidate)) return false;
  if (typeof lookupVal === 'string' && typeof candidate === 'string') {
    return lookupVal.toLowerCase() === candidate.toLowerCase();
  }
  if (typeof lookupVal === 'number' && typeof candidate === 'number') {
    return Math.abs(lookupVal - candidate) <= 1e-12;
  }
  if (typeof lookupVal === 'boolean' && typeof candidate === 'boolean') {
    return lookupVal === candidate;
  }
  if ((lookupVal === null || lookupVal === '') && (candidate === null || candidate === '')) {
    return true;
  }
  return false;
}

/**
 * Excel-accurate half-away-from-zero decimal rounding with 15-significant-digit normalization.
 * Supports positive, zero, and negative `num_digits`.
 * @param {number} num
 * @param {number} digits
 * @returns {number | FormulaError}
 */
function excelRound(num, digits) {
  if (num === 0) return 0;
  const sign = num < 0 ? -1 : 1;
  const abs = Number(Math.abs(num).toPrecision(15));
  const [mantissa, expStr] = abs.toExponential().split('e');
  const exp = Number(expStr);
  const shiftedExp = exp + digits;

  if (shiftedExp < -1) return 0;
  if (shiftedExp > 15) return num;

  const shifted = Number(`${mantissa}e${shiftedExp}`);
  const roundedInt = Math.floor(shifted + 0.5);
  if (roundedInt === 0) return 0;

  const [rMant, rExpStr] = roundedInt.toExponential().split('e');
  const res = sign * Number(`${rMant}e${Number(rExpStr) - digits}`);
  if (!Number.isFinite(res)) {
    return new FormulaError(ExcelErrorCode.NUM, 'ROUND numeric overflow');
  }
  return res === 0 ? 0 : res;
}

/**
 * Implementations of the 18 locked FxDrill whitelist functions.
 * Functions marked `lazy: true` receive `(argNodes, evalNode)` instead of pre-evaluated values.
 */
export const WHITELIST_FUNCTION_IMPLS = Object.freeze({
  SUM: {
    lazy: false,
    fn(args) {
      if (args.length < 1) {
        return new FormulaError(ExcelErrorCode.VALUE, 'SUM requires at least 1 argument');
      }
      let total = 0;
      for (const arg of args) {
        if (isFormulaError(arg)) return arg;
        if (isRangeValue(arg)) {
          for (const row of arg.matrix) {
            for (const cell of row) {
              if (isFormulaError(cell)) return cell;
              if (typeof cell === 'number' && Number.isFinite(cell)) {
                total += cell;
              }
            }
          }
        } else {
          const n = toNumber(arg);
          if (isFormulaError(n)) return n;
          total += n;
        }
      }
      return total;
    },
  },

  IF: {
    lazy: true,
    fn(argNodes, evalNode) {
      if (argNodes.length < 2 || argNodes.length > 3) {
        return new FormulaError(ExcelErrorCode.VALUE, 'IF requires 2 or 3 arguments');
      }
      const condRaw = evalNode(argNodes[0]);
      const cond = toBoolean(condRaw);
      if (isFormulaError(cond)) return cond;
      if (cond) {
        return evalNode(argNodes[1]);
      }
      return argNodes.length === 3 ? evalNode(argNodes[2]) : false;
    },
  },

  IFS: {
    lazy: true,
    fn(argNodes, evalNode) {
      if (argNodes.length < 2 || argNodes.length % 2 !== 0) {
        return new FormulaError(ExcelErrorCode.VALUE, 'IFS requires pairs of (condition, value) arguments');
      }
      for (let i = 0; i < argNodes.length; i += 2) {
        const cond = toBoolean(evalNode(argNodes[i]));
        if (isFormulaError(cond)) return cond;
        if (cond) {
          return evalNode(argNodes[i + 1]);
        }
      }
      return new FormulaError(ExcelErrorCode.NA, 'No IFS condition evaluated to TRUE');
    },
  },

  IFERROR: {
    lazy: true,
    fn(argNodes, evalNode) {
      if (argNodes.length !== 2) {
        return new FormulaError(ExcelErrorCode.VALUE, 'IFERROR requires exactly 2 arguments (value, value_if_error)');
      }
      const primaryRaw = evalNode(argNodes[0]);
      const primary = isRangeValue(primaryRaw) ? asScalar(primaryRaw) : primaryRaw;
      if (isFormulaError(primary)) {
        const fallbackRaw = evalNode(argNodes[1]);
        const fallback = isRangeValue(fallbackRaw) ? asScalar(fallbackRaw) : fallbackRaw;
        return isOmittedArg(fallback) ? 0 : fallback;
      }
      return isOmittedArg(primary) ? 0 : primary;
    },
  },

  SUMIFS: {
    lazy: false,
    fn(args) {
      if (args.length < 3 || args.length % 2 === 0) {
        return new FormulaError(
          ExcelErrorCode.VALUE,
          'SUMIFS requires (sum_range, criteria_range1, criteria1, ...)'
        );
      }
      const sumRange = args[0];
      if (!isRangeValue(sumRange)) {
        return new FormulaError(ExcelErrorCode.VALUE, 'SUMIFS first argument must be a range reference');
      }
      const pairs = [];
      for (let i = 1; i < args.length; i += 2) {
        const cRange = args[i];
        const criteria = args[i + 1];
        if (!isRangeValue(cRange)) {
          return new FormulaError(ExcelErrorCode.VALUE, `SUMIFS criteria_range at argument ${i + 1} must be a range`);
        }
        if (cRange.rows !== sumRange.rows || cRange.cols !== sumRange.cols) {
          return new FormulaError(ExcelErrorCode.VALUE, 'SUMIFS ranges must have identical dimensions');
        }
        pairs.push({ range: cRange, predicate: buildCriteriaPredicate(criteria) });
      }

      let total = 0;
      for (let r = 0; r < sumRange.rows; r += 1) {
        for (let c = 0; c < sumRange.cols; c += 1) {
          let allMatch = true;
          for (const pair of pairs) {
            if (!pair.predicate(pair.range.matrix[r][c])) {
              allMatch = false;
              break;
            }
          }
          if (allMatch) {
            const val = sumRange.matrix[r][c];
            if (isFormulaError(val)) return val;
            if (typeof val === 'number' && Number.isFinite(val)) {
              total += val;
            }
          }
        }
      }
      return total;
    },
  },

  COUNTIFS: {
    lazy: false,
    fn(args) {
      if (args.length < 2 || args.length % 2 !== 0) {
        return new FormulaError(
          ExcelErrorCode.VALUE,
          'COUNTIFS requires pairs of (criteria_range, criteria)'
        );
      }
      const firstRange = args[0];
      if (!isRangeValue(firstRange)) {
        return new FormulaError(ExcelErrorCode.VALUE, 'COUNTIFS criteria_range must be a range reference');
      }
      const pairs = [];
      for (let i = 0; i < args.length; i += 2) {
        const cRange = args[i];
        const criteria = args[i + 1];
        if (!isRangeValue(cRange)) {
          return new FormulaError(ExcelErrorCode.VALUE, `COUNTIFS criteria_range at argument ${i + 1} must be a range`);
        }
        if (cRange.rows !== firstRange.rows || cRange.cols !== firstRange.cols) {
          return new FormulaError(ExcelErrorCode.VALUE, 'COUNTIFS ranges must have identical dimensions');
        }
        pairs.push({ range: cRange, predicate: buildCriteriaPredicate(criteria) });
      }

      let count = 0;
      for (let r = 0; r < firstRange.rows; r += 1) {
        for (let c = 0; c < firstRange.cols; c += 1) {
          let allMatch = true;
          for (const pair of pairs) {
            if (!pair.predicate(pair.range.matrix[r][c])) {
              allMatch = false;
              break;
            }
          }
          if (allMatch) count += 1;
        }
      }
      return count;
    },
  },

  VLOOKUP: {
    lazy: false,
    fn(args) {
      if (args.length < 3 || args.length > 4) {
        return new FormulaError(ExcelErrorCode.VALUE, 'VLOOKUP requires 3 or 4 arguments');
      }
      const lookupVal = asScalar(args[0]);
      if (isFormulaError(lookupVal)) return lookupVal;

      const table = args[1];
      if (!isRangeValue(table)) {
        return new FormulaError(ExcelErrorCode.VALUE, 'VLOOKUP table_array must be a range');
      }

      const colIdxNum = toNumber(args[2]);
      if (isFormulaError(colIdxNum)) return colIdxNum;
      const colIdx = Math.floor(colIdxNum);
      if (colIdx < 1) {
        return new FormulaError(ExcelErrorCode.VALUE, 'VLOOKUP col_index_num must be >= 1');
      }
      if (colIdx > table.cols) {
        return new FormulaError(ExcelErrorCode.REF, `VLOOKUP col_index_num (${colIdx}) exceeds table width (${table.cols})`);
      }

      const approx = args.length === 4 ? toBoolean(args[3]) : true;
      if (isFormulaError(approx)) return approx;

      if (!approx) {
        for (let r = 0; r < table.rows; r += 1) {
          const candidate = table.matrix[r][0];
          if (exactMatchEqual(lookupVal, candidate)) {
            const out = table.matrix[r][colIdx - 1];
            return out === null || out === undefined ? 0 : out;
          }
        }
        return new FormulaError(ExcelErrorCode.NA, `VLOOKUP did not find "${lookupVal}"`);
      }

      // Approximate match (assumes first column sorted ascending)
      let matchedRow = -1;
      for (let r = 0; r < table.rows; r += 1) {
        const candidate = table.matrix[r][0];
        if (typeof candidate !== typeof lookupVal) continue;
        const cmp = compareExcelScalars(candidate, lookupVal);
        if (cmp <= 0) {
          matchedRow = r;
        } else {
          break;
        }
      }
      if (matchedRow === -1) {
        return new FormulaError(ExcelErrorCode.NA, `VLOOKUP approximate match failed for "${lookupVal}"`);
      }
      const out = table.matrix[matchedRow][colIdx - 1];
      return out === null || out === undefined ? 0 : out;
    },
  },

  XLOOKUP: {
    lazy: false,
    fn(args) {
      if (args.length < 3 || args.length > 5) {
        return new FormulaError(
          ExcelErrorCode.VALUE,
          'XLOOKUP requires 3 to 5 arguments (lookup_value, lookup_array, return_array, [if_not_found], [match_mode])'
        );
      }

      const lookupVal = asScalar(args[0]);
      if (isFormulaError(lookupVal)) return lookupVal;

      const lookupArray = args[1];
      if (isFormulaError(lookupArray)) return lookupArray;
      if (!isRangeValue(lookupArray)) {
        return new FormulaError(ExcelErrorCode.VALUE, 'XLOOKUP lookup_array must be a 1D range');
      }
      if (lookupArray.rows > 1 && lookupArray.cols > 1) {
        return new FormulaError(ExcelErrorCode.VALUE, 'XLOOKUP lookup_array must be a single row or single column');
      }

      const returnArray = args[2];
      if (isFormulaError(returnArray)) return returnArray;
      if (!isRangeValue(returnArray)) {
        return new FormulaError(ExcelErrorCode.VALUE, 'XLOOKUP return_array must be a 1D range');
      }
      if (returnArray.rows > 1 && returnArray.cols > 1) {
        return new FormulaError(ExcelErrorCode.VALUE, 'XLOOKUP return_array must be a single row or single column');
      }

      // Enforce matching 1D orientation & length (supports both vertical and horizontal reverse lookups)
      let lookupItems;
      let returnItems;
      if (lookupArray.rows > 1) {
        if (returnArray.cols !== 1 || returnArray.rows !== lookupArray.rows) {
          return new FormulaError(
            ExcelErrorCode.VALUE,
            'XLOOKUP lookup_array and return_array must have the same vertical length'
          );
        }
        lookupItems = lookupArray.matrix.map((r) => r[0]);
        returnItems = returnArray.matrix.map((r) => r[0]);
      } else if (lookupArray.cols > 1) {
        if (returnArray.rows !== 1 || returnArray.cols !== lookupArray.cols) {
          return new FormulaError(
            ExcelErrorCode.VALUE,
            'XLOOKUP lookup_array and return_array must have the same horizontal length'
          );
        }
        lookupItems = lookupArray.matrix[0];
        returnItems = returnArray.matrix[0];
      } else {
        if (returnArray.rows !== 1 || returnArray.cols !== 1) {
          return new FormulaError(
            ExcelErrorCode.VALUE,
            'XLOOKUP lookup_array and return_array dimensions must match'
          );
        }
        lookupItems = [lookupArray.matrix[0][0]];
        returnItems = [returnArray.matrix[0][0]];
      }

      // Optional 5th argument: match_mode (0 = exact default, -1 = exact/next smaller, 1 = exact/next larger, 2 = wildcard)
      let matchMode = 0;
      if (args.length === 5 && !isOmittedArg(args[4])) {
        const modeRaw = toNumber(args[4]);
        if (isFormulaError(modeRaw)) return modeRaw;
        matchMode = Math.trunc(modeRaw);
        if (matchMode !== 0 && matchMode !== -1 && matchMode !== 1 && matchMode !== 2) {
          return new FormulaError(
            ExcelErrorCode.VALUE,
            `XLOOKUP invalid match_mode (${matchMode}); expected 0, -1, 1, or 2`
          );
        }
      }

      let matchedIdx = -1;

      if (matchMode === 0) {
        for (let i = 0; i < lookupItems.length; i += 1) {
          if (xlookupExactEqual(lookupVal, lookupItems[i])) {
            matchedIdx = i;
            break;
          }
        }
      } else if (matchMode === 2) {
        for (let i = 0; i < lookupItems.length; i += 1) {
          if (exactMatchEqual(lookupVal, lookupItems[i])) {
            matchedIdx = i;
            break;
          }
        }
      } else if (matchMode === -1) {
        let bestSmallerIdx = -1;
        for (let i = 0; i < lookupItems.length; i += 1) {
          const item = lookupItems[i];
          if (xlookupExactEqual(lookupVal, item)) {
            matchedIdx = i;
            break;
          }
          if (isFormulaError(item) || typeof item !== typeof lookupVal) continue;
          if (compareExcelScalars(item, lookupVal) < 0) {
            if (bestSmallerIdx === -1 || compareExcelScalars(item, lookupItems[bestSmallerIdx]) > 0) {
              bestSmallerIdx = i;
            }
          }
        }
        if (matchedIdx === -1) matchedIdx = bestSmallerIdx;
      } else if (matchMode === 1) {
        let bestLargerIdx = -1;
        for (let i = 0; i < lookupItems.length; i += 1) {
          const item = lookupItems[i];
          if (xlookupExactEqual(lookupVal, item)) {
            matchedIdx = i;
            break;
          }
          if (isFormulaError(item) || typeof item !== typeof lookupVal) continue;
          if (compareExcelScalars(item, lookupVal) > 0) {
            if (bestLargerIdx === -1 || compareExcelScalars(item, lookupItems[bestLargerIdx]) < 0) {
              bestLargerIdx = i;
            }
          }
        }
        if (matchedIdx === -1) matchedIdx = bestLargerIdx;
      }

      if (matchedIdx >= 0) {
        const out = returnItems[matchedIdx];
        return out === null || out === undefined ? 0 : out;
      }

      // Not found: return custom [if_not_found] if supplied and not omitted
      if (args.length >= 4 && !isOmittedArg(args[3])) {
        return asScalar(args[3]);
      }

      return new FormulaError(ExcelErrorCode.NA, `XLOOKUP did not find "${lookupVal}"`);
    },
  },

  INDEX: {
    lazy: false,
    fn(args) {
      if (args.length < 2 || args.length > 3) {
        return new FormulaError(ExcelErrorCode.VALUE, 'INDEX requires 2 or 3 arguments');
      }
      const array = args[0];
      if (!isRangeValue(array)) {
        return new FormulaError(ExcelErrorCode.VALUE, 'INDEX first argument must be a range');
      }

      const rowRaw = toNumber(args[1]);
      if (isFormulaError(rowRaw)) return rowRaw;
      const rowNum = Math.floor(rowRaw);
      if (rowNum < 0) return new FormulaError(ExcelErrorCode.VALUE, 'INDEX row_num cannot be negative');

      // 1D horizontal range with omitted col_num -> row_num indexes column
      if (args.length === 2 && array.rows === 1 && array.cols > 1) {
        if (rowNum === 0) return array;
        if (rowNum > array.cols) return new FormulaError(ExcelErrorCode.REF, 'INDEX out of bounds');
        return array.matrix[0][rowNum - 1];
      }

      let colNum = 1;
      if (args.length === 3) {
        const colRaw = toNumber(args[2]);
        if (isFormulaError(colRaw)) return colRaw;
        colNum = Math.floor(colRaw);
        if (colNum < 0) return new FormulaError(ExcelErrorCode.VALUE, 'INDEX column_num cannot be negative');
      } else if (array.cols > 1 && rowNum > 0) {
        // Omitting col_num on a 2D array returns entire row in Excel
        colNum = 0;
      }

      if (rowNum > array.rows || colNum > array.cols) {
        return new FormulaError(ExcelErrorCode.REF, 'INDEX reference out of range');
      }

      if (rowNum === 0 && colNum === 0) return array;

      if (rowNum === 0) {
        const colMatrix = array.matrix.map((r) => [r[colNum - 1]]);
        return { type: 'range', rows: array.rows, cols: 1, matrix: colMatrix };
      }

      if (colNum === 0) {
        return { type: 'range', rows: 1, cols: array.cols, matrix: [[...array.matrix[rowNum - 1]]] };
      }

      return array.matrix[rowNum - 1][colNum - 1];
    },
  },

  MATCH: {
    lazy: false,
    fn(args) {
      if (args.length < 2 || args.length > 3) {
        return new FormulaError(ExcelErrorCode.VALUE, 'MATCH requires 2 or 3 arguments');
      }
      const lookupVal = asScalar(args[0]);
      if (isFormulaError(lookupVal)) return lookupVal;

      const lookupArray = args[1];
      if (!isRangeValue(lookupArray)) {
        return new FormulaError(ExcelErrorCode.NA, 'MATCH lookup_array must be a 1D range');
      }
      if (lookupArray.rows > 1 && lookupArray.cols > 1) {
        return new FormulaError(ExcelErrorCode.NA, 'MATCH lookup_array must be a single row or single column');
      }

      const matchTypeRaw = args.length === 3 ? toNumber(args[2]) : 1;
      if (isFormulaError(matchTypeRaw)) return matchTypeRaw;
      const matchType = Math.trunc(matchTypeRaw);

      const items =
        lookupArray.cols === 1
          ? lookupArray.matrix.map((r) => r[0])
          : lookupArray.matrix[0];

      if (matchType === 0) {
        for (let i = 0; i < items.length; i += 1) {
          if (exactMatchEqual(lookupVal, items[i])) return i + 1;
        }
        return new FormulaError(ExcelErrorCode.NA, `MATCH did not find "${lookupVal}"`);
      }

      if (matchType > 0) {
        // Largest value <= lookupVal (ascending order)
        let bestIdx = -1;
        for (let i = 0; i < items.length; i += 1) {
          const item = items[i];
          if (typeof item !== typeof lookupVal) continue;
          if (compareExcelScalars(item, lookupVal) <= 0) {
            bestIdx = i;
          } else {
            break;
          }
        }
        return bestIdx >= 0
          ? bestIdx + 1
          : new FormulaError(ExcelErrorCode.NA, `MATCH (ascending) did not find "${lookupVal}"`);
      }

      // matchType < 0: smallest value >= lookupVal (descending order)
      let bestIdx = -1;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (typeof item !== typeof lookupVal) continue;
        if (compareExcelScalars(item, lookupVal) >= 0) {
          bestIdx = i;
        } else {
          break;
        }
      }
      return bestIdx >= 0
        ? bestIdx + 1
        : new FormulaError(ExcelErrorCode.NA, `MATCH (descending) did not find "${lookupVal}"`);
    },
  },

  LEFT: {
    lazy: false,
    fn(args) {
      if (args.length < 1 || args.length > 2) {
        return new FormulaError(ExcelErrorCode.VALUE, 'LEFT requires 1 or 2 arguments');
      }
      const text = toText(args[0]);
      if (isFormulaError(text)) return text;
      const nRaw = args.length === 2 ? toNumber(args[1]) : 1;
      if (isFormulaError(nRaw)) return nRaw;
      const n = Math.floor(nRaw);
      if (n < 0) return new FormulaError(ExcelErrorCode.VALUE, 'LEFT num_chars must be >= 0');
      return text.slice(0, n);
    },
  },

  RIGHT: {
    lazy: false,
    fn(args) {
      if (args.length < 1 || args.length > 2) {
        return new FormulaError(ExcelErrorCode.VALUE, 'RIGHT requires 1 or 2 arguments');
      }
      const text = toText(args[0]);
      if (isFormulaError(text)) return text;
      const nRaw = args.length === 2 ? toNumber(args[1]) : 1;
      if (isFormulaError(nRaw)) return nRaw;
      const n = Math.floor(nRaw);
      if (n < 0) return new FormulaError(ExcelErrorCode.VALUE, 'RIGHT num_chars must be >= 0');
      return n === 0 ? '' : text.slice(-n);
    },
  },

  MID: {
    lazy: false,
    fn(args) {
      if (args.length !== 3) {
        return new FormulaError(ExcelErrorCode.VALUE, 'MID requires exactly 3 arguments (text, start_num, num_chars)');
      }
      const text = toText(args[0]);
      if (isFormulaError(text)) return text;
      const startRaw = toNumber(args[1]);
      if (isFormulaError(startRaw)) return startRaw;
      const countRaw = toNumber(args[2]);
      if (isFormulaError(countRaw)) return countRaw;

      const start = Math.floor(startRaw);
      const count = Math.floor(countRaw);
      if (start < 1 || count < 0) {
        return new FormulaError(ExcelErrorCode.VALUE, 'MID requires start_num >= 1 and num_chars >= 0');
      }
      return text.slice(start - 1, start - 1 + count);
    },
  },

  TRIM: {
    lazy: false,
    fn(args) {
      if (args.length !== 1) {
        return new FormulaError(ExcelErrorCode.VALUE, 'TRIM requires exactly 1 argument');
      }
      const text = toText(args[0]);
      if (isFormulaError(text)) return text;
      // Excel TRIM strips leading/trailing spaces and collapses internal multiple spaces into one
      return text.replace(/^ +| +$/g, '').replace(/ {2,}/g, ' ');
    },
  },

  TEXT: {
    lazy: false,
    fn(args) {
      if (args.length !== 2) {
        return new FormulaError(ExcelErrorCode.VALUE, 'TEXT requires exactly 2 arguments (value, format_text)');
      }
      const val = asScalar(args[0]);
      if (isFormulaError(val)) return val;
      const fmt = toText(args[1]);
      if (isFormulaError(fmt)) return fmt;
      return formatExcelText(val, fmt);
    },
  },

  CONCAT: {
    lazy: false,
    fn(args) {
      if (args.length < 1) {
        return new FormulaError(ExcelErrorCode.VALUE, 'CONCAT requires at least 1 argument');
      }
      let out = '';
      for (const arg of args) {
        if (isFormulaError(arg)) return arg;
        if (isRangeValue(arg)) {
          for (const row of arg.matrix) {
            for (const cell of row) {
              if (isFormulaError(cell)) return cell;
              if (cell !== null && cell !== undefined) {
                const s = toText(cell);
                if (isFormulaError(s)) return s;
                out += s;
              }
            }
          }
        } else {
          const s = toText(arg);
          if (isFormulaError(s)) return s;
          out += s;
        }
      }
      return out;
    },
  },

  ROUND: {
    lazy: false,
    fn(args) {
      if (args.length !== 2) {
        return new FormulaError(ExcelErrorCode.VALUE, 'ROUND requires exactly 2 arguments (number, num_digits)');
      }
      const num = toNumber(args[0]);
      if (isFormulaError(num)) return num;
      const digitsRaw = toNumber(args[1]);
      if (isFormulaError(digitsRaw)) return digitsRaw;
      const digits = Math.trunc(digitsRaw);
      return excelRound(num, digits);
    },
  },

  SUMPRODUCT: {
    lazy: false,
    fn(args) {
      if (args.length < 1) {
        return new FormulaError(ExcelErrorCode.VALUE, 'SUMPRODUCT requires at least 1 array argument');
      }

      /** @type {Array<{ rows: number, cols: number, matrix: any[][] }>} */
      const arrays = [];
      for (const arg of args) {
        if (isFormulaError(arg)) return arg;
        if (isOmittedArg(arg)) {
          return new FormulaError(ExcelErrorCode.VALUE, 'SUMPRODUCT does not allow omitted arguments');
        }
        if (isRangeValue(arg)) {
          arrays.push(arg);
        } else {
          arrays.push({ rows: 1, cols: 1, matrix: [[arg]] });
        }
      }

      const baseRows = arrays[0].rows;
      const baseCols = arrays[0].cols;
      for (let i = 1; i < arrays.length; i += 1) {
        if (arrays[i].rows !== baseRows || arrays[i].cols !== baseCols) {
          return new FormulaError(
            ExcelErrorCode.VALUE,
            'SUMPRODUCT arrays must have identical dimensions'
          );
        }
      }

      let total = 0;
      for (let r = 0; r < baseRows; r += 1) {
        for (let c = 0; c < baseCols; c += 1) {
          let product = 1;
          for (let a = 0; a < arrays.length; a += 1) {
            const cell = arrays[a].matrix[r][c];
            if (isFormulaError(cell)) return cell;
            // Excel SUMPRODUCT treats non-numeric cells (text, booleans, blanks) in ranges as 0
            const val = typeof cell === 'number' && Number.isFinite(cell) ? cell : 0;
            product *= val;
          }
          if (!Number.isFinite(product)) {
            return new FormulaError(ExcelErrorCode.NUM, 'SUMPRODUCT numeric overflow');
          }
          total += product;
        }
      }

      if (!Number.isFinite(total)) {
        return new FormulaError(ExcelErrorCode.NUM, 'SUMPRODUCT numeric overflow');
      }
      return total;
    },
  },
});
