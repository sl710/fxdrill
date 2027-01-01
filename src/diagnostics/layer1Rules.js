import { WHITELISTED_FUNCTIONS, WHITELIST_SET } from '../engine/FormulaEngineAdapter.js';
import { parseFormula, walkAst } from '../engine/parser.js';
import { FormulaSyntaxError } from '../engine/errors.js';

const FULLWIDTH_REGEX = /[＝（），「」“”‘’；：]/g;

/** Common non-whitelisted Excel functions mapped to FxDrill 14-function alternatives */
const FUNCTION_ALTERNATIVES = Object.freeze({
  XLOOKUP: {
    'zh-TW': '下一步：請改用 INDEX + MATCH（或 VLOOKUP）來完成查表，也能相容所有新舊版 Excel。',
    'en-US': 'Next step: Replace XLOOKUP with INDEX + MATCH (or VLOOKUP) for cross-version compatibility.',
  },
  SUMIF: {
    'zh-TW': '下一步：請把 SUMIF 改成 SUMIFS，並記得把「加總範圍」移到第 1 個參數。',
    'en-US': 'Next step: Switch SUMIF to SUMIFS and move sum_range to the FIRST argument.',
  },
  COUNTIF: {
    'zh-TW': '下一步：請把 COUNTIF 改成 COUNTIFS，單一條件的寫法完全一樣。',
    'en-US': 'Next step: Switch COUNTIF to COUNTIFS — it handles single-criteria counts the same way.',
  },
  CONCATENATE: {
    'zh-TW': '下一步：請把 CONCATENATE 改成 CONCAT，或改用 & 符號把文字接起來。',
    'en-US': 'Next step: Switch CONCATENATE to CONCAT or join strings with the & operator.',
  },
  TEXTJOIN: {
    'zh-TW': '下一步：請把 TEXTJOIN 改成 CONCAT，並手動在項目之間加入分隔文字（或用 & 串接）。',
    'en-US': 'Next step: Switch TEXTJOIN to CONCAT or & and include delimiters explicitly between values.',
  },
  IFERROR: {
    'zh-TW': '下一步：請先移除 IFERROR，確認查詢條件與範圍無誤，或改用 IF / IFS 處理例外情況。',
    'en-US': 'Next step: Remove IFERROR, verify your lookup range/criteria, or guard edge cases with IF / IFS.',
  },
});

const RUNTIME_ERROR_MESSAGES = Object.freeze({
  '#DIV/0!': {
    'zh-TW': [
      '除以零錯誤 (#DIV/0!)',
      '確定事實：公式中的分母為 0，或是參照到了空白儲存格。',
      '下一步：先確認除數儲存格是否為 0 或空白，必要時可用 IF(分母=0, 0, ...) 先避開除以零。',
    ],
    'en-US': [
      'Division by Zero (#DIV/0!)',
      'Verified fact: the denominator evaluated to 0 or an empty cell.',
      'Next step: Check whether the divisor cell is 0 or blank, or guard it with IF(denominator=0, 0, ...).',
    ],
  },
  '#N/A': {
    'zh-TW': [
      '查無對應值 (#N/A)',
      '確定事實：VLOOKUP / MATCH 找不到完全符合的項目，或是 IFS 的所有條件都不成立。',
      '下一步：請檢查要比對的文字是否有多餘空白（可先用 TRIM 清理）、確認比對模式有填 0 或 FALSE；若用 IFS，請在最後補上 TRUE, "預設值"。',
    ],
    'en-US': [
      'Value Not Available (#N/A)',
      'Verified fact: VLOOKUP / MATCH found no matching entry, or no IFS condition was TRUE.',
      'Next step: Check for stray spaces (try TRIM), verify exact match (0/FALSE), or add a final TRUE fallback in IFS.',
    ],
  },
  '#VALUE!': {
    'zh-TW': [
      '資料型別或範圍大小錯誤 (#VALUE!)',
      '確定事實：函數收到不正確的資料型別、參數數量不對，或 SUMIFS / COUNTIFS 各個範圍的行數與欄數不一致。',
      '下一步：對照表格逐一核對參數順序，並確認所有範圍的起始列與結束列完全對齊。',
    ],
    'en-US': [
      'Value / Dimension Error (#VALUE!)',
      'Verified fact: a function received an invalid type, wrong argument count, or mismatched range sizes in SUMIFS/COUNTIFS.',
      'Next step: Verify argument order and ensure all criteria ranges share the exact same start and end rows.',
    ],
  },
  '#REF!': {
    'zh-TW': [
      '無效的儲存格參照 (#REF!)',
      '確定事實：VLOOKUP 的回傳欄數或 INDEX 的列／欄編號超出了所選表格範圍。',
      '下一步：數一下所選表格共有幾欄（或幾列），將編號改回 1 到總數以內。',
    ],
    'en-US': [
      'Invalid Reference (#REF!)',
      'Verified fact: VLOOKUP col_index_num or INDEX row/column exceeds the selected range dimensions.',
      'Next step: Count the rows/columns in your selected range and adjust the index to stay within bounds.',
    ],
  },
  '#NAME?': {
    'zh-TW': [
      '無法辨識的名稱 (#NAME?)',
      '確定事實：函數名稱拼錯、使用了未支援的函數，或文字條件忘記加上英文雙引號 ""。',
      '下一步：檢查函數拼字是否正確，並確認每個文字條件（例如 "台北"）前後都有加上英文半形雙引號 ""。',
    ],
    'en-US': [
      'Unrecognized Name (#NAME?)',
      'Verified fact: misspelled function name, function outside the 14-function whitelist, or unquoted text criteria.',
      'Next step: Double-check function spelling and wrap literal text criteria in straight double quotes (e.g. "North").',
    ],
  },
  '#NUM!': {
    'zh-TW': [
      '數值超出範圍或無效 (#NUM!)',
      '確定事實：數值運算超出有效範圍，或傳入了不合法的數字參數。',
      '下一步：檢查公式中的數字或次方參數是否合理，修正後再按一次「執行檢查」。',
    ],
    'en-US': [
      'Numeric Error (#NUM!)',
      'Verified fact: a numeric calculation overflowed or received an invalid numeric argument.',
      'Next step: Check exponents and numeric arguments, then click "Run Check" again.',
    ],
  },
});

/**
 * Helper to pick localized text cleanly.
 * @param {'zh-TW' | 'en-US'} locale
 * @param {string} zh
 * @param {string} en
 */
function t(locale, zh, en) {
  return locale === 'en-US' ? en : zh;
}

/**
 * Compute dimensions of a RangeRef AST node.
 * @param {any} node
 */
function getRangeDimensions(node) {
  if (!node || node.type !== 'RangeRef') return null;
  return {
    rows: Math.abs(node.endRef.row - node.startRef.row) + 1,
    cols: Math.abs(node.endRef.col - node.startRef.col) + 1,
  };
}

/**
 * Check parenthesis balance quickly even when full parsing fails.
 * @param {string} formula
 */
function checkParenBalance(formula) {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < formula.length; i += 1) {
    const ch = formula[i];
    if (ch === '"') {
      if (inString && formula[i + 1] === '"') {
        i += 1;
        continue;
      }
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === '(') depth += 1;
    if (ch === ')') {
      depth -= 1;
      if (depth < 0) return { balanced: false, kind: 'extra_close' };
    }
  }
  if (inString) return { balanced: true, unclosedString: true };
  if (depth > 0) return { balanced: false, kind: 'missing_close', missing: depth };
  return { balanced: true };
}

/**
 * Layer 1 deterministic static analyzer & Excel pitfall rules.
 * Every finding explicitly distinguishes `certainty: 'fact'` from `certainty: 'hint'`.
 *
 * @param {{
 *   formula: string,
 *   locale: 'zh-TW' | 'en-US',
 *   evaluationResult?: import('../engine/FormulaEngineAdapter.d.ts').EvaluationResult | null,
 *   testSuiteResult?: import('../engine/FormulaEngineAdapter.d.ts').TestSuiteResult | null,
 *   requiredFunctions?: readonly string[],
 *   requireCellReference?: boolean,
 * }} params
 * @returns {import('./index.d.ts').DiagnosticFinding[]}
 */
export function runLayer1StaticRules(params) {
  const {
    formula,
    locale = 'zh-TW',
    evaluationResult = null,
    testSuiteResult = null,
    requiredFunctions = [],
    requireCellReference = true,
  } = params;

  /** @type {import('./index.d.ts').DiagnosticFinding[]} */
  const findings = [];
  const trimmed = String(formula ?? '').trim();

  // Rule 1: Empty formula
  if (!trimmed) {
    findings.push({
      ruleId: 'EMPTY_FORMULA',
      severity: 'error',
      certainty: 'fact',
      title: t(locale, '尚未輸入公式', 'Empty formula'),
      message: t(locale, '確定事實：公式輸入框目前是空的。', 'Verified fact: the formula input box is currently empty.'),
      suggestion: t(
        locale,
        '下一步：請在上方輸入框先打 "="，再接上函數（或點選公式積木快速組裝），完成後按「執行檢查」。',
        'Next step: Type "=" followed by your function in the formula bar (or tap Formula Blocks), then click "Run Check".'
      ),
    });
    return findings;
  }

  // Rule 2: Full-width punctuation characters (extremely common zh-TW pitfall)
  const fwMatches = trimmed.match(FULLWIDTH_REGEX);
  if (fwMatches && fwMatches.length > 0) {
    const uniqueFw = Array.from(new Set(fwMatches)).join(' ');
    findings.push({
      ruleId: 'FULLWIDTH_CHARACTERS',
      severity: 'error',
      certainty: 'fact',
      title: t(locale, '偵測到全形標點符號', 'Full-width punctuation detected'),
      message: t(
        locale,
        `確定事實：公式包含全形符號（${uniqueFw}），Excel 只接受英文半形運算子、逗號、括號與雙引號。`,
        `Verified fact: formula contains full-width characters (${uniqueFw}). Excel requires ASCII half-width symbols.`
      ),
      suggestion: t(
        locale,
        '下一步：請切換至英文輸入法，把公式中的全形符號改為半形的 = ( ) , "，改完後再按「執行檢查」。',
        'Next step: Switch to an English keyboard and replace full-width symbols with ASCII = ( ) , ", then click "Run Check".'
      ),
    });
  }

  // Rule 3: Missing leading '='
  if (!trimmed.startsWith('=') && !trimmed.startsWith('＝')) {
    findings.push({
      ruleId: 'MISSING_LEADING_EQUALS',
      severity: 'error',
      certainty: 'fact',
      title: t(locale, '缺少開頭等號 "="', 'Missing leading "="'),
      message: t(
        locale,
        '確定事實：所有 Excel 公式都必須以等號 "=" 開頭，否則只會被當成一般文字。',
        'Verified fact: Excel formulas must begin with "=", otherwise Excel treats the input as plain text.'
      ),
      suggestion: t(
        locale,
        `下一步：請在公式最前面補上 "="，改成 =${trimmed} 後再按「執行檢查」。`,
        `Next step: Prepend "=" so it reads =${trimmed}, then click "Run Check".`
      ),
    });
  }

  // Rule 4: Quick string/paren check
  const parenCheck = checkParenBalance(trimmed);
  if (parenCheck.unclosedString) {
    findings.push({
      ruleId: 'UNCLOSED_STRING',
      severity: 'error',
      certainty: 'fact',
      title: t(locale, '雙引號文字沒有成對結尾', 'Unclosed string literal'),
      message: t(
        locale,
        '確定事實：公式中有落單的英文雙引號 "，文字條件沒有完整包起來。',
        'Verified fact: there is an unmatched double quote (") in your formula.'
      ),
      suggestion: t(
        locale,
        '下一步：請檢查每個文字條件（例如 "台北"、">=1000"）前後是否都有成對的半形雙引號 "。',
        'Next step: Check that every text literal is wrapped in matching straight double quotes (").'
      ),
    });
  } else if (!parenCheck.balanced) {
    findings.push({
      ruleId: 'UNBALANCED_PARENTHESES',
      severity: 'error',
      certainty: 'fact',
      title: t(locale, '左右括號數量不一致', 'Unbalanced parentheses'),
      message:
        parenCheck.kind === 'extra_close'
          ? t(locale, '確定事實：公式中多出了右括號 ")"。', 'Verified fact: there is an extra closing parenthesis ")".')
          : t(
              locale,
              `確定事實：公式還少了 ${parenCheck.missing} 個右括號 ")"。`,
              `Verified fact: missing ${parenCheck.missing} closing parenthesis ")".`
            ),
      suggestion:
        parenCheck.kind === 'extra_close'
          ? t(
              locale,
              '下一步：請從公式尾端往前檢查，刪掉多餘的 ")"，讓每個 "(" 都有對應的 ")"。',
              'Next step: Work backward from the end of your formula and remove the extra ")" so every "(" matches.'
            )
          : t(
              locale,
              `下一步：請由內而外檢查每組函數括號，並在適當位置補上缺少的 ${parenCheck.missing} 個 ")"。`,
              `Next step: Check each nested function from inside out and add the missing ${parenCheck.missing} ")".`
            ),
    });
  }

  // Attempt AST parse (tolerating missing '=' so we can still catch inner formula pitfalls!)
  let ast = null;
  try {
    const parsed = parseFormula(trimmed, { allowMissingEquals: true });
    ast = parsed.ast;
  } catch (err) {
    if (err instanceof FormulaSyntaxError) {
      const alreadyReported =
        (err.errorCode === 'FULLWIDTH_CHARACTER' && findings.some((f) => f.ruleId === 'FULLWIDTH_CHARACTERS')) ||
        (err.errorCode === 'UNCLOSED_STRING' && findings.some((f) => f.ruleId === 'UNCLOSED_STRING')) ||
        (err.errorCode === 'UNBALANCED_PARENTHESES' && findings.some((f) => f.ruleId === 'UNBALANCED_PARENTHESES'));

      if (!alreadyReported) {
        findings.push({
          ruleId: err.errorCode || 'SYNTAX_ERROR',
          severity: 'error',
          certainty: 'fact',
          title: t(locale, '公式語法有誤', 'Formula syntax error'),
          message: t(
            locale,
            `確定事實：公式在第 ${err.position + 1} 個字元附近無法解析（${err.message}）。`,
            `Verified fact: syntax error at position ${err.position}: ${err.message}`
          ),
          suggestion: t(
            locale,
            '下一步：請檢查該位置前後是否漏掉半形逗號 ","、多打了符號，或參數寫法不完整，修正後再試一次。',
            'Next step: Check near that position for a missing comma ",", extra operator, or incomplete argument, then try again.'
          ),
        });
      }
    }
  }

  // AST-level deterministic pitfall rules
  if (ast) {
    let hasCellOrRangeRef = false;
    const usedFunctions = new Set();

    walkAst(ast, (node) => {
      if (node.type === 'CellRef' || node.type === 'RangeRef') {
        hasCellOrRangeRef = true;
      }

      if (node.type !== 'FunctionCall') return;
      const fnName = node.name;
      usedFunctions.add(fnName);

      // Rule 5: Non-whitelisted function
      if (!WHITELIST_SET.has(fnName)) {
        const customHint = FUNCTION_ALTERNATIVES[fnName]?.[locale];
        findings.push({
          ruleId: 'UNSUPPORTED_FUNCTION',
          severity: 'error',
          certainty: 'fact',
          title: t(locale, `函數 ${fnName} 未在支援清單中`, `Function ${fnName} is not in the whitelist`),
          message: t(
            locale,
            `確定事實：${fnName} 不在 FxDrill 支援的 14 個核心函數內（${WHITELISTED_FUNCTIONS.join(', ')}）。`,
            `Verified fact: ${fnName} is outside the 14 supported FxDrill functions (${WHITELISTED_FUNCTIONS.join(', ')}).`
          ),
          suggestion:
            customHint ||
            t(
              locale,
              '下一步：請改用支援清單內的 14 個核心函數重寫，或點選「查看提示」參考建議寫法。',
              'Next step: Rewrite using the 14 supported core functions, or click "Show Hint" for guidance.'
            ),
        });
        return;
      }

      // Rule 6 & 7: VLOOKUP classic pitfalls
      if (fnName === 'VLOOKUP') {
        if (node.args.length === 3) {
          findings.push({
            ruleId: 'VLOOKUP_MISSING_EXACT_MATCH',
            severity: 'warning',
            certainty: 'fact',
            title: t(locale, 'VLOOKUP 省略第 4 個參數（預設會做近似比對）', 'VLOOKUP missing 4th argument (approximate match trap)'),
            message: t(
              locale,
              '確定事實：VLOOKUP 省略第 4 個參數時會預設為 TRUE（近似比對），資料未遞增排序時容易回傳錯誤列。',
              'Verified fact: omitting VLOOKUP’s 4th argument defaults to TRUE (approximate match), which returns wrong rows on unsorted tables.'
            ),
            suggestion: t(
              locale,
              '下一步：請在最後補上 FALSE 或 0 改成完全比對，例如 VLOOKUP(查詢值, 表格範圍, 欄數, FALSE)。',
              'Next step: Add FALSE or 0 as the 4th argument for exact lookup: VLOOKUP(lookup, table, col, FALSE).'
            ),
          });
        }
        const tableDims = getRangeDimensions(node.args[1]);
        const colIdxNode = node.args[2];
        if (colIdxNode && colIdxNode.type === 'NumberLiteral') {
          if (colIdxNode.value < 1 || (tableDims && colIdxNode.value > tableDims.cols)) {
            findings.push({
              ruleId: 'VLOOKUP_INVALID_COL_INDEX',
              severity: 'error',
              certainty: 'fact',
              title: t(locale, 'VLOOKUP 指定回傳的欄數超出範圍', 'VLOOKUP col_index_num out of bounds'),
              message: t(
                locale,
                `確定事實：第 3 個參數欄數填了 ${colIdxNode.value}，但所選表格只有 ${tableDims ? tableDims.cols : '?'} 欄。`,
                `Verified fact: col_index_num is ${colIdxNode.value}, outside the table width (${tableDims ? tableDims.cols : '?'} columns).`
              ),
              suggestion: t(
                locale,
                `下一步：請把第 3 個參數改成 1 到 ${tableDims ? tableDims.cols : '表格總欄數'} 之間的數字，或擴大第 2 個參數的表格範圍。`,
                `Next step: Change the 3rd argument to a number between 1 and ${tableDims ? tableDims.cols : 'the table width'}, or widen the table range.`
              ),
            });
          }
        }
      }

      // Rule 8: MATCH missing match_type
      if (fnName === 'MATCH' && node.args.length === 2) {
        findings.push({
          ruleId: 'MATCH_MISSING_MATCH_TYPE',
          severity: 'warning',
          certainty: 'fact',
          title: t(locale, 'MATCH 省略第 3 個參數（預設會做近似比對）', 'MATCH missing 3rd argument (defaults to approximate match)'),
          message: t(
            locale,
            '確定事實：MATCH 省略第 3 個參數時會預設為 1（遞增近似比對），資料沒排序就會找錯位置。',
            'Verified fact: MATCH defaults to match_type 1 (ascending approximate match) when omitted. Pass 0 for exact match.'
          ),
          suggestion: t(
            locale,
            '下一步：請在 MATCH 最後補上 , 0 改成完全比對，例如 MATCH(查詢值, 查詢範圍, 0)。',
            'Next step: Add ", 0" as the 3rd argument for exact match: MATCH(lookup_value, lookup_array, 0).'
          ),
        });
      }

      // Rule 9: SUMIFS parameter order & dimension mismatch
      if (fnName === 'SUMIFS') {
        if (node.args.length < 3 || node.args.length % 2 === 0) {
          findings.push({
            ruleId: 'SUMIFS_ARG_ORDER_OR_MISMATCH',
            severity: 'error',
            certainty: 'fact',
            title: t(locale, 'SUMIFS 參數數量不正確', 'Invalid SUMIFS argument count'),
            message: t(
              locale,
              `確定事實：SUMIFS 需要奇數個參數（至少 3 個）：SUMIFS(加總範圍, 條件範圍1, 條件1, ...)，目前有 ${node.args.length} 個。`,
              `Verified fact: SUMIFS requires an odd number of arguments (>= 3): SUMIFS(sum_range, criteria_range1, criteria1, ...). Got ${node.args.length}.`
            ),
            suggestion: t(
              locale,
              '下一步：請確認第 1 個參數是「加總範圍」，後面每組條件都要成對填入「條件範圍, 條件」。',
              'Next step: Keep sum_range as the 1st argument and ensure every filter is a (criteria_range, criteria) pair.'
            ),
          });
        } else {
          const sumDims = getRangeDimensions(node.args[0]);
          const lastArg = node.args[node.args.length - 1];
          // Classic SUMIF vs SUMIFS parameter order trap: SUMIFS(criteria_range, criteria, sum_range)
          if (node.args.length === 3 && node.args[1].type !== 'RangeRef' && lastArg.type === 'RangeRef') {
            findings.push({
              ruleId: 'SUMIFS_ARG_ORDER_OR_MISMATCH',
              severity: 'error',
              certainty: 'fact',
              title: t(locale, '疑似套用了 SUMIF 的參數順序', 'Suspected SUMIF argument order used in SUMIFS'),
              message: t(
                locale,
                '確定事實：SUMIFS 的「加總範圍」必須放在第 1 個參數，不像單條件 SUMIF 放在最後。',
                'Verified fact: in SUMIFS, sum_range MUST be the 1st argument (unlike SUMIF where it is last).'
              ),
              suggestion: t(
                locale,
                '下一步：請把加總範圍移到最前面，改成 SUMIFS(加總範圍, 條件範圍1, 條件1)。',
                'Next step: Move sum_range to the front: SUMIFS(sum_range, criteria_range1, criteria1).'
              ),
            });
          } else if (sumDims) {
            for (let i = 1; i < node.args.length; i += 2) {
              const cDims = getRangeDimensions(node.args[i]);
              if (cDims && (cDims.rows !== sumDims.rows || cDims.cols !== sumDims.cols)) {
                findings.push({
                  ruleId: 'SUMIFS_ARG_ORDER_OR_MISMATCH',
                  severity: 'error',
                  certainty: 'fact',
                  title: t(locale, 'SUMIFS 各範圍大小不一致', 'SUMIFS range dimensions mismatch'),
                  message: t(
                    locale,
                    `確定事實：加總範圍為 ${sumDims.rows} 列 × ${sumDims.cols} 欄，但第 ${i + 1} 個參數的條件範圍為 ${cDims.rows} 列 × ${cDims.cols} 欄，兩者大小必須完全一樣。`,
                    `Verified fact: sum_range is ${sumDims.rows}x${sumDims.cols}, but criteria_range at arg ${i + 1} is ${cDims.rows}x${cDims.cols}.`
                  ),
                  suggestion: t(
                    locale,
                    '下一步：請檢查每個範圍的起始列與結束列（例如把 B2:B8 改成與 D2:D9 對齊的 B2:B9），讓所有範圍大小完全一致。',
                    'Next step: Align the start and end row numbers across every range (e.g. change B2:B8 to B2:B9 to match D2:D9).'
                  ),
                });
                break;
              }
            }
          }
        }
      }

      // Rule 10: COUNTIFS mismatch
      if (fnName === 'COUNTIFS') {
        if (node.args.length < 2 || node.args.length % 2 !== 0) {
          findings.push({
            ruleId: 'COUNTIFS_ARG_MISMATCH',
            severity: 'error',
            certainty: 'fact',
            title: t(locale, 'COUNTIFS 參數必須成對填寫', 'COUNTIFS arguments must be in pairs'),
            message: t(
              locale,
              `確定事實：COUNTIFS 需要偶數個參數（每組為「條件範圍, 條件」），目前有 ${node.args.length} 個。`,
              `Verified fact: COUNTIFS requires (criteria_range, criteria) pairs; received ${node.args.length} arguments.`
            ),
            suggestion: t(
              locale,
              '下一步：請逐組檢查是否漏填了某個條件範圍或條件，讓每個範圍後面都接著對應的條件。',
              'Next step: Check each pair to make sure every criteria_range is followed by its matching criteria.'
            ),
          });
        } else {
          const baseDims = getRangeDimensions(node.args[0]);
          if (baseDims) {
            for (let i = 2; i < node.args.length; i += 2) {
              const dims = getRangeDimensions(node.args[i]);
              if (dims && (dims.rows !== baseDims.rows || dims.cols !== baseDims.cols)) {
                findings.push({
                  ruleId: 'COUNTIFS_ARG_MISMATCH',
                  severity: 'error',
                  certainty: 'fact',
                  title: t(locale, 'COUNTIFS 條件範圍大小不一致', 'COUNTIFS range dimensions mismatch'),
                  message: t(
                    locale,
                    `確定事實：第 1 個條件範圍為 ${baseDims.rows} 列 × ${baseDims.cols} 欄，但後續範圍為 ${dims.rows} 列 × ${dims.cols} 欄。`,
                    `Verified fact: criteria ranges must have identical dimensions (${baseDims.rows}x${baseDims.cols} vs ${dims.rows}x${dims.cols}).`
                  ),
                  suggestion: t(
                    locale,
                    '下一步：請將所有條件範圍的起始列與結束列調整成完全相同。',
                    'Next step: Adjust all criteria ranges so they cover the exact same number of rows and columns.'
                  ),
                });
                break;
              }
            }
          }
        }
      }

      // Rule 11: IFS pairs & fallback branch
      if (fnName === 'IFS') {
        if (node.args.length < 2 || node.args.length % 2 !== 0) {
          findings.push({
            ruleId: 'IFS_INVALID_ARGS',
            severity: 'error',
            certainty: 'fact',
            title: t(locale, 'IFS 參數必須成對填寫（條件、結果）', 'IFS requires even number of arguments'),
            message: t(
              locale,
              `確定事實：IFS 每個條件都必須緊接一個對應結果，目前共有 ${node.args.length} 個參數。`,
              `Verified fact: IFS expects (condition, value) pairs; received ${node.args.length} arguments.`
            ),
            suggestion: t(
              locale,
              '下一步：請檢查哪一組條件漏寫了回傳結果，或在最後補上預設分支 TRUE, "預設值"。',
              'Next step: Check which condition is missing its result value, or complete the final TRUE, "default" pair.'
            ),
          });
        } else {
          const lastCond = node.args[node.args.length - 2];
          const hasTrueFallback = lastCond.type === 'BooleanLiteral' && lastCond.value === true;
          if (!hasTrueFallback) {
            findings.push({
              ruleId: 'IFS_MISSING_FALLBACK',
              severity: 'info',
              certainty: 'hint',
              title: t(locale, '建議為 IFS 補上 TRUE 預設分支', 'Consider adding a TRUE fallback branch to IFS'),
              message: t(
                locale,
                '實務提示：若前面所有條件都不成立，IFS 會顯示 #N/A 錯誤。',
                'Best practice: IFS returns #N/A if none of the conditions match.'
              ),
              suggestion: t(
                locale,
                '下一步：請在 IFS 最後補上一組 TRUE, "預設值"，就能接住所有其餘情況。',
                'Next step: Add a trailing TRUE, "default" pair at the end of IFS to handle all remaining cases.'
              ),
            });
          }
        }
      }
    });

    // Rule 12: Hardcoded constant check (no cell reference used)
    if (requireCellReference && !hasCellOrRangeRef) {
      findings.push({
        ruleId: 'HARDCODED_CONSTANT',
        severity: 'error',
        certainty: 'fact',
        title: t(locale, '未參照任何表格儲存格（直接寫死答案）', 'No cell reference detected (hardcoded answer)'),
        message: t(
          locale,
          '確定事實：你的公式沒有參照任何儲存格或範圍，當表格資料變動時結果不會自動更新。',
          'Verified fact: your formula references no cells or ranges, so it cannot adapt to dynamic test cases.'
        ),
        suggestion: t(
          locale,
          '下一步：請勿直接輸入算好的數字或文字，改用函數參照表格中的儲存格（例如 D2:D9 或 A2），再按「執行檢查」。',
          'Next step: Replace the hardcoded value with a formula referencing table cells (e.g. D2:D9 or A2), then click "Run Check".'
        ),
      });
    }

    // Rule 13: Advisory hint if target functions weren't used when failing
    const failedTests = testSuiteResult && !testSuiteResult.allPassed;
    if (failedTests && requiredFunctions.length > 0) {
      const missingFns = requiredFunctions.filter((fn) => !usedFunctions.has(fn));
      if (missingFns.length > 0) {
        findings.push({
          ruleId: 'MISSING_REQUIRED_FUNCTION',
          severity: 'info',
          certainty: 'hint',
          title: t(locale, '本題建議練習的核心函數', 'Suggested core functions for this drill'),
          message: t(
            locale,
            `實務提示：本題核心訓練函數為 ${missingFns.join(', ')}，目前公式尚未使用。`,
            `Hint: this drill targets ${missingFns.join(', ')}, which are not yet used in your formula.`
          ),
          suggestion: t(
            locale,
            `下一步：試著改用 ${missingFns.join(' 與 ')} 重新組合公式，或點選「查看提示」看步驟拆解。`,
            `Next step: Try incorporating ${missingFns.join(' and ')}, or click "Show Hint" for a step-by-step clue.`
          ),
        });
      }
    }
  }

  // Rule 14: Runtime Excel error explanation from engine result
  const runtimeErrCode =
    evaluationResult?.errorCode ||
    testSuiteResult?.results?.find((r) => r.errorCode)?.errorCode ||
    null;

  if (runtimeErrCode && RUNTIME_ERROR_MESSAGES[runtimeErrCode]) {
    const [title, message, suggestion] = RUNTIME_ERROR_MESSAGES[runtimeErrCode][locale];
    findings.push({
      ruleId: 'RUNTIME_ERROR_DETAIL',
      severity: 'error',
      certainty: 'fact',
      title,
      message,
      suggestion,
    });
  }

  return findings;
}
