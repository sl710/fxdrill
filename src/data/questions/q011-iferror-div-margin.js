/**
 * Seed Question 11: Handling #DIV/0! safely in margin & quota attainment rates using IFERROR.
 * zh-TW drills gross margin rate with zero-revenue items; en-US drills quota attainment with zero quota.
 */
export const q011IferrorDivMargin = {
  id: 'q011-iferror-div-margin',
  slug: 'iferror-div-zero-margin-rate',
  order: 11,
  difficulty: 'beginner',
  category: 'error-handling',
  requiredFunctions: ['IFERROR'],
  tags: ['IFERROR', 'div-zero', 'margin', 'finance'],
  locales: {
    'zh-TW': {
      title: '毛利率除以零防呆：用 IFERROR 避開 #DIV/0!',
      scenario:
        '你是台灣連鎖手搖飲品牌「沐禾茶飲」的營運財務專員。月度損益表須計算各商品線的毛利率，算法為「(營業收入 - 營業成本) / 營業收入」。部分剛上架試賣或停售的品項當月營收為 0，直接相除會出現 #DIV/0! 錯誤，導致整張主管看板公式出錯。',
      prompt:
        '請在目標儲存格 D2 針對第 2 列商品線（B2 為營業收入、C2 為營業成本），使用 IFERROR 包住毛利率公式 (B2-C2)/B2；若因營收為 0 發生 #DIV/0! 錯誤，請安全回傳數值 0。',
      targetCell: 'D2',
      formulaBlocks: ['=IFERROR(', '(B2-C2)/B2', 'B2', 'C2', '0', ',', ')'],
      dataset: {
        sheetName: '門市品項毛利表',
        headers: ['商品線', '營業收入', '營業成本'],
        rows: [
          ['季節限定水果茶', 0, 0],
          ['招牌手搖烏龍', 240000, 96000],
          ['焙茶拿鐵系列', 180000, 81000],
          ['手作茶點加購', 75000, 30000],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'zh-div-zero',
          label: '主測資：營業收入為 0 時攔截 #DIV/0! 並回傳 0',
          grid: {
            headers: ['商品線', '營業收入', '營業成本'],
            rows: [['季節限定水果茶', 0, 0]],
            startRow: 1,
          },
          expected: 0,
        },
        {
          id: 'zh-normal-margin',
          label: '變動測資：營收 240,000、成本 96,000 -> 毛利率 0.6',
          grid: {
            headers: ['商品線', '營業收入', '營業成本'],
            rows: [['招牌手搖烏龍', 240000, 96000]],
            startRow: 1,
          },
          expected: 0.6,
        },
        {
          id: 'zh-second-margin',
          label: '變動測資：營收 180,000、成本 81,000 -> 毛利率 0.55',
          grid: {
            headers: ['商品線', '營業收入', '營業成本'],
            rows: [['焙茶拿鐵系列', 180000, 81000]],
            startRow: 1,
          },
          expected: 0.55,
        },
      ],
      hints: [
        '毛利率的算式是 (營業收入 - 營業成本) / 營業收入，也就是 (B2-C2)/B2，記得用括號先把相減包起來再除以 B2。',
        '外層加上 IFERROR((B2-C2)/B2, 0)，當分母 B2 為 0 觸發 #DIV/0! 時就會自動回傳 0。',
      ],
      referenceSolution: {
        formula: '=IFERROR((B2-C2)/B2, 0)',
        alternativeFormulas: [
          '=IF(B2=0, 0, (B2-C2)/B2)',
          '=IFERROR(1-C2/B2, 0)',
        ],
        explanation:
          '先以 (B2-C2)/B2 計算商品線毛利率，再由外層 IFERROR(..., 0) 把關：當營業收入 B2 為 0 產生 #DIV/0! 錯誤時會回傳 0，正常營收則回傳小數毛利率（如 0.6 代表 60%）。',
        versionCompatibility:
          'IFERROR 自 Excel 2007 至 Excel 365 與 Google Sheets 皆完整支援。實務上若只想單獨防堵分母為 0、避免掩蓋其他異常錯誤（例如誤輸入文字造成的 #VALUE!），也可改用 =IF(B2=0, 0, (B2-C2)/B2)。',
      },
      commonMistakes: [
        {
          formula: '=(B2-C2)/B2',
          expectedRuleId: 'RUNTIME_ERROR_DETAIL',
        },
        {
          formula: '=IFERROR((B2-C2)/B2)',
          expectedRuleId: 'IFERROR_INVALID_ARGS',
        },
        {
          formula: '=0',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },

    'en-US': {
      title: 'Zero-Safe Quota Attainment Rate with IFERROR',
      scenario:
        'You are a Sales Operations analyst at Crestline Software tracking regional quota attainment (Actual Bookings / Quarterly Quota). Newly launched territories begin the quarter with a $0 quota, causing direct division to throw #DIV/0! and break downstream rollup dashboards.',
      prompt:
        'In target cell D2, calculate row 2’s quota attainment rate (B2/C2, where B2 is Actual Bookings and C2 is Quarterly Quota) wrapped in IFERROR so that any #DIV/0! error safely returns 0.',
      targetCell: 'D2',
      formulaBlocks: ['=IFERROR(', 'B2/C2', 'B2', 'C2', '0', ',', ')'],
      dataset: {
        sheetName: 'Quota_Attainment',
        headers: ['Territory', 'Actual Bookings', 'Quarterly Quota'],
        rows: [
          ['Nordics (New)', 18000, 0],
          ['US West', 450000, 400000],
          ['UK & Ireland', 270000, 300000],
          ['DACH', 195000, 200000],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'en-div-zero',
          label: 'Primary case: $0 quota catches #DIV/0! and returns 0',
          grid: {
            headers: ['Territory', 'Actual Bookings', 'Quarterly Quota'],
            rows: [['Nordics (New)', 18000, 0]],
            startRow: 1,
          },
          expected: 0,
        },
        {
          id: 'en-above-quota',
          label: 'Dynamic case: $450,000 / $400,000 -> 1.125 (112.5%)',
          grid: {
            headers: ['Territory', 'Actual Bookings', 'Quarterly Quota'],
            rows: [['US West', 450000, 400000]],
            startRow: 1,
          },
          expected: 1.125,
        },
        {
          id: 'en-below-quota',
          label: 'Dynamic case: $270,000 / $300,000 -> 0.9 (90%)',
          grid: {
            headers: ['Territory', 'Actual Bookings', 'Quarterly Quota'],
            rows: [['UK & Ireland', 270000, 300000]],
            startRow: 1,
          },
          expected: 0.9,
        },
      ],
      hints: [
        'Quota attainment is simply Actual Bookings divided by Quarterly Quota: B2/C2.',
        'Wrap the division in IFERROR(B2/C2, 0) so dividing by a zero quota returns 0 instead of #DIV/0!.',
      ],
      referenceSolution: {
        formula: '=IFERROR(B2/C2, 0)',
        alternativeFormulas: ['=IF(C2=0, 0, B2/C2)'],
        explanation:
          'B2/C2 divides Actual Bookings by Quarterly Quota. Wrapping it in IFERROR(..., 0) intercepts #DIV/0! whenever C2 is 0 and returns 0, while returning exact decimal attainment rates (e.g., 1.125 = 112.5%) for active quotas.',
        versionCompatibility:
          'IFERROR is supported in Excel 2007 through Excel 365 and Google Sheets. If you only want to guard zero denominators without masking unexpected #VALUE! text errors, use =IF(C2=0, 0, B2/C2).',
      },
      commonMistakes: [
        {
          formula: '=B2/C2',
          expectedRuleId: 'RUNTIME_ERROR_DETAIL',
        },
        {
          formula: '=IFERROR(B2/C2)',
          expectedRuleId: 'IFERROR_INVALID_ARGS',
        },
        {
          formula: '=0',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },
  },
};
