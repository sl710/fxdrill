/**
 * Seed Question 1: Multi-criteria revenue aggregation using SUMIFS.
 * Bilingual scenarios & datasets switch completely between zh-TW and en-US.
 */
export const q001SumifsRevenue = {
  id: 'q001-sumifs-revenue',
  slug: 'sumifs-qualified-revenue',
  order: 1,
  difficulty: 'beginner',
  category: 'aggregation',
  requiredFunctions: ['SUMIFS'],
  tags: ['SUMIFS', 'multi-criteria', 'revenue', 'finance'],
  locales: {
    'zh-TW': {
      title: '多條件門市團購營收彙總',
      scenario:
        '你是台灣連鎖手搖飲品牌「清澄茶研」的營運分析師。總部正在盤點 Q1 各門市的高額企業團購訂單，需要從原始交易明細中篩選出特定門市與付款狀態的達標營收。',
      prompt:
        '請在目標儲存格 F2 撰寫公式，計算「台北」門市、訂單狀態為「已付款」、且單筆金額「大於等於 1000」（NT$）的訂單總金額。',
      targetCell: 'F2',
      formulaBlocks: ['=SUMIFS(', 'D2:D9', 'B2:B9', '"台北"', 'C2:C9', '"已付款"', '">=1000"', ',', ')'],
      dataset: {
        sheetName: 'Q1_門市訂單',
        headers: ['訂單編號', '門市地區', '付款狀態', '訂單金額'],
        rows: [
          ['ORD-101', '台北', '已付款', 1500],
          ['ORD-102', '台中', '已付款', 2200],
          ['ORD-103', '台北', '待付款', 1800],
          ['ORD-104', '台北', '已付款', 850],
          ['ORD-105', '台北', '已付款', 3200],
          ['ORD-106', '高雄', '已付款', 1400],
          ['ORD-107', '台北', '已退款', 2000],
          ['ORD-108', '台北', '已付款', 1000],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'zh-main',
          label: '主測資：Q1 清澄茶研訂單明細',
          grid: {
            headers: ['訂單編號', '門市地區', '付款狀態', '訂單金額'],
            rows: [
              ['ORD-101', '台北', '已付款', 1500],
              ['ORD-102', '台中', '已付款', 2200],
              ['ORD-103', '台北', '待付款', 1800],
              ['ORD-104', '台北', '已付款', 850],
              ['ORD-105', '台北', '已付款', 3200],
              ['ORD-106', '高雄', '已付款', 1400],
              ['ORD-107', '台北', '已退款', 2000],
              ['ORD-108', '台北', '已付款', 1000],
            ],
            startRow: 1,
          },
          expected: 5700,
        },
        {
          id: 'zh-shifted',
          label: '變動測資：含臨界值 999 與新增台北已付款訂單',
          grid: {
            headers: ['訂單編號', '門市地區', '付款狀態', '訂單金額'],
            rows: [
              ['ORD-201', '台北', '已付款', 999],
              ['ORD-202', '台北', '已付款', 2400],
              ['ORD-203', '台北', '待付款', 5000],
              ['ORD-204', '台中', '已付款', 3000],
              ['ORD-205', '台北', '已付款', 1250],
              ['ORD-206', '台北', '已付款', 1000],
              ['ORD-207', '高雄', '已付款', 1900],
              ['ORD-208', '台北', '已退款', 1600],
            ],
            startRow: 1,
          },
          expected: 4650,
        },
      ],
      hints: [
        '多條件加總請使用 SUMIFS，切記第一個參數必須是「加總範圍」（D2:D9），與單條件 SUMIF 順序相反。',
        '金額大於等於 1000 的條件需以雙引號字串撰寫為 ">=1000"，並同樣指向 D2:D9 作為條件範圍。',
      ],
      referenceSolution: {
        formula: '=SUMIFS(D2:D9, B2:B9, "台北", C2:C9, "已付款", D2:D9, ">=1000")',
        alternativeFormulas: [
          '=SUMIFS($D$2:$D$9,$B$2:$B$9,"台北",$C$2:$C$9,"已付款",$D$2:$D$9,">=1000")',
        ],
        explanation:
          'SUMIFS 以 D2:D9 為加總目標，依序過濾 B2:B9 等於 "台北"、C2:C9 等於 "已付款"，以及 D2:D9 符合 ">=1000" 的列並加總（主測資符合列為 1500 + 3200 + 1000 = 5700）。',
        versionCompatibility:
          'SUMIFS 支援 Excel 2007 以上所有版本、Excel 365 與 Google Sheets，跨版本相容性極佳，無需使用新版動態陣列函數 FILTER。',
      },
      commonMistakes: [
        {
          formula: 'SUMIFS(D2:D9, B2:B9, "台北", C2:C9, "已付款", D2:D9, ">=1000")',
          expectedRuleId: 'MISSING_LEADING_EQUALS',
        },
        {
          formula: '=SUMIFS(D2:D9, B2:B8, "台北", C2:C9, "已付款")',
          expectedRuleId: 'SUMIFS_ARG_ORDER_OR_MISMATCH',
        },
        {
          formula: '=5700',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },

    'en-US': {
      title: 'Multi-Criteria Qualified Invoice Revenue',
      scenario:
        'You are a Revenue Operations analyst at Cloudline Analytics, a B2B SaaS company. Finance needs to sum Q1 paid enterprise invoices in the North territory that meet the $500 minimum deal threshold.',
      prompt:
        'In target cell F2, write a formula to sum Invoice Amount (column D) for rows where Region is "North", Status is "Paid", and Amount is ">=500".',
      targetCell: 'F2',
      formulaBlocks: ['=SUMIFS(', 'D2:D9', 'B2:B9', '"North"', 'C2:C9', '"Paid"', '">=500"', ',', ')'],
      dataset: {
        sheetName: 'Q1_Invoices',
        headers: ['Invoice ID', 'Region', 'Status', 'Amount (USD)'],
        rows: [
          ['INV-301', 'North', 'Paid', 1200],
          ['INV-302', 'West', 'Paid', 1800],
          ['INV-303', 'North', 'Pending', 950],
          ['INV-304', 'North', 'Paid', 420],
          ['INV-305', 'North', 'Paid', 500],
          ['INV-306', 'East', 'Paid', 2100],
          ['INV-307', 'North', 'Refunded', 1100],
          ['INV-308', 'North', 'Paid', 850],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'en-main',
          label: 'Primary dataset: Cloudline Q1 invoices',
          grid: {
            headers: ['Invoice ID', 'Region', 'Status', 'Amount (USD)'],
            rows: [
              ['INV-301', 'North', 'Paid', 1200],
              ['INV-302', 'West', 'Paid', 1800],
              ['INV-303', 'North', 'Pending', 950],
              ['INV-304', 'North', 'Paid', 420],
              ['INV-305', 'North', 'Paid', 500],
              ['INV-306', 'East', 'Paid', 2100],
              ['INV-307', 'North', 'Refunded', 1100],
              ['INV-308', 'North', 'Paid', 850],
            ],
            startRow: 1,
          },
          expected: 2550,
        },
        {
          id: 'en-shifted',
          label: 'Edge dataset: boundary 499 excluded & updated amounts',
          grid: {
            headers: ['Invoice ID', 'Region', 'Status', 'Amount (USD)'],
            rows: [
              ['INV-401', 'North', 'Paid', 499],
              ['INV-402', 'North', 'Paid', 1600],
              ['INV-403', 'North', 'Pending', 3000],
              ['INV-404', 'South', 'Paid', 1500],
              ['INV-405', 'North', 'Paid', 500],
              ['INV-406', 'North', 'Paid', 750],
              ['INV-407', 'North', 'Refunded', 900],
              ['INV-408', 'West', 'Paid', 1100],
            ],
            startRow: 1,
          },
          expected: 2850,
        },
      ],
      hints: [
        'Use SUMIFS with sum_range (D2:D9) as the FIRST argument — unlike SUMIF where sum_range comes last.',
        'Comparison criteria like ">=500" must be enclosed in double quotes and paired with D2:D9 as a criteria range.',
      ],
      referenceSolution: {
        formula: '=SUMIFS(D2:D9, B2:B9, "North", C2:C9, "Paid", D2:D9, ">=500")',
        alternativeFormulas: [
          '=SUMIFS($D$2:$D$9,$B$2:$B$9,"North",$C$2:$C$9,"Paid",$D$2:$D$9,">=500")',
        ],
        explanation:
          'SUMIFS sums D2:D9 only for rows matching Region="North", Status="Paid", and Amount>=500 (1200 + 500 + 850 = 2550 in the primary dataset).',
        versionCompatibility:
          'SUMIFS works across Excel 2007+, Excel 365, and Google Sheets without requiring modern dynamic array functions such as FILTER.',
      },
      commonMistakes: [
        {
          formula: '=SUMIF(B2:B9, "North", D2:D9)',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: '=SUMIFS(D2:D9, B2:B8, "North", C2:C9, "Paid")',
          expectedRuleId: 'SUMIFS_ARG_ORDER_OR_MISMATCH',
        },
        {
          formula: '=2550',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },
  },
};
