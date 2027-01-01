import { WHITELISTED_FUNCTIONS, WHITELIST_SET } from '../engine/FormulaEngineAdapter.js';
import { parseFormula, walkAst } from '../engine/parser.js';
import { FormulaSyntaxError } from '../engine/errors.js';

const FULLWIDTH_REGEX = /[＝（），「」“”‘’；：]/g;

/** Common non-whitelisted Excel functions mapped to FxDrill 14-function alternatives */
const FUNCTION_ALTERNATIVES = Object.freeze({
  XLOOKUP: {
    'zh-TW': '本引擎白名單未開放 XLOOKUP，請改用 INDEX + MATCH（或 VLOOKUP）實現跨版本相容查表。',
    'en-US': 'XLOOKUP is outside the 14-function whitelist. Use INDEX + MATCH (or VLOOKUP) for cross-version compatibility.',
  },
  SUMIF: {
    'zh-TW': '請改用白名單中的 SUMIFS（注意：SUMIFS 的加總範圍在第一個參數！）。',
    'en-US': 'Use SUMIFS from the whitelist instead (remember: sum_range comes FIRST in SUMIFS).',
  },
  COUNTIF: {
    'zh-TW': '請改用白名單中的 COUNTIFS，單條件同樣完全支援。',
    'en-US': 'Use COUNTIFS from the whitelist — it supports single-criteria counts as well.',
  },
  CONCATENATE: {
    'zh-TW': '請改用白名單中的 CONCAT 或串接運算子 &。',
    'en-US': 'Use CONCAT from the whitelist or the & concatenation operator instead.',
  },
  TEXTJOIN: {
    'zh-TW': '本引擎白名單未開放 TEXTJOIN，請改用 CONCAT 或 & 手動串接分隔符。',
    'en-US': 'TEXTJOIN is outside the whitelist. Use CONCAT or the & operator with explicit delimiters.',
  },
  IFERROR: {
    'zh-TW': '本引擎白名單未開放 IFERROR，請先確認查找條件正確，或改用 IF / IFS 處理邊界情況。',
    'en-US': 'IFERROR is outside the whitelist. Verify your lookup/bounds or guard edge cases with IF / IFS.',
  },
});

const RUNTIME_ERROR_MESSAGES = Object.freeze({
  '#DIV/0!': {
    'zh-TW': ['除以零錯誤 (#DIV/0!)', '公式中的分母為 0 或參照到了空白儲存格。', '可用 IF(分母=0, 0, ...) 先行防護。'],
    'en-US': ['Division by Zero (#DIV/0!)', 'The denominator evaluated to 0 or an empty cell.', 'Guard with IF(denominator=0, 0, ...).'],
  },
  '#N/A': {
    'zh-TW': ['查無對應值 (#N/A)', 'VLOOKUP / MATCH 找不到完全符合的目標，或 IFS 所有條件皆為 FALSE。', '請檢查查找值是否有多餘空白（可用 TRIM）、比對模式是否為 0/FALSE，或為 IFS 加上最後一組 TRUE 保底分支。'],
    'en-US': ['Value Not Available (#N/A)', 'VLOOKUP / MATCH found no matching entry, or no IFS condition was TRUE.', 'Check for trailing spaces (try TRIM), verify exact match (0/FALSE), or add a final TRUE fallback in IFS.'],
  },
  '#VALUE!': {
    'zh-TW': ['型別或範圍維度錯誤 (#VALUE!)', '函數收到不正確的資料型別、參數數量，或 SUMIFS/COUNTIFS 各範圍大小不一致。', '請核對每個參數的順序與範圍起訖列是否完全對齊。'],
    'en-US': ['Value / Dimension Error (#VALUE!)', 'A function received an invalid type, wrong argument count, or mismatched range sizes in SUMIFS/COUNTIFS.', 'Verify parameter order and ensure all criteria ranges share identical row/column bounds.'],
  },
  '#REF!': {
    'zh-TW': ['無效參照 (#REF!)', 'VLOOKUP 的回傳欄數或 INDEX 的列/欄索引超出所選表格範圍。', '請確認欄數索引介於 1 與表格總欄數之間。'],
    'en-US': ['Invalid Reference (#REF!)', 'VLOOKUP col_index_num or INDEX row/column exceeds the target range dimensions.', 'Ensure the index is between 1 and the total rows/columns in the selected range.'],
  },
  '#NAME?': {
    'zh-TW': ['無法辨識的名稱 (#NAME?)', '函數名稱拼寫錯誤、不在 14 個核心白名單內，或文字條件忘記加上英文雙引號 ""。', '請確認文字條件（例如 "台北"）已用半形雙引號包覆。'],
    'en-US': ['Unrecognized Name (#NAME?)', 'Misspelled function name, function outside the 14-function whitelist, or unquoted text criteria.', 'Wrap literal text criteria in straight double quotes (e.g. "North").'],
  },
  '#NUM!': {
    'zh-TW': ['數值溢出或無效 (#NUM!)', '數值運算超出有效範圍。', '請檢查次方或數值參數是否合理。'],
    'en-US': ['Numeric Error (#NUM!)', 'A numeric calculation overflowed or received an invalid numeric argument.', 'Check exponents and numeric inputs.'],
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
      message: t(locale, '請輸入以 "=" 開頭的 Excel 公式。', 'Enter an Excel formula starting with "=".'),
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
        `確定事實：公式包含全形符號（${uniqueFw}），Excel 僅接受半形運算子、逗號、括號與雙引號。`,
        `Verified fact: formula contains full-width characters (${uniqueFw}). Excel requires ASCII half-width symbols.`
      ),
      suggestion: t(
        locale,
        '請切換至英文輸入法並將全形符號改為 = ( ) , "。',
        'Replace full-width symbols with standard ASCII = ( ) , ".'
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
        '確定事實：所有 Excel 公式必須以等號 "=" 開頭，否則只會被當成純文字。',
        'Verified fact: Excel formulas must begin with "=", otherwise Excel treats the input as plain text.'
      ),
      suggestion: t(locale, `請改為 =${trimmed}`, `Try starting with =${trimmed}`),
    });
  }

  // Rule 4: Quick string/paren check
  const parenCheck = checkParenBalance(trimmed);
  if (parenCheck.unclosedString) {
    findings.push({
      ruleId: 'UNCLOSED_STRING',
      severity: 'error',
      certainty: 'fact',
      title: t(locale, '雙引號字串未閉合', 'Unclosed string literal'),
      message: t(
        locale,
        '確定事實：公式中有未配對的英文雙引號 "。',
        'Verified fact: there is an unmatched double quote (") in your formula.'
      ),
      suggestion: t(
        locale,
        '請檢查每個文字條件前後是否皆有成對的 " 符號。',
        'Ensure every text literal is wrapped in matching straight double quotes.'
      ),
    });
  } else if (!parenCheck.balanced) {
    findings.push({
      ruleId: 'UNBALANCED_PARENTHESES',
      severity: 'error',
      certainty: 'fact',
      title: t(locale, '括號左右不平衡', 'Unbalanced parentheses'),
      message:
        parenCheck.kind === 'extra_close'
          ? t(locale, '確定事實：出現多餘的右括號 ")"。', 'Verified fact: there is an extra closing parenthesis ")".')
          : t(
              locale,
              `確定事實：缺少 ${parenCheck.missing} 個右括號 ")"。`,
              `Verified fact: missing ${parenCheck.missing} closing parenthesis ")".`
            ),
      suggestion: t(
        locale,
        '由內而外逐一檢查每個函數的 ( 與 ) 是否成對閉合。',
        'Check each nested function from inside out to match every "(" with ")".'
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
          title: t(locale, '公式語法錯誤', 'Formula syntax error'),
          message: t(
            locale,
            `確定事實：解析公式時發生語法錯誤（位置 ${err.position}）：${err.message}`,
            `Verified fact: syntax error at position ${err.position}: ${err.message}`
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
          title: t(locale, `函數 ${fnName} 不在核心白名單內`, `Function ${fnName} is not in the whitelist`),
          message:
            customHint ||
            t(
              locale,
              `確定事實：${fnName} 不屬於 FxDrill 支援的 14 個核心函數（${WHITELISTED_FUNCTIONS.join(', ')}）。`,
              `Verified fact: ${fnName} is outside the 14 supported FxDrill functions (${WHITELISTED_FUNCTIONS.join(', ')}).`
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
            title: t(locale, 'VLOOKUP 省略第 4 參數（近似比對陷阱）', 'VLOOKUP missing 4th argument (approximate match trap)'),
            message: t(
              locale,
              '確定事實：VLOOKUP 省略第 4 參數時會預設為 TRUE（近似比對），資料未遞增排序時容易回傳錯誤列。',
              'Verified fact: omitting VLOOKUP’s 4th argument defaults to TRUE (approximate match), which returns wrong rows on unsorted tables.'
            ),
            suggestion: t(
              locale,
              '精準查表請明確補上 FALSE 或 0，例如 VLOOKUP(lookup, table, col, FALSE)。',
              'Pass FALSE or 0 for exact lookup: VLOOKUP(lookup, table, col, FALSE).'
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
              title: t(locale, 'VLOOKUP 回傳欄數超出範圍', 'VLOOKUP col_index_num out of bounds'),
              message: t(
                locale,
                `確定事實：第 3 參數欄數索引為 ${colIdxNode.value}，但所選表格僅有 ${tableDims ? tableDims.cols : '?'} 欄。`,
                `Verified fact: col_index_num is ${colIdxNode.value}, outside the table width (${tableDims ? tableDims.cols : '?'} columns).`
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
          title: t(locale, 'MATCH 省略第 3 參數（預設近似比對）', 'MATCH missing 3rd argument (defaults to approximate match)'),
          message: t(
            locale,
            '確定事實：MATCH 省略第 3 參數時預設為 1（遞增近似比對），精準查找必須明確傳入 0。',
            'Verified fact: MATCH defaults to match_type 1 (ascending approximate match) when omitted. Pass 0 for exact match.'
          ),
          suggestion: t(locale, '請改為 MATCH(lookup_value, lookup_array, 0)。', 'Use MATCH(lookup_value, lookup_array, 0).'),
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
              title: t(locale, '疑似誤用 SUMIF 的參數順序', 'Suspected SUMIF argument order used in SUMIFS'),
              message: t(
                locale,
                '確定事實：SUMIFS 的「加總範圍」必須放在第 1 個參數，而非最後一個參數。',
                'Verified fact: in SUMIFS, sum_range MUST be the 1st argument (unlike SUMIF where it is last).'
              ),
              suggestion: t(
                locale,
                '請調整為 SUMIFS(加總範圍, 條件範圍1, 條件1)。',
                'Reorder to SUMIFS(sum_range, criteria_range1, criteria1).'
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
                  title: t(locale, 'SUMIFS 範圍大小不一致', 'SUMIFS range dimensions mismatch'),
                  message: t(
                    locale,
                    `確定事實：加總範圍為 ${sumDims.rows}×${sumDims.cols}，但第 ${i + 1} 參數條件範圍為 ${cDims.rows}×${cDims.cols}，兩者必須完全相同。`,
                    `Verified fact: sum_range is ${sumDims.rows}x${sumDims.cols}, but criteria_range at arg ${i + 1} is ${cDims.rows}x${cDims.cols}.`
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
            title: t(locale, 'COUNTIFS 參數必須成對出現', 'COUNTIFS arguments must be in pairs'),
            message: t(
              locale,
              `確定事實：COUNTIFS 需要偶數個參數 (條件範圍, 條件)，目前有 ${node.args.length} 個。`,
              `Verified fact: COUNTIFS requires (criteria_range, criteria) pairs; received ${node.args.length} arguments.`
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
                    `確定事實：第 1 個條件範圍為 ${baseDims.rows}×${baseDims.cols}，但後續範圍為 ${dims.rows}×${dims.cols}。`,
                    `Verified fact: criteria ranges must have identical dimensions (${baseDims.rows}x${baseDims.cols} vs ${dims.rows}x${dims.cols}).`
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
            title: t(locale, 'IFS 參數必須為偶數個（條件與結果成對）', 'IFS requires even number of arguments'),
            message: t(
              locale,
              `確定事實：IFS 每個條件都必須緊接一個對應結果，目前共有 ${node.args.length} 個參數。`,
              `Verified fact: IFS expects (condition, value) pairs; received ${node.args.length} arguments.`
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
              title: t(locale, '建議為 IFS 加上 TRUE 保底分支', 'Consider adding a TRUE fallback branch to IFS'),
              message: t(
                locale,
                '實務提示：若所有條件皆不成立，IFS 會回傳 #N/A；在最後加上 TRUE, "預設值" 可避免漏接邊界情境。',
                'Best practice: IFS returns #N/A if no condition matches. Add a trailing TRUE, "default" branch to handle fallback cases.'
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
        title: t(locale, '未參照任何表格儲存格（疑似硬寫常數）', 'No cell reference detected (hardcoded answer)'),
        message: t(
          locale,
          '確定事實：你的公式未參照任何儲存格或範圍，當測資數值變動時將無法動態更新。',
          'Verified fact: your formula references no cells or ranges, so it cannot adapt to dynamic test cases.'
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
            `提示：本題核心訓練函數為 ${missingFns.join(', ')}，可思考如何運用它們簡化公式。`,
            `Hint: this drill targets ${missingFns.join(', ')}. Consider using them for a clean solution.`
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
