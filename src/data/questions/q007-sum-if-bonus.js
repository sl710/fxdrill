/**
 * Seed Question 7: Conditional aggregation / threshold bonus & budget cap using SUM + IF.
 * zh-TW drills team bonus threshold payout; en-US drills department budget reimbursement cap.
 */
export const q007SumIfBonus = {
  id: 'q007-sum-if-bonus',
  slug: 'sum-if-bonus-budget-cap',
  order: 7,
  difficulty: 'intermediate',
  category: 'aggregation',
  requiredFunctions: ['SUM', 'IF'],
  tags: ['SUM', 'IF', 'bonus', 'budget', 'finance'],
  locales: {
    'zh-TW': {
      title: '團隊業績達標獎金門檻判斷',
      scenario:
        '你是台灣軟體服務商「雲策科技」的業務營運專員。依公司獎金辦法，當團隊成員本月成交金額加總「大於等於」目標門檻時，全隊可核發總業績的 10% 作為團隊獎金；若未達標則獎金為 0。',
      prompt:
        '團隊 6 位成員的成交金額在 B2:B7，本月目標門檻放在儲存格 D2。請在目標儲存格 E2 使用 IF 與 SUM 判斷：若 SUM(B2:B7) >= D2，回傳總業績的 10%（SUM(B2:B7)*0.1）；否則回傳 0。',
      targetCell: 'E2',
      formulaBlocks: ['=IF(', 'SUM(', 'B2:B7', '>=', 'D2', '*0.1', '0', ',', ')'],
      dataset: {
        sheetName: '業務團隊獎金試算',
        headers: ['業務姓名', '本月成交金額'],
        rows: [
          ['林柏翰', 85000],
          ['陳怡君', 112000],
          ['張家豪', 96000],
          ['黃雅婷', 78000],
          ['吳冠宇', 104000],
          ['周品萱', 65000],
        ],
        startRow: 1,
        extraCells: {
          D1: '團隊達標門檻',
          D2: 500000,
        },
      },
      testCases: [
        {
          id: 'zh-hit',
          label: '主測資：總業績 540,000 達標（>= 500,000），核發 10% 獎金 54,000',
          grid: {
            headers: ['業務姓名', '本月成交金額'],
            rows: [
              ['林柏翰', 85000],
              ['陳怡君', 112000],
              ['張家豪', 96000],
              ['黃雅婷', 78000],
              ['吳冠宇', 104000],
              ['周品萱', 65000],
            ],
            startRow: 1,
            extraCells: { D1: '團隊達標門檻', D2: 500000 },
          },
          expected: 54000,
        },
        {
          id: 'zh-miss',
          label: '變動測資：總業績 440,000 未達標（< 500,000），獎金為 0',
          grid: {
            headers: ['業務姓名', '本月成交金額'],
            rows: [
              ['林柏翰', 70000],
              ['陳怡君', 82000],
              ['張家豪', 65000],
              ['黃雅婷', 90000],
              ['吳冠宇', 73000],
              ['周品萱', 60000],
            ],
            startRow: 1,
            extraCells: { D1: '團隊達標門檻', D2: 500000 },
          },
          expected: 0,
        },
        {
          id: 'zh-boundary',
          label: '變動測資：總業績剛好等於門檻 500,000（驗證 >= 臨界條件）',
          grid: {
            headers: ['業務姓名', '本月成交金額'],
            rows: [
              ['林柏翰', 80000],
              ['陳怡君', 90000],
              ['張家豪', 85000],
              ['黃雅婷', 75000],
              ['吳冠宇', 95000],
              ['周品萱', 75000],
            ],
            startRow: 1,
            extraCells: { D1: '團隊達標門檻', D2: 500000 },
          },
          expected: 50000,
        },
      ],
      hints: [
        '先用 SUM(B2:B7) 算出團隊總業績，再放入 IF 的第 1 參數與門檻儲存格 D2 比較（SUM(B2:B7)>=D2）。',
        '達標時（第 2 參數）計算 SUM(B2:B7)*0.1（或 *10%），未達標時（第 3 參數）回傳 0。',
      ],
      referenceSolution: {
        formula: '=IF(SUM(B2:B7)>=D2, SUM(B2:B7)*0.1, 0)',
        alternativeFormulas: [
          '=IF(SUM(B2:B7)>=D2, SUM(B2:B7)*10%, 0)',
          '=IF(SUM($B$2:$B$7)>=$D$2, SUM($B$2:$B$7)*0.1, 0)',
        ],
        explanation:
          'IF 先判斷 SUM(B2:B7) 是否大於等於門檻 D2：主測資總和為 540,000（>= 500,000），進入成立分支回傳 540,000 × 0.1 = 54,000；若總和低於門檻則回傳 0。',
        versionCompatibility:
          'SUM 與 IF 是 Excel 最基礎且 100% 跨版本相容的核心函數，在任何 Excel 版本與 Google Sheets 都能穩定執行。',
      },
      commonMistakes: [
        {
          formula: '=IF(SUM(B2:B7)>=D2, SUM(B2:B7)*0.1, 0',
          expectedRuleId: 'UNBALANCED_PARENTHESES',
        },
        {
          formula: '=IF(SUM(B2:B7)>=D2，SUM(B2:B7)*0.1，0)',
          expectedRuleId: 'FULLWIDTH_CHARACTERS',
        },
        {
          formula: '=54000',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },

    'en-US': {
      title: 'Department Travel Budget Cap Check (SUM + IF)',
      scenario:
        'You are an FP&A analyst at Meridian Labs reviewing Q2 departmental travel expense claims. Finance policy reimburses actual total expenses up to the approved quarterly cap — any total exceeding the cap is strictly limited to the cap amount.',
      prompt:
        'Line-item travel expenses are in B2:B7 and the approved quarterly cap is in D2. In target cell E2, use IF and SUM to return the approved reimbursement: if SUM(B2:B7) exceeds D2, return D2; otherwise return SUM(B2:B7).',
      targetCell: 'E2',
      formulaBlocks: ['=IF(', 'SUM(', 'B2:B7', '>', 'D2', ',', ')'],
      dataset: {
        sheetName: 'Q2_Travel_Expenses',
        headers: ['Expense Item', 'Amount (USD)'],
        rows: [
          ['Client Onsite Flights', 4200],
          ['Conference Lodging', 3800],
          ['Regional Rail Passes', 1650],
          ['Executive Summit Meals', 2400],
          ['Partner Workshop Travel', 3100],
          ['Airport Transfers', 950],
        ],
        startRow: 1,
        extraCells: {
          D1: 'Budget Cap',
          D2: 15000,
        },
      },
      testCases: [
        {
          id: 'en-over-cap',
          label: 'Primary case: total $16,100 exceeds $15,000 cap -> capped at 15000',
          grid: {
            headers: ['Expense Item', 'Amount (USD)'],
            rows: [
              ['Client Onsite Flights', 4200],
              ['Conference Lodging', 3800],
              ['Regional Rail Passes', 1650],
              ['Executive Summit Meals', 2400],
              ['Partner Workshop Travel', 3100],
              ['Airport Transfers', 950],
            ],
            startRow: 1,
            extraCells: { D1: 'Budget Cap', D2: 15000 },
          },
          expected: 15000,
        },
        {
          id: 'en-under-cap',
          label: 'Edge case: total $11,250 within $15,000 cap -> full 11250 approved',
          grid: {
            headers: ['Expense Item', 'Amount (USD)'],
            rows: [
              ['Client Onsite Flights', 2800],
              ['Conference Lodging', 2400],
              ['Regional Rail Passes', 1200],
              ['Executive Summit Meals', 1500],
              ['Partner Workshop Travel', 2600],
              ['Airport Transfers', 750],
            ],
            startRow: 1,
            extraCells: { D1: 'Budget Cap', D2: 15000 },
          },
          expected: 11250,
        },
        {
          id: 'en-adjusted-cap',
          label: 'Edge case: reduced cap $12,000 with $14,500 spend -> capped at 12000',
          grid: {
            headers: ['Expense Item', 'Amount (USD)'],
            rows: [
              ['Client Onsite Flights', 3500],
              ['Conference Lodging', 2900],
              ['Regional Rail Passes', 1800],
              ['Executive Summit Meals', 2100],
              ['Partner Workshop Travel', 3000],
              ['Airport Transfers', 1200],
            ],
            startRow: 1,
            extraCells: { D1: 'Budget Cap', D2: 12000 },
          },
          expected: 12000,
        },
      ],
      hints: [
        'Calculate total expenses with SUM(B2:B7) and compare it against the cap cell D2 inside IF().',
        'Write =IF(SUM(B2:B7)>D2, D2, SUM(B2:B7)) so spend over budget is clamped to D2 while spend within budget is reimbursed in full.',
      ],
      referenceSolution: {
        formula: '=IF(SUM(B2:B7)>D2, D2, SUM(B2:B7))',
        alternativeFormulas: [
          '=IF(SUM(B2:B7)<=D2, SUM(B2:B7), D2)',
          '=IF(SUM($B$2:$B$7)>$D$2, $D$2, SUM($B$2:$B$7))',
        ],
        explanation:
          'SUM(B2:B7) totals all six travel line items ($16,100 in the primary dataset). IF checks whether that total exceeds the approved cap in D2 ($15,000), returning D2 when over budget and the actual SUM(B2:B7) when within budget.',
        versionCompatibility:
          'SUM and IF are universally supported across every version of Excel and Google Sheets. Using IF also makes it easy to extend the rule later with custom warning text or partial-match policies.',
      },
      commonMistakes: [
        {
          formula: '=MIN(SUM(B2:B7), D2)',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: 'IF(SUM(B2:B7)>D2, D2, SUM(B2:B7))',
          expectedRuleId: 'MISSING_LEADING_EQUALS',
        },
        {
          formula: '=15000',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },
  },
};
