/**
 * Seed Question 13: Precision rounding for tax-inclusive pricing & gross margin using ROUND.
 * zh-TW drills 5% tax-inclusive B2B quotation rounded to whole NTD;
 * en-US drills unit gross margin ratio rounded to 2 decimal places.
 */
export const q013RoundMargin = {
  id: 'q013-round-margin',
  slug: 'round-tax-quoted-margin',
  order: 13,
  difficulty: 'beginner',
  category: 'math',
  requiredFunctions: ['ROUND'],
  tags: ['ROUND', 'margin', 'pricing', 'tax', 'finance'],
  locales: {
    'zh-TW': {
      title: '含稅報價四捨五入：用 ROUND 消除發票尾差',
      scenario:
        '你是台灣電子零組件代理商「曜訊電子」的業務助理。對企業客戶開立報價單時，未稅單價乘上 5% 營業稅常會出現小數尾數（例如 1,235 × 1.05 = 1,296.75）；若只靠儲存格格式隱藏小數而沒有真正四捨五入，後續加總開立發票就會產生 1 元尾差。',
      prompt:
        '第 2 列商品的未稅單價在 B2、營業稅率在 C2。請在目標儲存格 D2 使用 ROUND 函數，計算該商品的含稅單價 B2*(1+C2)，並四捨五入至整數（小數位數填 0）。',
      targetCell: 'D2',
      formulaBlocks: ['=ROUND(', 'B2*(1+C2)', 'B2', 'C2', '0', ',', ')'],
      dataset: {
        sheetName: '企業含稅報價單',
        headers: ['商品名稱', '未稅單價', '營業稅率'],
        rows: [
          ['工業級網路交換器', 1235, 0.05],
          ['高速光纖收發器', 850, 0.05],
          ['機架式電源模組', 2405, 0.05],
          ['溫濕度監控感測器', 630, 0.05],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'zh-round-up',
          label: '主測資：1,235 × 1.05 = 1,296.75，四捨五入至整數為 1,297',
          grid: {
            headers: ['商品名稱', '未稅單價', '營業稅率'],
            rows: [['工業級網路交換器', 1235, 0.05]],
            startRow: 1,
          },
          expected: 1297,
        },
        {
          id: 'zh-half-up',
          label: '變動測資：850 × 1.05 = 892.5，遇 0.5 進位至整數為 893',
          grid: {
            headers: ['商品名稱', '未稅單價', '營業稅率'],
            rows: [['高速光纖收發器', 850, 0.05]],
            startRow: 1,
          },
          expected: 893,
        },
        {
          id: 'zh-round-down',
          label: '變動測資：2,405 × 1.05 = 2,525.25，捨去小數至整數為 2,525',
          grid: {
            headers: ['商品名稱', '未稅單價', '營業稅率'],
            rows: [['機架式電源模組', 2405, 0.05]],
            startRow: 1,
          },
          expected: 2525,
        },
      ],
      hints: [
        '含稅單價的計算式為 未稅單價 × (1 + 營業稅率)，也就是 B2*(1+C2)。',
        '將算式放入 ROUND(數值, 小數位數) 的第 1 參數，第 2 參數填入 0 代表四捨五入到整數位：=ROUND(B2*(1+C2), 0)。',
      ],
      referenceSolution: {
        formula: '=ROUND(B2*(1+C2), 0)',
        alternativeFormulas: [
          '=ROUND(B2+B2*C2, 0)',
          '=ROUND($B$2*(1+$C$2), 0)',
        ],
        explanation:
          '內層 B2*(1+C2) 先計算未稅單價加上 5% 營業稅後的金額（1,235 × 1.05 = 1,296.75），外層 ROUND(..., 0) 依標準四捨五入進位到整數位 1,297，確保實際儲存值與票面金額完全一致。',
        versionCompatibility:
          'ROUND 是 Excel 最核心的數學函數，自最早版本至 Excel 365 與 Google Sheets 皆 100% 相容。小數位數填 0 表示取至整數，填 2 表示取至小數第 2 位，填負數（如 -1）則可四捨五入至十位數。',
      },
      commonMistakes: [
        {
          formula: '=ROUND(B2*(1+C2))',
          expectedRuleId: 'ROUND_INVALID_ARGS',
        },
        {
          formula: '=ROUNDUP(B2*(1+C2), 0)',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: '=1297',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },

    'en-US': {
      title: 'Rounded Gross Margin Rate with ROUND',
      scenario:
        'You are a merchandising analyst at Pinecrest Home Goods preparing a clean quarterly margin sheet. Raw gross margin ratios such as (149 - 88) / 149 produce long repeating decimals (0.4093959...) that create subtle reconciliation discrepancies when exported to executive summaries.',
      prompt:
        'Row 2 holds Unit Price in B2 and Unit Cost in C2. In target cell D2, use ROUND to compute the gross margin ratio (B2-C2)/B2 rounded to 2 decimal places.',
      targetCell: 'D2',
      formulaBlocks: ['=ROUND(', '(B2-C2)/B2', 'B2', 'C2', '2', ',', ')'],
      dataset: {
        sheetName: 'SKU_Margin_Summary',
        headers: ['Product', 'Unit Price', 'Unit Cost'],
        rows: [
          ['Smart Thermostat Pro', 149, 88],
          ['Mesh Wi-Fi Router', 240, 155],
          ['Indoor Air Sensor', 200, 115],
          ['LED Desk Lamp', 75, 42],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'en-round-up',
          label: 'Primary case: (149 - 88) / 149 = 0.40939... -> rounded to 0.41',
          grid: {
            headers: ['Product', 'Unit Price', 'Unit Cost'],
            rows: [['Smart Thermostat Pro', 149, 88]],
            startRow: 1,
          },
          expected: 0.41,
        },
        {
          id: 'en-round-down',
          label: 'Dynamic case: (240 - 155) / 240 = 0.35416... -> rounded to 0.35',
          grid: {
            headers: ['Product', 'Unit Price', 'Unit Cost'],
            rows: [['Mesh Wi-Fi Router', 240, 155]],
            startRow: 1,
          },
          expected: 0.35,
        },
        {
          id: 'en-half-up',
          label: 'Boundary case: (200 - 115) / 200 = 0.425 -> half-away-from-zero to 0.43',
          grid: {
            headers: ['Product', 'Unit Price', 'Unit Cost'],
            rows: [['Indoor Air Sensor', 200, 115]],
            startRow: 1,
          },
          expected: 0.43,
        },
      ],
      hints: [
        'Start with the gross margin ratio (B2-C2)/B2 — make sure parentheses wrap B2-C2 before dividing by B2.',
        'Wrap the ratio in ROUND(..., 2) so the underlying cell value is truly rounded to 2 decimal places.',
      ],
      referenceSolution: {
        formula: '=ROUND((B2-C2)/B2, 2)',
        alternativeFormulas: [
          '=ROUND(1-C2/B2, 2)',
          '=ROUND(($B$2-$C$2)/$B$2, 2)',
        ],
        explanation:
          '(B2-C2)/B2 calculates the exact gross margin ratio (61 / 149 ≈ 0.409396 for row 2). ROUND(..., 2) rounds the stored value to two decimal places (0.41) using Excel’s standard half-away-from-zero rule.',
        versionCompatibility:
          'ROUND is universally supported across every version of Excel and Google Sheets. Unlike display formatting alone, ROUND changes the stored numeric value so downstream sums and exports reconcile cleanly.',
      },
      commonMistakes: [
        {
          formula: '=ROUND((B2-C2)/B2)',
          expectedRuleId: 'ROUND_INVALID_ARGS',
        },
        {
          formula: '=ROUNDDOWN((B2-C2)/B2, 2)',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: '=0.41',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },
  },
};
