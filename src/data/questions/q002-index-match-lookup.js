/**
 * Seed Question 2: Leftward exact lookup using INDEX + MATCH.
 * Demonstrates why INDEX + MATCH solves the left-lookup limitation of VLOOKUP
 * while remaining compatible with all legacy Excel versions (unlike XLOOKUP).
 */
export const q002IndexMatchLookup = {
  id: 'q002-index-match-lookup',
  slug: 'index-match-left-lookup',
  order: 2,
  difficulty: 'intermediate',
  category: 'lookup',
  requiredFunctions: ['INDEX', 'MATCH'],
  tags: ['INDEX', 'MATCH', 'left-lookup', 'operations'],
  locales: {
    'zh-TW': {
      title: '反向查表：依商品編號找出左側供應商',
      scenario:
        '你是台灣電商物流中心的採購專員。ERP 匯出的物料主檔將「供應商名稱」放在 A 欄，而「商品編號」放在 B 欄，無法直接使用傳統 VLOOKUP 向左查詢。',
      prompt:
        '查詢目標商品編號已放在儲存格 E2。請在目標儲存格 F2 使用 INDEX 與 MATCH，精準查出該商品編號對應的「供應商名稱」（A2:A7）。',
      targetCell: 'F2',
      formulaBlocks: ['=INDEX(', 'A2:A7', 'MATCH(', 'E2', 'B2:B7', '0', ',', ')'],
      dataset: {
        sheetName: '供應商對照表',
        headers: ['供應商名稱', '商品編號', '安全庫存'],
        rows: [
          ['晨光包裝', 'TW-105', 120],
          ['福森科技', 'TW-882', 45],
          ['大安精密', 'TW-419', 80],
          ['海灣生技', 'TW-307', 60],
          ['新創電材', 'TW-650', 150],
          ['永盛物流耗材', 'TW-214', 200],
        ],
        startRow: 1,
        extraCells: {
          E1: '查詢商品編號',
          E2: 'TW-882',
        },
      },
      testCases: [
        {
          id: 'zh-main',
          label: '主測資：查詢 TW-882 對應供應商',
          grid: {
            headers: ['供應商名稱', '商品編號', '安全庫存'],
            rows: [
              ['晨光包裝', 'TW-105', 120],
              ['福森科技', 'TW-882', 45],
              ['大安精密', 'TW-419', 80],
              ['海灣生技', 'TW-307', 60],
              ['新創電材', 'TW-650', 150],
              ['永盛物流耗材', 'TW-214', 200],
            ],
            startRow: 1,
            extraCells: { E1: '查詢商品編號', E2: 'TW-882' },
          },
          expected: '福森科技',
        },
        {
          id: 'zh-reordered',
          label: '變動測資：切換查詢 TW-419 且打亂列順序（驗證精準比對 0）',
          grid: {
            headers: ['供應商名稱', '商品編號', '安全庫存'],
            rows: [
              ['永盛物流耗材', 'TW-214', 200],
              ['新創電材', 'TW-650', 150],
              ['海灣生技', 'TW-307', 60],
              ['晨光包裝', 'TW-105', 120],
              ['大安精密', 'TW-419', 80],
              ['福森科技', 'TW-882', 45],
            ],
            startRow: 1,
            extraCells: { E1: '查詢商品編號', E2: 'TW-419' },
          },
          expected: '大安精密',
        },
      ],
      hints: [
        '先用 MATCH(E2, B2:B7, 0) 找出 E2 在商品編號欄位的第幾列（第 3 參數務必填 0 代表完全比對）。',
        '再把 MATCH 回傳的列號放進 INDEX(A2:A7, 列號) 即可取出左側 A 欄的供應商名稱。',
      ],
      referenceSolution: {
        formula: '=INDEX(A2:A7, MATCH(E2, B2:B7, 0))',
        alternativeFormulas: ['=INDEX($A$2:$A$7, MATCH(E2, $B$2:$B$7, 0))'],
        explanation:
          'MATCH(E2, B2:B7, 0) 在未排序的 B 欄中以完全比對找出目標商品編號的列位置，再由 INDEX(A2:A7, ...) 取出對應列的供應商名稱，完美突破 VLOOKUP 無法向左查詢的限制。',
        versionCompatibility:
          'INDEX + MATCH 相容所有 Excel 版本（含 Excel 2016/2019/2021/365 與 Google Sheets）。若在企業環境中與舊版同事共用檔案，優先使用 INDEX + MATCH 比 Excel 365 專屬的 XLOOKUP 更安全。',
      },
      commonMistakes: [
        {
          formula: '=XLOOKUP(E2, B2:B7, A2:A7)',
          expectedRuleId: 'XLOOKUP_LEGACY_COMPAT_HINT',
        },
        {
          formula: '=INDEX(A2:A7, MATCH(E2, B2:B7))',
          expectedRuleId: 'MATCH_MISSING_MATCH_TYPE',
        },
        {
          formula: '=VLOOKUP(E2, A2:B7, 1)',
          expectedRuleId: 'VLOOKUP_MISSING_EXACT_MATCH',
        },
      ],
    },

    'en-US': {
      title: 'Left Lookup: Match Part Code to Supplier',
      scenario:
        'You manage procurement spreadsheets for an international hardware distributor. Your ERP export places Supplier in column A and Part Code in column B, so a standard VLOOKUP cannot look to the left.',
      prompt:
        'The target Part Code is stored in cell E2. In target cell F2, use INDEX and MATCH to return the exact matching Supplier from A2:A7.',
      targetCell: 'F2',
      formulaBlocks: ['=INDEX(', 'A2:A7', 'MATCH(', 'E2', 'B2:B7', '0', ',', ')'],
      dataset: {
        sheetName: 'Supplier_Directory',
        headers: ['Supplier', 'Part Code', 'Reorder Point'],
        rows: [
          ['Summit Plastics', 'US-109', 150],
          ['Apex Components', 'US-404', 60],
          ['Nordic Hardware', 'EU-712', 90],
          ['Pacific Circuits', 'AP-220', 200],
          ['Metro Fasteners', 'US-515', 300],
          ['Helios Optics', 'EU-308', 40],
        ],
        startRow: 1,
        extraCells: {
          E1: 'Lookup Part',
          E2: 'US-404',
        },
      },
      testCases: [
        {
          id: 'en-main',
          label: 'Primary dataset: look up US-404',
          grid: {
            headers: ['Supplier', 'Part Code', 'Reorder Point'],
            rows: [
              ['Summit Plastics', 'US-109', 150],
              ['Apex Components', 'US-404', 60],
              ['Nordic Hardware', 'EU-712', 90],
              ['Pacific Circuits', 'AP-220', 200],
              ['Metro Fasteners', 'US-515', 300],
              ['Helios Optics', 'EU-308', 40],
            ],
            startRow: 1,
            extraCells: { E1: 'Lookup Part', E2: 'US-404' },
          },
          expected: 'Apex Components',
        },
        {
          id: 'en-reordered',
          label: 'Shuffled dataset: look up EU-712 in unsorted rows',
          grid: {
            headers: ['Supplier', 'Part Code', 'Reorder Point'],
            rows: [
              ['Helios Optics', 'EU-308', 40],
              ['Metro Fasteners', 'US-515', 300],
              ['Pacific Circuits', 'AP-220', 200],
              ['Summit Plastics', 'US-109', 150],
              ['Nordic Hardware', 'EU-712', 90],
              ['Apex Components', 'US-404', 60],
            ],
            startRow: 1,
            extraCells: { E1: 'Lookup Part', E2: 'EU-712' },
          },
          expected: 'Nordic Hardware',
        },
      ],
      hints: [
        'Use MATCH(E2, B2:B7, 0) to find the exact 1-based row position of the Part Code (0 enforces exact match).',
        'Wrap it inside INDEX(A2:A7, ...) to pull the Supplier from the column to the left.',
      ],
      referenceSolution: {
        formula: '=INDEX(A2:A7, MATCH(E2, B2:B7, 0))',
        alternativeFormulas: ['=INDEX($A$2:$A$7, MATCH(E2, $B$2:$B$7, 0))'],
        explanation:
          'MATCH(E2, B2:B7, 0) locates the exact row index in the unsorted Part Code column, and INDEX(A2:A7, ...) returns the corresponding Supplier from column A.',
        versionCompatibility:
          'INDEX + MATCH is supported in every Excel version (2007–365) and Google Sheets. Unlike XLOOKUP (Excel 365/2021+), it never breaks with #NAME? on older enterprise workbooks.',
      },
      commonMistakes: [
        {
          formula: '=XLOOKUP(E2, B2:B7, A2:A7)',
          expectedRuleId: 'XLOOKUP_LEGACY_COMPAT_HINT',
        },
        {
          formula: '=INDEX(A2:A7, MATCH(E2, B2:B7))',
          expectedRuleId: 'MATCH_MISSING_MATCH_TYPE',
        },
        {
          formula: '="Apex Components"',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },
  },
};
