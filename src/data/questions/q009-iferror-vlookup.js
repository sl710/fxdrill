/**
 * Seed Question 9: Error-safe exact lookup using IFERROR + VLOOKUP.
 * Primary test case intentionally triggers a missing lookup key so bare VLOOKUP fails with #N/A
 * while IFERROR returns a friendly workplace message.
 */
export const q009IferrorVlookup = {
  id: 'q009-iferror-vlookup',
  slug: 'iferror-vlookup-friendly-fallback',
  order: 9,
  difficulty: 'beginner',
  category: 'lookup',
  requiredFunctions: ['IFERROR', 'VLOOKUP'],
  tags: ['IFERROR', 'VLOOKUP', 'error-handling', 'hr', 'operations'],
  locales: {
    'zh-TW': {
      title: '防錯查表：查詢員工分機號碼並處理查無人員',
      scenario:
        '你是台灣科技公司「星海資訊」的人資行政專員。跨部門通訊錄常會輸入已離職或尚未建檔的員工編號，若只用 VLOOKUP，查不到資料時報表會出現刺眼的 #N/A 錯誤碼，影響部門總表閱讀。',
      prompt:
        '查詢目標的員工編號放在儲存格 F2。請在目標儲存格 G2 使用 IFERROR 搭配 VLOOKUP，從通訊錄 A2:D7 精準查出第 3 欄的「分機號碼」（第 4 參數請填 FALSE 或 0）；若查無此員工編號，請回傳友善提示文字 "查無此員工"。',
      targetCell: 'G2',
      formulaBlocks: [
        '=IFERROR(',
        'VLOOKUP(',
        'F2',
        'A2:D7',
        '3',
        'FALSE',
        '"查無此員工"',
        ',',
        ')',
      ],
      dataset: {
        sheetName: '員工分機通訊錄',
        headers: ['員工編號', '姓名', '分機號碼', '部門'],
        rows: [
          ['EMP-108', '陳柏宇', 2315, '產品設計部'],
          ['EMP-204', '林佳穎', 2108, '財務會計部'],
          ['EMP-152', '張家豪', 2490, '資訊維運部'],
          ['EMP-319', '黃思涵', 2204, '客戶成功部'],
          ['EMP-115', '李俊傑', 2366, '業務開發部'],
          ['EMP-277', '吳佩珊', 2182, '人力資源部'],
        ],
        startRow: 1,
        extraCells: {
          F1: '查詢員工編號',
          F2: 'EMP-999',
        },
      },
      testCases: [
        {
          id: 'zh-not-found',
          label: '主測資：查詢不存在的 EMP-999，攔截 #N/A 回傳 "查無此員工"',
          grid: {
            headers: ['員工編號', '姓名', '分機號碼', '部門'],
            rows: [
              ['EMP-108', '陳柏宇', 2315, '產品設計部'],
              ['EMP-204', '林佳穎', 2108, '財務會計部'],
              ['EMP-152', '張家豪', 2490, '資訊維運部'],
              ['EMP-319', '黃思涵', 2204, '客戶成功部'],
              ['EMP-115', '李俊傑', 2366, '業務開發部'],
              ['EMP-277', '吳佩珊', 2182, '人力資源部'],
            ],
            startRow: 1,
            extraCells: { F1: '查詢員工編號', F2: 'EMP-999' },
          },
          expected: '查無此員工',
        },
        {
          id: 'zh-found',
          label: '變動測資：查詢在職員工 EMP-204，正確回傳分機號碼 2108',
          grid: {
            headers: ['員工編號', '姓名', '分機號碼', '部門'],
            rows: [
              ['EMP-108', '陳柏宇', 2315, '產品設計部'],
              ['EMP-204', '林佳穎', 2108, '財務會計部'],
              ['EMP-152', '張家豪', 2490, '資訊維運部'],
              ['EMP-319', '黃思涵', 2204, '客戶成功部'],
              ['EMP-115', '李俊傑', 2366, '業務開發部'],
              ['EMP-277', '吳佩珊', 2182, '人力資源部'],
            ],
            startRow: 1,
            extraCells: { F1: '查詢員工編號', F2: 'EMP-204' },
          },
          expected: 2108,
        },
        {
          id: 'zh-reordered',
          label: '變動測資：重排通訊錄順序並查詢 EMP-152，正確回傳 2490',
          grid: {
            headers: ['員工編號', '姓名', '分機號碼', '部門'],
            rows: [
              ['EMP-277', '吳佩珊', 2182, '人力資源部'],
              ['EMP-115', '李俊傑', 2366, '業務開發部'],
              ['EMP-319', '黃思涵', 2204, '客戶成功部'],
              ['EMP-152', '張家豪', 2490, '資訊維運部'],
              ['EMP-108', '陳柏宇', 2315, '產品設計部'],
              ['EMP-204', '林佳穎', 2108, '財務會計部'],
            ],
            startRow: 1,
            extraCells: { F1: '查詢員工編號', F2: 'EMP-152' },
          },
          expected: 2490,
        },
      ],
      hints: [
        '先寫出內層的精準查表公式：VLOOKUP(F2, A2:D7, 3, FALSE)，確認未排序清單也能正確抓到第 3 欄分機號碼。',
        '再於最外層包上 IFERROR(原本的 VLOOKUP 公式, "查無此員工")，當查無員工產生 #N/A 時就會自動改為顯示提示文字。',
      ],
      referenceSolution: {
        formula: '=IFERROR(VLOOKUP(F2, A2:D7, 3, FALSE), "查無此員工")',
        alternativeFormulas: [
          '=IFERROR(VLOOKUP(F2, $A$2:$D$7, 3, 0), "查無此員工")',
          '=IFERROR(VLOOKUP(F2, A2:C7, 3, FALSE), "查無此員工")',
        ],
        explanation:
          '內層 VLOOKUP(F2, A2:D7, 3, FALSE) 以 F2 作為查詢值，在通訊錄最左欄精準比對並回傳第 3 欄分機號碼；當員工編號不存在而觸發 #N/A 時，外層 IFERROR 會即時攔截並改回傳 "查無此員工"。',
        versionCompatibility:
          'IFERROR 與 VLOOKUP 自 Excel 2007 起至 Excel 365 與 Google Sheets 皆 100% 相容，是跨部門共用報表最穩定安全的查表防錯寫法。',
      },
      commonMistakes: [
        {
          formula: '=VLOOKUP(F2, A2:D7, 3, FALSE)',
          expectedRuleId: 'RUNTIME_ERROR_DETAIL',
        },
        {
          formula: '=IFERROR(VLOOKUP(F2, A2:D7, 3, FALSE))',
          expectedRuleId: 'IFERROR_INVALID_ARGS',
        },
        {
          formula: '=IFERROR(VLOOKUP(F2, A2:D7, 3), "查無此員工")',
          expectedRuleId: 'VLOOKUP_MISSING_EXACT_MATCH',
        },
      ],
    },

    'en-US': {
      title: 'Error-Safe Item Lookup with IFERROR + VLOOKUP',
      scenario:
        'You are an inventory coordinator at Harborline Hardware. Warehouse clerks regularly look up discontinued or mistyped item codes in the catalog sheet; a bare VLOOKUP displays an ugly #N/A error on customer-facing order sheets whenever an item is missing.',
      prompt:
        'The target Item Code is in cell F2. In target cell G2, wrap VLOOKUP inside IFERROR to perform an exact match over A2:D7 (pass FALSE or 0 as the 4th argument) and return column 3 (Unit Price); if the item code does not exist, return "Item Not Found".',
      targetCell: 'G2',
      formulaBlocks: [
        '=IFERROR(',
        'VLOOKUP(',
        'F2',
        'A2:D7',
        '3',
        'FALSE',
        '"Item Not Found"',
        ',',
        ')',
      ],
      dataset: {
        sheetName: 'Warehouse_Catalog',
        headers: ['Item Code', 'Item Name', 'Unit Price', 'Aisle'],
        rows: [
          ['HW-402', 'Cordless Drill Kit', 129, 'A-04'],
          ['HW-118', 'Laser Tape Measure', 54, 'B-02'],
          ['HW-735', 'Torque Wrench Set', 86, 'A-09'],
          ['HW-290', 'LED Work Lamp', 42, 'C-01'],
          ['HW-512', 'Impact Socket Pack', 68, 'A-07'],
          ['HW-640', 'Safety Goggles Pro', 24, 'D-03'],
        ],
        startRow: 1,
        extraCells: {
          F1: 'Lookup Item',
          F2: 'HW-999',
        },
      },
      testCases: [
        {
          id: 'en-not-found',
          label: 'Primary case: missing item HW-999 triggers fallback "Item Not Found"',
          grid: {
            headers: ['Item Code', 'Item Name', 'Unit Price', 'Aisle'],
            rows: [
              ['HW-402', 'Cordless Drill Kit', 129, 'A-04'],
              ['HW-118', 'Laser Tape Measure', 54, 'B-02'],
              ['HW-735', 'Torque Wrench Set', 86, 'A-09'],
              ['HW-290', 'LED Work Lamp', 42, 'C-01'],
              ['HW-512', 'Impact Socket Pack', 68, 'A-07'],
              ['HW-640', 'Safety Goggles Pro', 24, 'D-03'],
            ],
            startRow: 1,
            extraCells: { F1: 'Lookup Item', F2: 'HW-999' },
          },
          expected: 'Item Not Found',
        },
        {
          id: 'en-found',
          label: 'Dynamic case: valid item HW-735 returns Unit Price 86',
          grid: {
            headers: ['Item Code', 'Item Name', 'Unit Price', 'Aisle'],
            rows: [
              ['HW-402', 'Cordless Drill Kit', 129, 'A-04'],
              ['HW-118', 'Laser Tape Measure', 54, 'B-02'],
              ['HW-735', 'Torque Wrench Set', 86, 'A-09'],
              ['HW-290', 'LED Work Lamp', 42, 'C-01'],
              ['HW-512', 'Impact Socket Pack', 68, 'A-07'],
              ['HW-640', 'Safety Goggles Pro', 24, 'D-03'],
            ],
            startRow: 1,
            extraCells: { F1: 'Lookup Item', F2: 'HW-735' },
          },
          expected: 86,
        },
        {
          id: 'en-reordered',
          label: 'Shuffled catalog: valid item HW-290 returns Unit Price 42',
          grid: {
            headers: ['Item Code', 'Item Name', 'Unit Price', 'Aisle'],
            rows: [
              ['HW-640', 'Safety Goggles Pro', 24, 'D-03'],
              ['HW-512', 'Impact Socket Pack', 68, 'A-07'],
              ['HW-290', 'LED Work Lamp', 42, 'C-01'],
              ['HW-402', 'Cordless Drill Kit', 129, 'A-04'],
              ['HW-735', 'Torque Wrench Set', 86, 'A-09'],
              ['HW-118', 'Laser Tape Measure', 54, 'B-02'],
            ],
            startRow: 1,
            extraCells: { F1: 'Lookup Item', F2: 'HW-290' },
          },
          expected: 42,
        },
      ],
      hints: [
        'Start with the inner exact lookup: VLOOKUP(F2, A2:D7, 3, FALSE) to fetch Unit Price from column 3.',
        'Wrap it inside IFERROR(..., "Item Not Found") so any missing item code displays friendly text instead of #N/A.',
      ],
      referenceSolution: {
        formula: '=IFERROR(VLOOKUP(F2, A2:D7, 3, FALSE), "Item Not Found")',
        alternativeFormulas: [
          '=IFERROR(VLOOKUP(F2, $A$2:$D$7, 3, 0), "Item Not Found")',
          '=IFERROR(VLOOKUP(F2, A2:C7, 3, FALSE), "Item Not Found")',
        ],
        explanation:
          'VLOOKUP(F2, A2:D7, 3, FALSE) searches column A for an exact match to F2 and returns column 3 (Unit Price). Whenever F2 is absent and VLOOKUP throws #N/A, IFERROR catches the error and returns "Item Not Found".',
        versionCompatibility:
          'IFERROR and VLOOKUP are supported across Excel 2007 through Excel 365 and Google Sheets, making this the most universally portable error-safe lookup pattern.',
      },
      commonMistakes: [
        {
          formula: '=VLOOKUP(F2, A2:D7, 3, FALSE)',
          expectedRuleId: 'RUNTIME_ERROR_DETAIL',
        },
        {
          formula: '=IFERROR(VLOOKUP(F2, A2:D7, 3, FALSE))',
          expectedRuleId: 'IFERROR_INVALID_ARGS',
        },
        {
          formula: '=IFERROR(VLOOKUP(F2, A2:D7, 3), "Item Not Found")',
          expectedRuleId: 'VLOOKUP_MISSING_EXACT_MATCH',
        },
      ],
    },
  },
};
