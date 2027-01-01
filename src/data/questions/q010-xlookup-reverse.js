/**
 * Seed Question 10: Modern reverse lookup with custom fallback using XLOOKUP.
 * Return column sits to the LEFT of lookup column (where VLOOKUP fails), and missing keys
 * rely on XLOOKUP's 4th [if_not_found] argument. Layer 3 includes legacy Excel INDEX + MATCH.
 */
export const q010XlookupReverse = {
  id: 'q010-xlookup-reverse',
  slug: 'xlookup-reverse-custom-fallback',
  order: 10,
  difficulty: 'intermediate',
  category: 'lookup',
  requiredFunctions: ['XLOOKUP'],
  tags: ['XLOOKUP', 'reverse-lookup', 'error-handling', 'modern-excel'],
  locales: {
    'zh-TW': {
      title: '現代反向查表：用 XLOOKUP 往左查負責人並自訂查無提示',
      scenario:
        '你是台灣軟體顧問公司「雲帆系統」的專案管理師。公司專案總表的「負責窗口」排在 A 欄，而「專案編號」排在右側的 C 欄，傳統 VLOOKUP 無法往左查表；主管希望改用現代化的 XLOOKUP，在查無專案編號時直接顯示友善提示。',
      prompt:
        '查詢目標的專案編號放在儲存格 F2。請在目標儲存格 G2 使用 XLOOKUP，在 C2:C7 中精準比對專案編號並往左回傳 A2:A7 的「負責窗口」；若查無對應編號，請利用第 4 參數直接回傳 "查無專案"。',
      targetCell: 'G2',
      formulaBlocks: [
        '=XLOOKUP(',
        'F2',
        'C2:C7',
        'A2:A7',
        '"查無專案"',
        ',',
        ')',
      ],
      dataset: {
        sheetName: '專案負責總表',
        headers: ['負責窗口', '客戶產業', '專案編號', '合約金額'],
        rows: [
          ['林志明', '半導體製造', 'PRJ-508', 1850000],
          ['王淑芬', '金融保險', 'PRJ-214', 2400000],
          ['陳冠宇', '零售電商', 'PRJ-631', 960000],
          ['張雅婷', '生技醫療', 'PRJ-109', 1520000],
          ['劉建宏', '智慧物流', 'PRJ-422', 1380000],
          ['許佳玲', '綠能光電', 'PRJ-375', 2100000],
        ],
        startRow: 1,
        extraCells: {
          F1: '查詢專案編號',
          F2: 'PRJ-631',
        },
      },
      testCases: [
        {
          id: 'zh-main',
          label: '主測資：依 PRJ-631 往左查出負責窗口「陳冠宇」',
          grid: {
            headers: ['負責窗口', '客戶產業', '專案編號', '合約金額'],
            rows: [
              ['林志明', '半導體製造', 'PRJ-508', 1850000],
              ['王淑芬', '金融保險', 'PRJ-214', 2400000],
              ['陳冠宇', '零售電商', 'PRJ-631', 960000],
              ['張雅婷', '生技醫療', 'PRJ-109', 1520000],
              ['劉建宏', '智慧物流', 'PRJ-422', 1380000],
              ['許佳玲', '綠能光電', 'PRJ-375', 2100000],
            ],
            startRow: 1,
            extraCells: { F1: '查詢專案編號', F2: 'PRJ-631' },
          },
          expected: '陳冠宇',
        },
        {
          id: 'zh-not-found',
          label: '變動測資：查詢不存在的 PRJ-999，由第 4 參數回傳 "查無專案"',
          grid: {
            headers: ['負責窗口', '客戶產業', '專案編號', '合約金額'],
            rows: [
              ['林志明', '半導體製造', 'PRJ-508', 1850000],
              ['王淑芬', '金融保險', 'PRJ-214', 2400000],
              ['陳冠宇', '零售電商', 'PRJ-631', 960000],
              ['張雅婷', '生技醫療', 'PRJ-109', 1520000],
              ['劉建宏', '智慧物流', 'PRJ-422', 1380000],
              ['許佳玲', '綠能光電', 'PRJ-375', 2100000],
            ],
            startRow: 1,
            extraCells: { F1: '查詢專案編號', F2: 'PRJ-999' },
          },
          expected: '查無專案',
        },
        {
          id: 'zh-reordered',
          label: '變動測資：重排專案列順序後查詢 PRJ-109，回傳「張雅婷」',
          grid: {
            headers: ['負責窗口', '客戶產業', '專案編號', '合約金額'],
            rows: [
              ['許佳玲', '綠能光電', 'PRJ-375', 2100000],
              ['張雅婷', '生技醫療', 'PRJ-109', 1520000],
              ['劉建宏', '智慧物流', 'PRJ-422', 1380000],
              ['林志明', '半導體製造', 'PRJ-508', 1850000],
              ['陳冠宇', '零售電商', 'PRJ-631', 960000],
              ['王淑芬', '金融保險', 'PRJ-214', 2400000],
            ],
            startRow: 1,
            extraCells: { F1: '查詢專案編號', F2: 'PRJ-109' },
          },
          expected: '張雅婷',
        },
      ],
      hints: [
        'XLOOKUP 語法為 XLOOKUP(查詢值, 查詢範圍, 回傳範圍, [找不到時顯示])，預設即為完全比對，不需再像 VLOOKUP 補寫 FALSE。',
        '查詢範圍填專案編號所在的 C2:C7，回傳範圍填左側負責窗口所在的 A2:A7，第 4 參數填入 "查無專案"。',
      ],
      referenceSolution: {
        formula: '=XLOOKUP(F2, C2:C7, A2:A7, "查無專案")',
        alternativeFormulas: [
          '=IFERROR(INDEX(A2:A7, MATCH(F2, C2:C7, 0)), "查無專案")',
          '=XLOOKUP(F2, $C$2:$C$7, $A$2:$A$7, "查無專案", 0)',
        ],
        explanation:
          'XLOOKUP(F2, C2:C7, A2:A7, "查無專案") 先在 C2:C7 中精準尋找 F2 的專案編號，直接回傳同一列左側 A2:A7 的負責窗口；若找不到項目，則由內建第 4 參數直接回傳 "查無專案"，不必額外再包一層 IFERROR。',
        versionCompatibility:
          'XLOOKUP 僅支援 Excel 365、Excel 2021 以上版本與 Google Sheets；若檔案需交給使用 Excel 2016 或 Excel 2019 的同事開啟，將會出現 #NAME? 錯誤，請改用舊版完全相容的替代解法：=IFERROR(INDEX(A2:A7, MATCH(F2, C2:C7, 0)), "查無專案")。',
      },
      commonMistakes: [
        {
          formula: '=XLOOKUP(F2, C2:C6, A2:A7, "查無專案")',
          expectedRuleId: 'XLOOKUP_RANGE_MISMATCH',
        },
        {
          formula: '=XLOOKUP(F2, C2:C7)',
          expectedRuleId: 'XLOOKUP_INVALID_ARGS',
        },
        {
          formula: '=XLOOKUP(F2, C2:C7, A2:A7, "查無專案", 9)',
          expectedRuleId: 'XLOOKUP_INVALID_MATCH_MODE',
        },
      ],
    },

    'en-US': {
      title: 'Modern Reverse Lookup with XLOOKUP & Custom Fallback',
      scenario:
        'You are a Revenue Operations analyst at Beacon Cloud. In the enterprise contracts sheet, Account Owner sits in column A while Contract ID sits to its right in column C, making VLOOKUP unusable. Your team wants a clean XLOOKUP formula that returns a custom message whenever a contract ID is missing.',
      prompt:
        'The target Contract ID is in cell F2. In target cell G2, use XLOOKUP to search C2:C7 and return the matching Account Owner from A2:A7; if the contract ID is not found, return "Unassigned" via XLOOKUP’s 4th argument.',
      targetCell: 'G2',
      formulaBlocks: [
        '=XLOOKUP(',
        'F2',
        'C2:C7',
        'A2:A7',
        '"Unassigned"',
        ',',
        ')',
      ],
      dataset: {
        sheetName: 'Enterprise_Contracts',
        headers: ['Account Owner', 'Segment', 'Contract ID', 'Annual ACV'],
        rows: [
          ['Maya Patel', 'Enterprise', 'CTR-710', 148000],
          ['Liam Brooks', 'Mid-Market', 'CTR-245', 62000],
          ['Hannah Kim', 'Enterprise', 'CTR-582', 215000],
          ['Noah Garcia', 'SMB', 'CTR-119', 28000],
          ['Chloe Bennett', 'Mid-Market', 'CTR-403', 84000],
          ['Ethan Ross', 'Enterprise', 'CTR-866', 175000],
        ],
        startRow: 1,
        extraCells: {
          F1: 'Lookup Contract',
          F2: 'CTR-582',
        },
      },
      testCases: [
        {
          id: 'en-main',
          label: 'Primary case: reverse-lookup CTR-582 -> "Hannah Kim"',
          grid: {
            headers: ['Account Owner', 'Segment', 'Contract ID', 'Annual ACV'],
            rows: [
              ['Maya Patel', 'Enterprise', 'CTR-710', 148000],
              ['Liam Brooks', 'Mid-Market', 'CTR-245', 62000],
              ['Hannah Kim', 'Enterprise', 'CTR-582', 215000],
              ['Noah Garcia', 'SMB', 'CTR-119', 28000],
              ['Chloe Bennett', 'Mid-Market', 'CTR-403', 84000],
              ['Ethan Ross', 'Enterprise', 'CTR-866', 175000],
            ],
            startRow: 1,
            extraCells: { F1: 'Lookup Contract', F2: 'CTR-582' },
          },
          expected: 'Hannah Kim',
        },
        {
          id: 'en-not-found',
          label: 'Missing key case: unknown CTR-000 -> "Unassigned"',
          grid: {
            headers: ['Account Owner', 'Segment', 'Contract ID', 'Annual ACV'],
            rows: [
              ['Maya Patel', 'Enterprise', 'CTR-710', 148000],
              ['Liam Brooks', 'Mid-Market', 'CTR-245', 62000],
              ['Hannah Kim', 'Enterprise', 'CTR-582', 215000],
              ['Noah Garcia', 'SMB', 'CTR-119', 28000],
              ['Chloe Bennett', 'Mid-Market', 'CTR-403', 84000],
              ['Ethan Ross', 'Enterprise', 'CTR-866', 175000],
            ],
            startRow: 1,
            extraCells: { F1: 'Lookup Contract', F2: 'CTR-000' },
          },
          expected: 'Unassigned',
        },
        {
          id: 'en-reordered',
          label: 'Shuffled rows: reverse-lookup CTR-403 -> "Chloe Bennett"',
          grid: {
            headers: ['Account Owner', 'Segment', 'Contract ID', 'Annual ACV'],
            rows: [
              ['Ethan Ross', 'Enterprise', 'CTR-866', 175000],
              ['Chloe Bennett', 'Mid-Market', 'CTR-403', 84000],
              ['Noah Garcia', 'SMB', 'CTR-119', 28000],
              ['Maya Patel', 'Enterprise', 'CTR-710', 148000],
              ['Hannah Kim', 'Enterprise', 'CTR-582', 215000],
              ['Liam Brooks', 'Mid-Market', 'CTR-245', 62000],
            ],
            startRow: 1,
            extraCells: { F1: 'Lookup Contract', F2: 'CTR-403' },
          },
          expected: 'Chloe Bennett',
        },
      ],
      hints: [
        'XLOOKUP syntax is XLOOKUP(lookup_value, lookup_array, return_array, [if_not_found]). Exact match is the default.',
        'Search Contract IDs in C2:C7, return Account Owners from A2:A7, and pass "Unassigned" as the 4th argument.',
      ],
      referenceSolution: {
        formula: '=XLOOKUP(F2, C2:C7, A2:A7, "Unassigned")',
        alternativeFormulas: [
          '=IFERROR(INDEX(A2:A7, MATCH(F2, C2:C7, 0)), "Unassigned")',
          '=XLOOKUP(F2, $C$2:$C$7, $A$2:$A$7, "Unassigned", 0)',
        ],
        explanation:
          'XLOOKUP searches C2:C7 for an exact match to F2 and looks leftward to return the matching Account Owner from A2:A7. Its built-in 4th argument returns "Unassigned" whenever a contract ID is not found.',
        versionCompatibility:
          'XLOOKUP requires Excel 365, Excel 2021+, or Google Sheets. When sharing workbooks with Excel 2016 or Excel 2019 users (where XLOOKUP produces #NAME?), use the legacy INDEX + MATCH equivalent: =IFERROR(INDEX(A2:A7, MATCH(F2, C2:C7, 0)), "Unassigned").',
      },
      commonMistakes: [
        {
          formula: '=XLOOKUP(F2, C2:C6, A2:A7, "Unassigned")',
          expectedRuleId: 'XLOOKUP_RANGE_MISMATCH',
        },
        {
          formula: '=XLOOKUP(F2, C2:C7)',
          expectedRuleId: 'XLOOKUP_INVALID_ARGS',
        },
        {
          formula: '=XLOOKUP(F2, C2:C7, A2:A7, "Unassigned", 5)',
          expectedRuleId: 'XLOOKUP_INVALID_MATCH_MODE',
        },
      ],
    },
  },
};
