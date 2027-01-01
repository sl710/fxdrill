/**
 * Seed Question 8: Two-way matrix lookup (row match + column match) using INDEX + MATCH.
 * Shuffles BOTH rows and columns in secondary test cases to guarantee dynamic 2D indexing.
 */
export const q008IndexMatch2way = {
  id: 'q008-index-match-2way',
  slug: 'index-match-two-way-matrix',
  order: 8,
  difficulty: 'advanced',
  category: 'lookup',
  requiredFunctions: ['INDEX', 'MATCH'],
  tags: ['INDEX', 'MATCH', 'two-way-lookup', 'matrix', 'logistics'],
  locales: {
    'zh-TW': {
      title: '雙向交叉查表：依寄送區域與重量級距查運費',
      scenario:
        '你是台灣生鮮冷鏈物流平台「迅達快運」的計費系統分析師。冷凍宅配運費表以「寄送區域」（直列）與「重量級距」（橫欄）組成二維矩陣，需要建立能同時依區域與重量動態查詢的雙向公式。',
      prompt:
        '查詢目標的「寄送區域」放在儲存格 G2，「重量級距」放在儲存格 H2。請在目標儲存格 I2 使用 INDEX 搭配兩組 MATCH（分別比對列區域 A2:A6 與欄標題 B1:E1，皆填 0 完全比對），從運費矩陣 B2:E6 查出對應運費。',
      targetCell: 'I2',
      formulaBlocks: [
        '=INDEX(',
        'B2:E6',
        'MATCH(',
        'G2',
        'A2:A6',
        'H2',
        'B1:E1',
        '0',
        ',',
        ')',
      ],
      dataset: {
        sheetName: '冷凍宅配運費矩陣',
        headers: ['寄送區域', '5kg以下', '5-10kg', '10-15kg', '15-20kg'],
        rows: [
          ['北區', 160, 225, 290, 355],
          ['中區', 175, 240, 305, 370],
          ['南區', 190, 255, 320, 385],
          ['東區', 210, 275, 340, 405],
          ['離島', 260, 340, 420, 500],
        ],
        startRow: 1,
        extraCells: {
          G1: '查詢區域',
          G2: '中區',
          H1: '重量級距',
          H2: '10-15kg',
        },
      },
      testCases: [
        {
          id: 'zh-main',
          label: '主測資：查詢「中區 × 10-15kg」對應運費 305',
          grid: {
            headers: ['寄送區域', '5kg以下', '5-10kg', '10-15kg', '15-20kg'],
            rows: [
              ['北區', 160, 225, 290, 355],
              ['中區', 175, 240, 305, 370],
              ['南區', 190, 255, 320, 385],
              ['東區', 210, 275, 340, 405],
              ['離島', 260, 340, 420, 500],
            ],
            startRow: 1,
            extraCells: {
              G1: '查詢區域',
              G2: '中區',
              H1: '重量級距',
              H2: '10-15kg',
            },
          },
          expected: 305,
        },
        {
          id: 'zh-reordered',
          label: '變動測資：同時打亂列順序與欄順序，查詢「東區 × 15-20kg」',
          grid: {
            headers: ['寄送區域', '15-20kg', '5kg以下', '10-15kg', '5-10kg'],
            rows: [
              ['離島', 500, 260, 420, 340],
              ['東區', 405, 210, 340, 275],
              ['南區', 385, 190, 320, 255],
              ['北區', 355, 160, 290, 225],
              ['中區', 370, 175, 305, 240],
            ],
            startRow: 1,
            extraCells: {
              G1: '查詢區域',
              G2: '東區',
              H1: '重量級距',
              H2: '15-20kg',
            },
          },
          expected: 405,
        },
        {
          id: 'zh-island',
          label: '變動測資：查詢「離島 × 5-10kg」對應運費 340',
          grid: {
            headers: ['寄送區域', '5kg以下', '5-10kg', '10-15kg', '15-20kg'],
            rows: [
              ['北區', 160, 225, 290, 355],
              ['中區', 175, 240, 305, 370],
              ['南區', 190, 255, 320, 385],
              ['東區', 210, 275, 340, 405],
              ['離島', 260, 340, 420, 500],
            ],
            startRow: 1,
            extraCells: {
              G1: '查詢區域',
              G2: '離島',
              H1: '重量級距',
              H2: '5-10kg',
            },
          },
          expected: 340,
        },
      ],
      hints: [
        '二維 INDEX 的語法為 INDEX(資料矩陣, 列編號, 欄編號)。資料矩陣為 B2:E6（不含標題列與 A 欄文字）。',
        '列編號用 MATCH(G2, A2:A6, 0) 定位寄送區域，欄編號用 MATCH(H2, B1:E1, 0) 定位重量級距，兩者皆須填 0 進行完全比對。',
      ],
      referenceSolution: {
        formula: '=INDEX(B2:E6, MATCH(G2, A2:A6, 0), MATCH(H2, B1:E1, 0))',
        alternativeFormulas: [
          '=INDEX($B$2:$E$6, MATCH(G2, $A$2:$A$6, 0), MATCH(H2, $B$1:$E$1, 0))',
          '=INDEX(A1:E6, MATCH(G2, A1:A6, 0), MATCH(H2, A1:E1, 0))',
        ],
        explanation:
          'MATCH(G2, A2:A6, 0) 找出「中區」在資料矩陣中的第 2 列，MATCH(H2, B1:E1, 0) 找出「10-15kg」在第 3 欄，再交由 INDEX(B2:E6, 2, 3) 精準回傳交叉格的運費 305；即使日後列或欄順序調換仍完全正確。',
        versionCompatibility:
          '雙向 INDEX + MATCH 完整相容 Excel 2007 至 365 與 Google Sheets，不需依賴 Excel 365 限定的巢狀 XLOOKUP，在跨公司報表交換時最穩健。',
      },
      commonMistakes: [
        {
          formula: '=INDEX(B2:E6, MATCH(G2, A2:A6), MATCH(H2, B1:E1, 0))',
          expectedRuleId: 'MATCH_MISSING_MATCH_TYPE',
        },
        {
          formula: '=XLOOKUP(G2, A2:A6, B2:B6)',
          expectedRuleId: 'XLOOKUP_LEGACY_COMPAT_HINT',
        },
        {
          formula: '=305',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },

    'en-US': {
      title: 'Two-Way Matrix Lookup: Quarterly Regional ARR',
      scenario:
        'You are a Business Intelligence analyst at Veridian SaaS building a dynamic executive KPI card. Quarterly recurring revenue ($K) is arranged in a 2D matrix by Region (rows) and Quarter (columns), and leadership wants a formula that dynamically intersects both dimensions.',
      prompt:
        'The target Region is in cell G2 and the target Quarter is in cell H2. In target cell I2, write a two-way INDEX + MATCH formula over matrix B2:E6 using exact match (0) for both the row lookup (A2:A6) and the column lookup (B1:E1).',
      targetCell: 'I2',
      formulaBlocks: [
        '=INDEX(',
        'B2:E6',
        'MATCH(',
        'G2',
        'A2:A6',
        'H2',
        'B1:E1',
        '0',
        ',',
        ')',
      ],
      dataset: {
        sheetName: 'Quarterly_ARR_K',
        headers: ['Region', 'Q1', 'Q2', 'Q3', 'Q4'],
        rows: [
          ['North America', 420, 465, 510, 580],
          ['EMEA', 310, 340, 365, 410],
          ['APAC', 245, 270, 295, 335],
          ['LATAM', 120, 135, 150, 175],
          ['ANZ', 95, 108, 118, 132],
        ],
        startRow: 1,
        extraCells: {
          G1: 'Target Region',
          G2: 'EMEA',
          H1: 'Target Quarter',
          H2: 'Q3',
        },
      },
      testCases: [
        {
          id: 'en-main',
          label: 'Primary case: intersect EMEA x Q3 -> 365',
          grid: {
            headers: ['Region', 'Q1', 'Q2', 'Q3', 'Q4'],
            rows: [
              ['North America', 420, 465, 510, 580],
              ['EMEA', 310, 340, 365, 410],
              ['APAC', 245, 270, 295, 335],
              ['LATAM', 120, 135, 150, 175],
              ['ANZ', 95, 108, 118, 132],
            ],
            startRow: 1,
            extraCells: {
              G1: 'Target Region',
              G2: 'EMEA',
              H1: 'Target Quarter',
              H2: 'Q3',
            },
          },
          expected: 365,
        },
        {
          id: 'en-reordered',
          label: 'Shuffled matrix: both rows and quarter columns reordered (APAC x Q4 -> 335)',
          grid: {
            headers: ['Region', 'Q4', 'Q2', 'Q1', 'Q3'],
            rows: [
              ['LATAM', 175, 135, 120, 150],
              ['ANZ', 132, 108, 95, 118],
              ['North America', 580, 465, 420, 510],
              ['APAC', 335, 270, 245, 295],
              ['EMEA', 410, 340, 310, 365],
            ],
            startRow: 1,
            extraCells: {
              G1: 'Target Region',
              G2: 'APAC',
              H1: 'Target Quarter',
              H2: 'Q4',
            },
          },
          expected: 335,
        },
        {
          id: 'en-anz',
          label: 'Edge case: intersect ANZ x Q2 -> 108',
          grid: {
            headers: ['Region', 'Q1', 'Q2', 'Q3', 'Q4'],
            rows: [
              ['North America', 420, 465, 510, 580],
              ['EMEA', 310, 340, 365, 410],
              ['APAC', 245, 270, 295, 335],
              ['LATAM', 120, 135, 150, 175],
              ['ANZ', 95, 108, 118, 132],
            ],
            startRow: 1,
            extraCells: {
              G1: 'Target Region',
              G2: 'ANZ',
              H1: 'Target Quarter',
              H2: 'Q2',
            },
          },
          expected: 108,
        },
      ],
      hints: [
        'Use 2D INDEX syntax: INDEX(data_matrix, row_num, col_num), where data_matrix is B2:E6.',
        'Compute row_num with MATCH(G2, A2:A6, 0) and col_num with MATCH(H2, B1:E1, 0), passing 0 in both for exact match.',
      ],
      referenceSolution: {
        formula: '=INDEX(B2:E6, MATCH(G2, A2:A6, 0), MATCH(H2, B1:E1, 0))',
        alternativeFormulas: [
          '=INDEX($B$2:$E$6, MATCH(G2, $A$2:$A$6, 0), MATCH(H2, $B$1:$E$1, 0))',
          '=INDEX(A1:E6, MATCH(G2, A1:A6, 0), MATCH(H2, A1:E1, 0))',
        ],
        explanation:
          'MATCH(G2, A2:A6, 0) locates the target Region’s row position and MATCH(H2, B1:E1, 0) locates the target Quarter’s column position inside B2:E6. INDEX then returns the exact intersecting cell (EMEA x Q3 = 365), even if rows or columns are reordered.',
        versionCompatibility:
          'Two-way INDEX + MATCH works in every version of Excel (2007–365) and Google Sheets, avoiding #NAME? errors that nested XLOOKUP formulas trigger in legacy enterprise Excel.',
      },
      commonMistakes: [
        {
          formula: '=INDEX(B2:E6, MATCH(G2, A2:A6, 0), MATCH(H2, B1:E1))',
          expectedRuleId: 'MATCH_MISSING_MATCH_TYPE',
        },
        {
          formula: '=XLOOKUP(G2, A2:A6, XLOOKUP(H2, B1:E1, B2:E6))',
          expectedRuleId: 'XLOOKUP_RANGE_MISMATCH',
        },
        {
          formula: '=365',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },
  },
};
