/**
 * Seed Question 14: Helper-column-free total revenue & weighted score using SUMPRODUCT.
 * zh-TW drills direct Unit Price x Quantity revenue rollup;
 * en-US drills vendor weighted evaluation score without helper columns.
 */
export const q014SumproductWeighted = {
  id: 'q014-sumproduct-weighted',
  slug: 'sumproduct-revenue-weighted-score',
  order: 14,
  difficulty: 'intermediate',
  category: 'aggregation',
  requiredFunctions: ['SUMPRODUCT'],
  tags: ['SUMPRODUCT', 'revenue', 'weighted-average', 'analytics'],
  locales: {
    'zh-TW': {
      title: '免輔助欄算總營收：用 SUMPRODUCT 一次乘積加總',
      scenario:
        '你是台灣選物電商品牌「森活選物」的營運專員。月底與供應商對帳時，出貨明細表只列出各品項的「單價」與「出貨數量」，報表欄位已鎖定不能新增「小計」輔助欄，主管需要在單一儲存格直接算出整批出貨的總金額。',
      prompt:
        '5 項商品的單價在 B2:B6、出貨數量在 C2:C6。請在目標儲存格 E2 使用 SUMPRODUCT，不新增輔助欄直接計算各品項「單價 × 數量」的加總金額。',
      targetCell: 'E2',
      formulaBlocks: ['=SUMPRODUCT(', 'B2:B6', 'C2:C6', ',', ')'],
      dataset: {
        sheetName: '供應商出貨對帳單',
        headers: ['商品名稱', '單價', '出貨數量'],
        rows: [
          ['手沖濾掛咖啡禮盒', 480, 35],
          ['陶瓷保溫隨行杯', 690, 20],
          ['亞麻手工餐墊組', 350, 42],
          ['天然雪松擴香瓶', 820, 15],
          ['不鏽鋼摺疊餐具', 260, 50],
        ],
        startRow: 1,
        extraCells: {
          E1: '出貨總金額',
        },
      },
      testCases: [
        {
          id: 'zh-main',
          label: '主測資：5 項商品單價 × 數量加總為 70,600',
          grid: {
            headers: ['商品名稱', '單價', '出貨數量'],
            rows: [
              ['手沖濾掛咖啡禮盒', 480, 35],
              ['陶瓷保溫隨行杯', 690, 20],
              ['亞麻手工餐墊組', 350, 42],
              ['天然雪松擴香瓶', 820, 15],
              ['不鏽鋼摺疊餐具', 260, 50],
            ],
            startRow: 1,
            extraCells: { E1: '出貨總金額' },
          },
          expected: 70600,
        },
        {
          id: 'zh-updated-qty',
          label: '變動測資：調整各品項出貨數量後加總為 59,350',
          grid: {
            headers: ['商品名稱', '單價', '出貨數量'],
            rows: [
              ['手沖濾掛咖啡禮盒', 480, 10],
              ['陶瓷保溫隨行杯', 690, 25],
              ['亞麻手工餐墊組', 350, 30],
              ['天然雪松擴香瓶', 820, 20],
              ['不鏽鋼摺疊餐具', 260, 40],
            ],
            startRow: 1,
            extraCells: { E1: '出貨總金額' },
          },
          expected: 59350,
        },
        {
          id: 'zh-zero-qty',
          label: '變動測資：含缺貨品項（數量為 0），加總為 27,380',
          grid: {
            headers: ['商品名稱', '單價', '出貨數量'],
            rows: [
              ['手沖濾掛咖啡禮盒', 480, 0],
              ['陶瓷保溫隨行杯', 690, 12],
              ['亞麻手工餐墊組', 350, 20],
              ['天然雪松擴香瓶', 820, 10],
              ['不鏽鋼摺疊餐具', 260, 15],
            ],
            startRow: 1,
            extraCells: { E1: '出貨總金額' },
          },
          expected: 27380,
        },
      ],
      hints: [
        'SUMPRODUCT 會將多個相同大小的範圍逐列相乘後再加總，不需要另外建小計欄。',
        '以逗號分隔兩個對齊的範圍即可：=SUMPRODUCT(B2:B6, C2:C6)。',
      ],
      referenceSolution: {
        formula: '=SUMPRODUCT(B2:B6, C2:C6)',
        alternativeFormulas: [
          '=SUMPRODUCT(C2:C6, B2:B6)',
          '=SUMPRODUCT($B$2:$B$6, $C$2:$C$6)',
        ],
        explanation:
          'SUMPRODUCT(B2:B6, C2:C6) 會逐列計算 480×35 + 690×20 + 350×42 + 820×15 + 260×50，直接得出總金額 70,600，省去額外維護輔助欄的麻煩。',
        versionCompatibility:
          'SUMPRODUCT 在所有版本的 Excel 與 Google Sheets 皆 100% 相容。建議使用逗號分隔各範圍（而非星號相乘），除了避免範圍內偶爾出現文字時跳出 #VALUE!，也無須按陣列快捷鍵即可正常執行。',
      },
      commonMistakes: [
        {
          formula: '=SUMPRODUCT(B2:B6, C2:C5)',
          expectedRuleId: 'SUMPRODUCT_RANGE_MISMATCH',
        },
        {
          formula: '=SUMPRODUCT(B2:B6, , C2:C6)',
          expectedRuleId: 'SUMPRODUCT_INVALID_ARGS',
        },
        {
          formula: '=70600',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },

    'en-US': {
      title: 'Weighted Vendor Score Without Helper Columns (SUMPRODUCT)',
      scenario:
        'You are a procurement specialist at Bridgeway Logistics scoring potential freight carriers across five weighted criteria. The evaluation template is locked so you cannot add a helper column for weighted sub-scores, and all weights in column C sum to 1 (100%).',
      prompt:
        'Criterion scores (0–100) are in B2:B6 and their corresponding weights (summing to 1) are in C2:C6. In target cell E2, use SUMPRODUCT to calculate the vendor’s weighted average score in one formula.',
      targetCell: 'E2',
      formulaBlocks: ['=SUMPRODUCT(', 'B2:B6', 'C2:C6', ',', ')'],
      dataset: {
        sheetName: 'Vendor_Scorecard',
        headers: ['Evaluation Criterion', 'Score', 'Weight'],
        rows: [
          ['On-Time Delivery', 92, 0.3],
          ['Unit Pricing', 84, 0.25],
          ['Damage-Free Rate', 90, 0.2],
          ['Support SLA', 78, 0.15],
          ['Compliance Audit', 95, 0.1],
        ],
        startRow: 1,
        extraCells: {
          E1: 'Weighted Score',
        },
      },
      testCases: [
        {
          id: 'en-main',
          label: 'Primary case: weighted score across 5 criteria equals 87.8',
          grid: {
            headers: ['Evaluation Criterion', 'Score', 'Weight'],
            rows: [
              ['On-Time Delivery', 92, 0.3],
              ['Unit Pricing', 84, 0.25],
              ['Damage-Free Rate', 90, 0.2],
              ['Support SLA', 78, 0.15],
              ['Compliance Audit', 95, 0.1],
            ],
            startRow: 1,
            extraCells: { E1: 'Weighted Score' },
          },
          expected: 87.8,
        },
        {
          id: 'en-second-vendor',
          label: 'Dynamic case: competing vendor scores yield 87.2',
          grid: {
            headers: ['Evaluation Criterion', 'Score', 'Weight'],
            rows: [
              ['On-Time Delivery', 80, 0.3],
              ['Unit Pricing', 96, 0.25],
              ['Damage-Free Rate', 85, 0.2],
              ['Support SLA', 88, 0.15],
              ['Compliance Audit', 90, 0.1],
            ],
            startRow: 1,
            extraCells: { E1: 'Weighted Score' },
          },
          expected: 87.2,
        },
        {
          id: 'en-reweighted',
          label: 'Dynamic case: updated weights (0.4/0.2/0.2/0.1/0.1) yield 85',
          grid: {
            headers: ['Evaluation Criterion', 'Score', 'Weight'],
            rows: [
              ['On-Time Delivery', 90, 0.4],
              ['Unit Pricing', 70, 0.2],
              ['Damage-Free Rate', 85, 0.2],
              ['Support SLA', 80, 0.1],
              ['Compliance Audit', 100, 0.1],
            ],
            startRow: 1,
            extraCells: { E1: 'Weighted Score' },
          },
          expected: 85,
        },
      ],
      hints: [
        'SUMPRODUCT multiplies corresponding cells across equal-sized ranges and sums the products automatically.',
        'Pass the Score range and Weight range separated by a comma: =SUMPRODUCT(B2:B6, C2:C6).',
      ],
      referenceSolution: {
        formula: '=SUMPRODUCT(B2:B6, C2:C6)',
        alternativeFormulas: [
          '=SUMPRODUCT(B2:B6, C2:C6)/SUM(C2:C6)',
          '=SUMPRODUCT(C2:C6, B2:B6)',
        ],
        explanation:
          'SUMPRODUCT(B2:B6, C2:C6) computes 92×0.30 + 84×0.25 + 90×0.20 + 78×0.15 + 95×0.10 = 87.8 directly without helper columns. When weights do not already sum to 1, divide by SUM(C2:C6) to normalize.',
        versionCompatibility:
          'SUMPRODUCT works identically in every Excel version and Google Sheets without requiring legacy CSE array entry. Comma syntax safely treats accidental text entries as 0 instead of throwing #VALUE!.',
      },
      commonMistakes: [
        {
          formula: '=SUMPRODUCT(B2:B6, C2:C5)',
          expectedRuleId: 'SUMPRODUCT_RANGE_MISMATCH',
        },
        {
          formula: '=SUMPRODUCT(B2:B6, , C2:C6)',
          expectedRuleId: 'SUMPRODUCT_INVALID_ARGS',
        },
        {
          formula: '=87.8',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },
  },
};
