/**
 * Seed Question 3: Messy text cleaning, tier classification, currency formatting & concatenation.
 * Exercises TRIM, LEFT, IFS (or nested IF), TEXT, and CONCAT (or &).
 */
export const q003TextCleaningIfs = {
  id: 'q003-text-cleaning-ifs',
  slug: 'text-cleaning-tier-label',
  order: 3,
  difficulty: 'intermediate',
  category: 'text-logic',
  requiredFunctions: ['TRIM', 'LEFT', 'IFS', 'TEXT', 'CONCAT'],
  tags: ['TRIM', 'LEFT', 'IFS', 'TEXT', 'CONCAT', 'data-cleaning'],
  locales: {
    'zh-TW': {
      title: '髒資料清理與業績分級標籤自動產生',
      scenario:
        '你是台灣 B2B 軟體公司的業務特助。CRM 匯出的業務代號前後常帶有不規則空白（如 "  TP-042  "），主管希望在儀表板自動產出標準化摘要標籤，方便週報直接貼上。',
      prompt:
        '請在目標儲存格 C2 撰寫公式，將 A2 的業務代號與 B2 的成交金額轉換為 "[區碼]-[等級]: NT$千分位金額" 格式（例如 "TP-S級: NT$185,000"）。規則：1) 先以 TRIM 去除 A2 空白再取前 2 碼作為區碼；2) B2 >= 150000 為 "S級"、>= 80000 為 "A級"、其餘為 "B級"；3) 金額以 TEXT 格式化為 "#,##0"。',
      targetCell: 'C2',
      formulaBlocks: [
        '=CONCAT(',
        'LEFT(TRIM(A2),2)',
        '"-"',
        'IFS(',
        'B2>=150000,"S級"',
        'B2>=80000,"A級"',
        'TRUE,"B級"',
        '": NT$"',
        'TEXT(B2,"#,##0")',
        ',',
        ')',
      ],
      dataset: {
        sheetName: '業務週報匯出',
        headers: ['業務代號（原始）', '本月成交金額'],
        rows: [
          ['  TP-042  ', 185000],
          ['TC-108   ', 92500],
          ['   KH-009', 45000],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'zh-tier-s',
          label: '主測資：前後空白 + S 級 (>=150,000)',
          grid: {
            headers: ['業務代號（原始）', '本月成交金額'],
            rows: [['  TP-042  ', 185000]],
            startRow: 1,
          },
          expected: 'TP-S級: NT$185,000',
        },
        {
          id: 'zh-tier-a',
          label: '變動測資：尾端空白 + A 級 (>=80,000)',
          grid: {
            headers: ['業務代號（原始）', '本月成交金額'],
            rows: [['TC-108   ', 92500]],
            startRow: 1,
          },
          expected: 'TC-A級: NT$92,500',
        },
        {
          id: 'zh-tier-b',
          label: '變動測資：開頭空白 + B 級 (<80,000 預設分支)',
          grid: {
            headers: ['業務代號（原始）', '本月成交金額'],
            rows: [['   KH-009', 45000]],
            startRow: 1,
          },
          expected: 'KH-B級: NT$45,000',
        },
      ],
      hints: [
        '必須先執行 TRIM(A2) 再用 LEFT(..., 2)，否則前導空白會被當成前兩個字元。',
        'IFS 最後一組條件請寫成 TRUE, "B級" 作為預設分支；金額字串可用 TEXT(B2, "#,##0") 產生千分位逗號。',
      ],
      referenceSolution: {
        formula:
          '=CONCAT(LEFT(TRIM(A2),2), "-", IFS(B2>=150000,"S級", B2>=80000,"A級", TRUE,"B級"), ": NT$", TEXT(B2,"#,##0"))',
        alternativeFormulas: [
          '=LEFT(TRIM(A2),2)&"-"&IF(B2>=150000,"S級",IF(B2>=80000,"A級","B級"))&": NT$"&TEXT(B2,"#,##0")',
        ],
        explanation:
          '先用 LEFT(TRIM(A2), 2) 擷取乾淨的 2 碼區域代碼，再以 IFS 依門檻判定 S/A/B 級（以 TRUE 作為預設條件），搭配 TEXT(B2, "#,##0") 補上千分位逗號，最後由 CONCAT 串接成標準週報標籤。',
        versionCompatibility:
          'IFS 與 CONCAT 支援 Excel 2019 / 2021 / 365 與 Google Sheets；若需相容 Excel 2016 以下版本，可改用巢狀 IF 與 & 運算子（參考替代解）。',
      },
      commonMistakes: [
        {
          formula: '=CONCAT(LEFT(TRIM(A2),2), "-", IFS(B2>=150000,"S級", B2>=80000,"A級"), ": NT$", TEXT(B2,"#,##0"))',
          expectedRuleId: 'IFS_MISSING_FALLBACK',
        },
        {
          formula: '=CONCATENATE(LEFT(TRIM(A2),2), "-", TEXT(B2,"#,##0"))',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: '=CONCAT(LEFT(TRIM(A2),2)，"-"，TEXT(B2,"#,##0"))',
          expectedRuleId: 'FULLWIDTH_CHARACTERS',
        },
      ],
    },

    'en-US': {
      title: 'CRM Account Code Cleanup & ARR Tier Tagging',
      scenario:
        'You are a Customer Success Ops specialist cleaning a messy CRM export where Account Codes contain stray spaces (e.g., "  NA-901  "). Leadership wants a clean summary badge for executive slides.',
      prompt:
        'In target cell C2, transform Account Code (A2) and Annual ARR (B2) into "[REGION]-[TIER]: $ARR" (e.g., "NA-Enterprise: $120,000"). Rules: 1) TRIM A2 first, then take the first 2 characters with LEFT; 2) Tier via IFS: >=100000 -> "Enterprise", >=30000 -> "Growth", otherwise "Starter"; 3) Format B2 with TEXT as "$#,##0".',
      targetCell: 'C2',
      formulaBlocks: [
        '=CONCAT(',
        'LEFT(TRIM(A2),2)',
        '"-"',
        'IFS(',
        'B2>=100000,"Enterprise"',
        'B2>=30000,"Growth"',
        'TRUE,"Starter"',
        '": "',
        'TEXT(B2,"$#,##0")',
        ',',
        ')',
      ],
      dataset: {
        sheetName: 'CRM_Export',
        headers: ['Raw Account Code', 'Annual ARR (USD)'],
        rows: [
          ['  NA-901  ', 120000],
          ['EU-304   ', 48500],
          ['   AP-017', 12000],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'en-enterprise',
          label: 'Primary case: padded spaces + Enterprise (>=100,000)',
          grid: {
            headers: ['Raw Account Code', 'Annual ARR (USD)'],
            rows: [['  NA-901  ', 120000]],
            startRow: 1,
          },
          expected: 'NA-Enterprise: $120,000',
        },
        {
          id: 'en-growth',
          label: 'Edge case: trailing spaces + Growth (>=30,000)',
          grid: {
            headers: ['Raw Account Code', 'Annual ARR (USD)'],
            rows: [['EU-304   ', 48500]],
            startRow: 1,
          },
          expected: 'EU-Growth: $48,500',
        },
        {
          id: 'en-starter',
          label: 'Edge case: leading spaces + Starter (<30,000 fallback)',
          grid: {
            headers: ['Raw Account Code', 'Annual ARR (USD)'],
            rows: [['   AP-017', 12000]],
            startRow: 1,
          },
          expected: 'AP-Starter: $12,000',
        },
      ],
      hints: [
        'Always wrap A2 in TRIM() before calling LEFT(..., 2), otherwise leading spaces consume the first 2 characters.',
        'End your IFS() with TRUE, "Starter" to avoid #N/A on smaller accounts, and format currency using TEXT(B2, "$#,##0").',
      ],
      referenceSolution: {
        formula:
          '=CONCAT(LEFT(TRIM(A2),2), "-", IFS(B2>=100000,"Enterprise", B2>=30000,"Growth", TRUE,"Starter"), ": ", TEXT(B2,"$#,##0"))',
        alternativeFormulas: [
          '=LEFT(TRIM(A2),2)&"-"&IF(B2>=100000,"Enterprise",IF(B2>=30000,"Growth","Starter"))&": "&TEXT(B2,"$#,##0")',
        ],
        explanation:
          'LEFT(TRIM(A2), 2) extracts the clean 2-letter region prefix, IFS classifies ARR tiers with a TRUE fallback, TEXT(B2, "$#,##0") formats currency with commas, and CONCAT joins all parts.',
        versionCompatibility:
          'IFS and CONCAT require Excel 2019+, Excel 365, or Google Sheets. For Excel 2016 and earlier, use nested IF with the & concatenation operator (shown in the alternative formula).',
      },
      commonMistakes: [
        {
          formula: '=CONCAT(LEFT(TRIM(A2),2), "-", IFS(B2>=100000,"Enterprise", B2>=30000,"Growth"), ": ", TEXT(B2,"$#,##0"))',
          expectedRuleId: 'IFS_MISSING_FALLBACK',
        },
        {
          formula: '=TEXTJOIN("-", TRUE, LEFT(TRIM(A2),2), TEXT(B2,"$#,##0"))',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: '=CONCAT(LEFT(TRIM(A2),2), "-", TEXT(B2,"$#,##0")',
          expectedRuleId: 'UNBALANCED_PARENTHESES',
        },
      ],
    },
  },
};
