/**
 * Seed Question 6: Composite SKU / Employee ID parsing using MID and RIGHT.
 * Deliberately uses variable-length middle segments and clean strings (no TRIM repetition)
 * so both MID (fixed left offset) and RIGHT (trailing length) are genuinely required.
 */
export const q006MidRightSku = {
  id: 'q006-mid-right-sku',
  slug: 'mid-right-sku-extraction',
  order: 6,
  difficulty: 'intermediate',
  category: 'text-logic',
  requiredFunctions: ['MID', 'RIGHT'],
  tags: ['MID', 'RIGHT', 'text', 'sku', 'operations'],
  locales: {
    'zh-TW': {
      title: '從混合料號擷取倉別代碼與末四碼序號',
      scenario:
        '你是台灣電子零組件廠「瑞禾工業」的倉管分析師。ERP 混合料號採用「年份(4)-倉別(2)-儲位(2~3碼)-流水號(4)」規則（例如 "2026-TP-A1-0482" 或 "2026-TC-B12-0915"），盤點條碼只需要「倉別-流水號」精簡代號。',
      prompt:
        '請在目標儲存格 C2 撰寫公式，使用 MID 從 A2 第 6 個字元起擷取 2 碼倉別代碼，並使用 RIGHT 擷取末 4 碼流水號，中間以連字號 "-" 串接（例如 "TP-0482"）。注意儲位長度可能為 2 或 3 碼，因此末四碼必須從右側擷取。',
      targetCell: 'C2',
      formulaBlocks: ['=MID(', 'A2', '6', '2', '&"-"&', 'RIGHT(', '4', ',', ')'],
      dataset: {
        sheetName: '倉儲料號主檔',
        headers: ['完整料號', '品項分類'],
        rows: [
          ['2026-TP-A1-0482', '電源模組'],
          ['2026-TC-B12-0915', '感測元件'],
          ['2027-KH-C8-1204', '散熱風扇'],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'zh-main',
          label: '主測資：2 碼儲位（2026-TP-A1-0482 -> TP-0482）',
          grid: {
            headers: ['完整料號', '品項分類'],
            rows: [['2026-TP-A1-0482', '電源模組']],
            startRow: 1,
          },
          expected: 'TP-0482',
        },
        {
          id: 'zh-var-shelf',
          label: '變動測資：3 碼儲位（2026-TC-B12-0915 -> TC-0915，驗證 RIGHT 動態抓尾碼）',
          grid: {
            headers: ['完整料號', '品項分類'],
            rows: [['2026-TC-B12-0915', '感測元件']],
            startRow: 1,
          },
          expected: 'TC-0915',
        },
        {
          id: 'zh-south',
          label: '變動測資：高雄倉新年度料號（2027-KH-C8-1204 -> KH-1204）',
          grid: {
            headers: ['完整料號', '品項分類'],
            rows: [['2027-KH-C8-1204', '散熱風扇']],
            startRow: 1,
          },
          expected: 'KH-1204',
        },
      ],
      hints: [
        '觀察 "2026-TP-A1-0482"：前 4 碼是年份、第 5 碼是 "-"，因此倉別代碼從第 6 碼開始、長度 2，寫成 MID(A2, 6, 2)。',
        '因為中間儲位長度不固定（A1 為 2 碼、B12 為 3 碼），流水號請改用 RIGHT(A2, 4) 從右邊穩定抓出最後 4 碼，再用 & "-" &（或 CONCAT）串接。',
      ],
      referenceSolution: {
        formula: '=MID(A2, 6, 2) & "-" & RIGHT(A2, 4)',
        alternativeFormulas: [
          '=CONCAT(MID(A2, 6, 2), "-", RIGHT(A2, 4))',
        ],
        explanation:
          'MID(A2, 6, 2) 固定從第 6 個字元取出 2 碼倉別代碼，RIGHT(A2, 4) 不受中間儲位長度（2 碼或 3 碼）影響，穩定擷取最後 4 碼流水號，再以 & "-" & 串接成標準盤點代號。',
        versionCompatibility:
          'MID、RIGHT 與 & 文字串接運算子相容於所有版本的 Excel（含 2007–365）與 Google Sheets；若偏好函數寫法亦可在 Excel 2019+ / Google Sheets 改用 CONCAT。',
      },
      commonMistakes: [
        {
          formula: '=CONCATENATE(MID(A2, 6, 2), "-", RIGHT(A2, 4))',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: '=MID(A2, 6, 2) & "-" & RIGHT(A2, 4',
          expectedRuleId: 'UNBALANCED_PARENTHESES',
        },
        {
          formula: '="TP-0482"',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },

    'en-US': {
      title: 'Extract Region Code & Serial from Employee ID',
      scenario:
        'You are an HRIS analyst at Ridgeway Logistics preparing badge codes for a payroll migration. Each composite Employee ID follows the pattern EMP-[2-letter Region]-[2–3 letter Dept]-[4-digit Serial] (e.g., "EMP-NY-OPS-4821" or "EMP-TX-IT-0395"), and the new payroll system needs a compact "[Region]-[Serial]" key.',
      prompt:
        'In target cell C2, use MID to extract the 2-letter Region code starting at position 5 of A2, and RIGHT to extract the trailing 4-digit Serial, joining them with "-" (e.g., "NY-4821"). Because department codes vary between 2 and 3 letters, always extract the serial from the right.',
      targetCell: 'C2',
      formulaBlocks: ['=MID(', 'A2', '5', '2', '&"-"&', 'RIGHT(', '4', ',', ')'],
      dataset: {
        sheetName: 'Employee_Badges',
        headers: ['Composite Employee ID', 'Department'],
        rows: [
          ['EMP-NY-OPS-4821', 'Operations'],
          ['EMP-TX-IT-0395', 'Information Technology'],
          ['EMP-CA-FIN-7740', 'Finance'],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'en-main',
          label: 'Primary case: 3-letter dept (EMP-NY-OPS-4821 -> NY-4821)',
          grid: {
            headers: ['Composite Employee ID', 'Department'],
            rows: [['EMP-NY-OPS-4821', 'Operations']],
            startRow: 1,
          },
          expected: 'NY-4821',
        },
        {
          id: 'en-short-dept',
          label: 'Edge case: 2-letter dept (EMP-TX-IT-0395 -> TX-0395, validates RIGHT)',
          grid: {
            headers: ['Composite Employee ID', 'Department'],
            rows: [['EMP-TX-IT-0395', 'Information Technology']],
            startRow: 1,
          },
          expected: 'TX-0395',
        },
        {
          id: 'en-west',
          label: 'Edge case: West region finance badge (EMP-CA-FIN-7740 -> CA-7740)',
          grid: {
            headers: ['Composite Employee ID', 'Department'],
            rows: [['EMP-CA-FIN-7740', 'Finance']],
            startRow: 1,
          },
          expected: 'CA-7740',
        },
      ],
      hints: [
        'In "EMP-NY-OPS-4821", "EMP-" occupies positions 1–4, so the 2-letter Region code starts at position 5: MID(A2, 5, 2).',
        'Because department codes vary in length ("OPS" vs "IT"), use RIGHT(A2, 4) to reliably capture the last 4 digits, then join with & "-" &.',
      ],
      referenceSolution: {
        formula: '=MID(A2, 5, 2) & "-" & RIGHT(A2, 4)',
        alternativeFormulas: [
          '=CONCAT(MID(A2, 5, 2), "-", RIGHT(A2, 4))',
        ],
        explanation:
          'MID(A2, 5, 2) extracts the 2-letter Region code immediately after "EMP-", while RIGHT(A2, 4) pulls the last 4 digits regardless of whether the department segment has 2 or 3 letters. Joining them with & "-" & yields the compact payroll key.',
        versionCompatibility:
          'MID, RIGHT, and the & concatenation operator work in every version of Excel (2007–365) and Google Sheets. CONCAT is also supported as an alternative in Excel 2019+ and Google Sheets.',
      },
      commonMistakes: [
        {
          formula: '=TEXTJOIN("-", TRUE, MID(A2, 5, 2), RIGHT(A2, 4))',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: '=MID(A2, 5, 2) & "-" & RIGHT(A2, 4',
          expectedRuleId: 'UNBALANCED_PARENTHESES',
        },
        {
          formula: '="NY-4821"',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },
  },
};
