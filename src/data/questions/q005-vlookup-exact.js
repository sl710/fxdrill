/**
 * Seed Question 5: Exact price / tax rate lookup using VLOOKUP.
 * Deliberately uses unsorted lookup keys so omitting the 4th argument (FALSE/0) fails both
 * at runtime and in Layer 1 static checks.
 */
export const q005VlookupExact = {
  id: 'q005-vlookup-exact',
  slug: 'vlookup-exact-price-table',
  order: 5,
  difficulty: 'beginner',
  category: 'lookup',
  requiredFunctions: ['VLOOKUP'],
  tags: ['VLOOKUP', 'exact-match', 'pricing', 'finance'],
  locales: {
    'zh-TW': {
      title: '未排序價目表精準查價（VLOOKUP 完全比對）',
      scenario:
        '你是台灣商務設備代理商「捷達商務」的報價專員。公司價目表是依熱門程度排列，並未按商品編號遞增排序；若使用 VLOOKUP 卻漏填第 4 參數（FALSE 或 0），將會誤觸近似比對並帶出錯誤單價。',
      prompt:
        '查詢目標的商品編號放在儲存格 F2。請在目標儲存格 G2 使用 VLOOKUP，從價目表範圍 A2:D7 中精準查出對應的第 3 欄「未稅單價」（第 4 參數務必填 FALSE 或 0）。',
      targetCell: 'G2',
      formulaBlocks: ['=VLOOKUP(', 'F2', 'A2:D7', '3', 'FALSE', ',', ')'],
      dataset: {
        sheetName: '商務設備價目表',
        headers: ['商品編號', '品名規格', '未稅單價', '保固月數'],
        rows: [
          ['EQ-410', '無線簡報筆', 1280, 12],
          ['EQ-105', 'USB-C 擴充埠', 2450, 24],
          ['EQ-820', '人體工學滑鼠', 1890, 12],
          ['EQ-215', '降噪商務耳麥', 3600, 24],
          ['EQ-590', '27吋護眼螢幕', 7900, 36],
          ['EQ-308', '機械式靜音鍵盤', 2980, 24],
        ],
        startRow: 1,
        extraCells: {
          F1: '查詢商品編號',
          F2: 'EQ-215',
        },
      },
      testCases: [
        {
          id: 'zh-main',
          label: '主測資：未排序價目表查詢 EQ-215 未稅單價',
          grid: {
            headers: ['商品編號', '品名規格', '未稅單價', '保固月數'],
            rows: [
              ['EQ-410', '無線簡報筆', 1280, 12],
              ['EQ-105', 'USB-C 擴充埠', 2450, 24],
              ['EQ-820', '人體工學滑鼠', 1890, 12],
              ['EQ-215', '降噪商務耳麥', 3600, 24],
              ['EQ-590', '27吋護眼螢幕', 7900, 36],
              ['EQ-308', '機械式靜音鍵盤', 2980, 24],
            ],
            startRow: 1,
            extraCells: { F1: '查詢商品編號', F2: 'EQ-215' },
          },
          expected: 3600,
        },
        {
          id: 'zh-reordered',
          label: '變動測資：重排列順序並查詢 EQ-308（省略 FALSE 將誤回傳 2450）',
          grid: {
            headers: ['商品編號', '品名規格', '未稅單價', '保固月數'],
            rows: [
              ['EQ-105', 'USB-C 擴充埠', 2450, 24],
              ['EQ-820', '人體工學滑鼠', 1890, 12],
              ['EQ-590', '27吋護眼螢幕', 7900, 36],
              ['EQ-308', '機械式靜音鍵盤', 2980, 24],
              ['EQ-410', '無線簡報筆', 1280, 12],
              ['EQ-215', '降噪商務耳麥', 3600, 24],
            ],
            startRow: 1,
            extraCells: { F1: '查詢商品編號', F2: 'EQ-308' },
          },
          expected: 2980,
        },
      ],
      hints: [
        'VLOOKUP 四個參數依序為：(查詢值, 表格範圍, 回傳第幾欄, 是否近似比對)。未稅單價位於 A2:D7 的第 3 欄。',
        '因為商品編號未依字母排序，第 4 參數必須填入 FALSE（或 0）強制完全比對，否則會回傳錯誤列或 #N/A。',
      ],
      referenceSolution: {
        formula: '=VLOOKUP(F2, A2:D7, 3, FALSE)',
        alternativeFormulas: [
          '=VLOOKUP(F2, $A$2:$D$7, 3, 0)',
          '=VLOOKUP(F2, A2:C7, 3, FALSE)',
        ],
        explanation:
          'VLOOKUP 以 F2 作為查詢值，在 A2:D7 最左欄（商品編號）進行完全比對（第 4 參數為 FALSE/0），找到相符列後回傳該列第 3 欄的未稅單價。',
        versionCompatibility:
          'VLOOKUP 支援所有歷史版本的 Excel 與 Google Sheets。若未來表格新增或刪除中間欄位導致第 3 欄跑位，可進一步升級為 INDEX + MATCH 以提升結構穩定度。',
      },
      commonMistakes: [
        {
          formula: '=VLOOKUP(F2, A2:D7, 3)',
          expectedRuleId: 'VLOOKUP_MISSING_EXACT_MATCH',
        },
        {
          formula: '=VLOOKUP(F2, A2:D7, 5, FALSE)',
          expectedRuleId: 'VLOOKUP_INVALID_COL_INDEX',
        },
        {
          formula: '=XLOOKUP(F2, A2:A7, C2:C7)',
          expectedRuleId: 'XLOOKUP_LEGACY_COMPAT_HINT',
        },
      ],
    },

    'en-US': {
      title: 'Exact Tax Rate Lookup with VLOOKUP',
      scenario:
        'You are a billing operations analyst at Northstar Commerce. Your regional sales tax table is ordered by filing priority rather than alphabetically by Tax Code, so omitting VLOOKUP’s 4th argument (FALSE or 0) causes approximate-match errors.',
      prompt:
        'The target Tax Code is stored in cell F2. In target cell G2, use VLOOKUP over table A2:D7 to return the exact matching Tax Rate from column 3 (explicitly pass FALSE or 0 as the 4th argument).',
      targetCell: 'G2',
      formulaBlocks: ['=VLOOKUP(', 'F2', 'A2:D7', '3', 'FALSE', ',', ')'],
      dataset: {
        sheetName: 'Regional_Tax_Rates',
        headers: ['Tax Code', 'Jurisdiction', 'Tax Rate', 'Filing Cycle'],
        rows: [
          ['TX-NY', 'New York', 0.0875, 'Quarterly'],
          ['TX-CA', 'California', 0.0725, 'Monthly'],
          ['TX-WA', 'Washington', 0.065, 'Quarterly'],
          ['TX-IL', 'Illinois', 0.0625, 'Monthly'],
          ['TX-TX', 'Texas', 0.0825, 'Monthly'],
          ['TX-GA', 'Georgia', 0.04, 'Quarterly'],
        ],
        startRow: 1,
        extraCells: {
          F1: 'Lookup Code',
          F2: 'TX-IL',
        },
      },
      testCases: [
        {
          id: 'en-main',
          label: 'Primary dataset: look up TX-IL in unsorted tax table',
          grid: {
            headers: ['Tax Code', 'Jurisdiction', 'Tax Rate', 'Filing Cycle'],
            rows: [
              ['TX-NY', 'New York', 0.0875, 'Quarterly'],
              ['TX-CA', 'California', 0.0725, 'Monthly'],
              ['TX-WA', 'Washington', 0.065, 'Quarterly'],
              ['TX-IL', 'Illinois', 0.0625, 'Monthly'],
              ['TX-TX', 'Texas', 0.0825, 'Monthly'],
              ['TX-GA', 'Georgia', 0.04, 'Quarterly'],
            ],
            startRow: 1,
            extraCells: { F1: 'Lookup Code', F2: 'TX-IL' },
          },
          expected: 0.0625,
        },
        {
          id: 'en-reordered',
          label: 'Shuffled dataset: look up TX-GA (omitting FALSE returns wrong 0.0725)',
          grid: {
            headers: ['Tax Code', 'Jurisdiction', 'Tax Rate', 'Filing Cycle'],
            rows: [
              ['TX-CA', 'California', 0.0725, 'Monthly'],
              ['TX-WA', 'Washington', 0.065, 'Quarterly'],
              ['TX-TX', 'Texas', 0.0825, 'Monthly'],
              ['TX-NY', 'New York', 0.0875, 'Quarterly'],
              ['TX-GA', 'Georgia', 0.04, 'Quarterly'],
              ['TX-IL', 'Illinois', 0.0625, 'Monthly'],
            ],
            startRow: 1,
            extraCells: { F1: 'Lookup Code', F2: 'TX-GA' },
          },
          expected: 0.04,
        },
      ],
      hints: [
        'VLOOKUP syntax is VLOOKUP(lookup_value, table_array, col_index_num, range_lookup). Tax Rate is the 3rd column in A2:D7.',
        'Always pass FALSE (or 0) as the 4th argument on unsorted tables so Excel performs an exact match instead of approximate matching.',
      ],
      referenceSolution: {
        formula: '=VLOOKUP(F2, A2:D7, 3, FALSE)',
        alternativeFormulas: [
          '=VLOOKUP(F2, $A$2:$D$7, 3, 0)',
          '=VLOOKUP(F2, A2:C7, 3, FALSE)',
        ],
        explanation:
          'VLOOKUP searches the first column of A2:D7 for an exact match to F2 (range_lookup = FALSE) and returns the corresponding Tax Rate from column 3.',
        versionCompatibility:
          'VLOOKUP is universally supported across all Excel versions and Google Sheets. Note that inserting columns inside A:D shifts col_index_num — use INDEX + MATCH when column layouts change frequently.',
      },
      commonMistakes: [
        {
          formula: '=VLOOKUP(F2, A2:D7, 3)',
          expectedRuleId: 'VLOOKUP_MISSING_EXACT_MATCH',
        },
        {
          formula: '=VLOOKUP(F2, A2:D7, 5, FALSE)',
          expectedRuleId: 'VLOOKUP_INVALID_COL_INDEX',
        },
        {
          formula: '=0.0625',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },
  },
};
