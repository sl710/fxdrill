/**
 * Seed Question 15: Multi-criteria aggregation with threshold payout using IF + SUMIFS.
 * zh-TW drills sales commission after filtering settled orders;
 * en-US drills approved-hours overtime stipend calculation.
 */
export const q015IfSumifsCommission = {
  id: 'q015-if-sumifs-commission',
  slug: 'if-sumifs-commission-overtime',
  order: 15,
  difficulty: 'intermediate',
  category: 'aggregation',
  requiredFunctions: ['IF', 'SUMIFS'],
  tags: ['IF', 'SUMIFS', 'commission', 'overtime', 'sales', 'hr'],
  locales: {
    'zh-TW': {
      title: '條件彙總與獎金門檻：用 IF + SUMIFS 核發業務獎金',
      scenario:
        '你是台灣醫療器材代理商「康曜醫材」的業務營運專員。月底結算個人獎金時，只能採計款項狀態為「已入帳」的訂單金額；當該業務的已入帳總業績大於等於目標門檻時，可核發該總業績的 8% 作為業務獎金，未達標則為 0。',
      prompt:
        '欲查詢的業務姓名放在 F2、達標門檻放在 G2。請在目標儲存格 G4 使用 IF 搭配 SUMIFS：先彙總業務姓名（B2:B7）等於 F2 且款項狀態（C2:C7）為 "已入帳" 的訂單金額（D2:D7）；若彙總結果大於等於 G2，回傳該實收業績的 8%（乘以 0.08），否則回傳 0。',
      targetCell: 'G4',
      formulaBlocks: [
        '=IF(',
        'SUMIFS(',
        'D2:D7',
        'B2:B7',
        'F2',
        'C2:C7',
        '"已入帳"',
        '>=',
        'G2',
        '*0.08',
        '0',
        ',',
        ')',
      ],
      dataset: {
        sheetName: '業務入帳獎金表',
        headers: ['訂單編號', '業務姓名', '款項狀態', '訂單金額'],
        rows: [
          ['SO-801', '林子軒', '已入帳', 160000],
          ['SO-802', '林子軒', '待請款', 95000],
          ['SO-803', '陳語彤', '已入帳', 130000],
          ['SO-804', '林子軒', '已入帳', 190000],
          ['SO-805', '陳語彤', '已入帳', 110000],
          ['SO-806', '張哲維', '已入帳', 260000],
        ],
        startRow: 1,
        extraCells: {
          F1: '查詢業務',
          G1: '達標門檻',
          F2: '林子軒',
          G2: 300000,
          F4: '業務獎金',
        },
      },
      testCases: [
        {
          id: 'zh-qualified',
          label: '主測資：林子軒已入帳 350,000（排除待請款）>= 300,000 -> 獎金 28,000',
          grid: {
            headers: ['訂單編號', '業務姓名', '款項狀態', '訂單金額'],
            rows: [
              ['SO-801', '林子軒', '已入帳', 160000],
              ['SO-802', '林子軒', '待請款', 95000],
              ['SO-803', '陳語彤', '已入帳', 130000],
              ['SO-804', '林子軒', '已入帳', 190000],
              ['SO-805', '陳語彤', '已入帳', 110000],
              ['SO-806', '張哲維', '已入帳', 260000],
            ],
            startRow: 1,
            extraCells: {
              F1: '查詢業務',
              G1: '達標門檻',
              F2: '林子軒',
              G2: 300000,
              F4: '業務獎金',
            },
          },
          expected: 28000,
        },
        {
          id: 'zh-unqualified',
          label: '變動測資：陳語彤已入帳 240,000 < 300,000 -> 未達標回傳 0',
          grid: {
            headers: ['訂單編號', '業務姓名', '款項狀態', '訂單金額'],
            rows: [
              ['SO-801', '林子軒', '已入帳', 160000],
              ['SO-802', '林子軒', '待請款', 95000],
              ['SO-803', '陳語彤', '已入帳', 130000],
              ['SO-804', '林子軒', '已入帳', 190000],
              ['SO-805', '陳語彤', '已入帳', 110000],
              ['SO-806', '張哲維', '已入帳', 260000],
            ],
            startRow: 1,
            extraCells: {
              F1: '查詢業務',
              G1: '達標門檻',
              F2: '陳語彤',
              G2: 300000,
              F4: '業務獎金',
            },
          },
          expected: 0,
        },
        {
          id: 'zh-boundary',
          label: '變動測資：張哲維已入帳 260,000 剛好等於門檻 260,000（驗證 >=）-> 獎金 20,800',
          grid: {
            headers: ['訂單編號', '業務姓名', '款項狀態', '訂單金額'],
            rows: [
              ['SO-801', '林子軒', '已入帳', 160000],
              ['SO-802', '林子軒', '待請款', 95000],
              ['SO-803', '陳語彤', '已入帳', 130000],
              ['SO-804', '林子軒', '已入帳', 190000],
              ['SO-805', '陳語彤', '已入帳', 110000],
              ['SO-806', '張哲維', '已入帳', 260000],
            ],
            startRow: 1,
            extraCells: {
              F1: '查詢業務',
              G1: '達標門檻',
              F2: '張哲維',
              G2: 260000,
              F4: '業務獎金',
            },
          },
          expected: 20800,
        },
      ],
      hints: [
        '先寫出多條件實收業績：SUMIFS(D2:D7, B2:B7, F2, C2:C7, "已入帳")，記得加總範圍 D2:D7 要放第 1 個參數。',
        '將該 SUMIFS 放入 IF 判斷是否 >= G2：成立時回傳 SUMIFS(...)*0.08（或 *8%），不成立時回傳 0。',
      ],
      referenceSolution: {
        formula:
          '=IF(SUMIFS(D2:D7, B2:B7, F2, C2:C7, "已入帳")>=G2, SUMIFS(D2:D7, B2:B7, F2, C2:C7, "已入帳")*0.08, 0)',
        alternativeFormulas: [
          '=IF(SUMIFS(D2:D7, B2:B7, F2, C2:C7, "已入帳")>=G2, SUMIFS(D2:D7, B2:B7, F2, C2:C7, "已入帳")*8%, 0)',
          '=IF(SUMIFS($D$2:$D$7, $B$2:$B$7, F2, $C$2:$C$7, "已入帳")>=G2, SUMIFS($D$2:$D$7, $B$2:$B$7, F2, $C$2:$C$7, "已入帳")*0.08, 0)',
        ],
        explanation:
          'SUMIFS 先依業務姓名 F2 與狀態 "已入帳" 篩出實收金額（林子軒為 160,000 + 190,000 = 350,000，自動排除待請款）；外層 IF 比較實收業績是否 >= G2，達標即乘上 0.08 核發 28,000，未達標則回傳 0。',
        versionCompatibility:
          'IF 與 SUMIFS 自 Excel 2007 起至 Excel 365 與 Google Sheets 皆 100% 相容。若實務上在 Excel 365 想避免重複寫兩次 SUMIFS，可在新版檔案改用 LET 宣告暫存變數；但在跨版本共用報表中，直接搭配 IF + SUMIFS 最穩定。',
      },
      commonMistakes: [
        {
          formula:
            '=IF(SUMIFS(D2:D7, B2:B6, F2, C2:C7, "已入帳")>=G2, SUMIFS(D2:D7, B2:B7, F2, C2:C7, "已入帳")*0.08, 0)',
          expectedRuleId: 'SUMIFS_ARG_ORDER_OR_MISMATCH',
        },
        {
          formula: '=IF(SUMIF(B2:B7, F2, D2:D7)>=G2, SUMIF(B2:B7, F2, D2:D7)*0.08, 0)',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: '=28000',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },

    'en-US': {
      title: 'Approved Overtime Stipend Check (IF + SUMIFS)',
      scenario:
        'You are a payroll coordinator at Redwood Field Services computing weekly overtime stipends. Technicians log multiple shifts per week, but only "Approved" shifts count toward overtime. Any approved hours strictly above the weekly threshold earn $45 per overtime hour.',
      prompt:
        'The target Technician is in F2 and the weekly hour threshold is in G2. In target cell G4, combine IF and SUMIFS to total Hours (D2:D7) where Technician (B2:B7) equals F2 and Status (C2:C7) is "Approved": if approved hours exceed G2, return (approved hours - G2) * 45; otherwise return 0.',
      targetCell: 'G4',
      formulaBlocks: [
        '=IF(',
        'SUMIFS(',
        'D2:D7',
        'B2:B7',
        'F2',
        'C2:C7',
        '"Approved"',
        '>',
        'G2',
        '*45',
        '0',
        ',',
        ')',
      ],
      dataset: {
        sheetName: 'Weekly_Timesheets',
        headers: ['Shift ID', 'Technician', 'Status', 'Hours'],
        rows: [
          ['SH-101', 'Maya Lin', 'Approved', 24],
          ['SH-102', 'Maya Lin', 'Pending', 8],
          ['SH-103', 'Devon Brooks', 'Approved', 18],
          ['SH-104', 'Maya Lin', 'Approved', 22],
          ['SH-105', 'Devon Brooks', 'Approved', 20],
          ['SH-106', 'Elena Cruz', 'Approved', 40],
        ],
        startRow: 1,
        extraCells: {
          F1: 'Technician',
          G1: 'OT Threshold',
          F2: 'Maya Lin',
          G2: 40,
          F4: 'OT Stipend',
        },
      },
      testCases: [
        {
          id: 'en-overtime',
          label: 'Primary case: Maya Lin has 46 Approved hrs (excludes 8 Pending) -> (46 - 40) * 45 = 270',
          grid: {
            headers: ['Shift ID', 'Technician', 'Status', 'Hours'],
            rows: [
              ['SH-101', 'Maya Lin', 'Approved', 24],
              ['SH-102', 'Maya Lin', 'Pending', 8],
              ['SH-103', 'Devon Brooks', 'Approved', 18],
              ['SH-104', 'Maya Lin', 'Approved', 22],
              ['SH-105', 'Devon Brooks', 'Approved', 20],
              ['SH-106', 'Elena Cruz', 'Approved', 40],
            ],
            startRow: 1,
            extraCells: {
              F1: 'Technician',
              G1: 'OT Threshold',
              F2: 'Maya Lin',
              G2: 40,
              F4: 'OT Stipend',
            },
          },
          expected: 270,
        },
        {
          id: 'en-under-threshold',
          label: 'Dynamic case: Devon Brooks has 38 Approved hrs (<= 40) -> 0',
          grid: {
            headers: ['Shift ID', 'Technician', 'Status', 'Hours'],
            rows: [
              ['SH-101', 'Maya Lin', 'Approved', 24],
              ['SH-102', 'Maya Lin', 'Pending', 8],
              ['SH-103', 'Devon Brooks', 'Approved', 18],
              ['SH-104', 'Maya Lin', 'Approved', 22],
              ['SH-105', 'Devon Brooks', 'Approved', 20],
              ['SH-106', 'Elena Cruz', 'Approved', 40],
            ],
            startRow: 1,
            extraCells: {
              F1: 'Technician',
              G1: 'OT Threshold',
              F2: 'Devon Brooks',
              G2: 40,
              F4: 'OT Stipend',
            },
          },
          expected: 0,
        },
        {
          id: 'en-exact-threshold',
          label: 'Boundary case: Elena Cruz has exactly 40 Approved hrs (not > 40) -> 0',
          grid: {
            headers: ['Shift ID', 'Technician', 'Status', 'Hours'],
            rows: [
              ['SH-101', 'Maya Lin', 'Approved', 24],
              ['SH-102', 'Maya Lin', 'Pending', 8],
              ['SH-103', 'Devon Brooks', 'Approved', 18],
              ['SH-104', 'Maya Lin', 'Approved', 22],
              ['SH-105', 'Devon Brooks', 'Approved', 20],
              ['SH-106', 'Elena Cruz', 'Approved', 40],
            ],
            startRow: 1,
            extraCells: {
              F1: 'Technician',
              G1: 'OT Threshold',
              F2: 'Elena Cruz',
              G2: 40,
              F4: 'OT Stipend',
            },
          },
          expected: 0,
        },
        {
          id: 'en-lower-threshold',
          label: 'Dynamic case: Elena Cruz 40 Approved hrs against 36-hr threshold -> (40 - 36) * 45 = 180',
          grid: {
            headers: ['Shift ID', 'Technician', 'Status', 'Hours'],
            rows: [
              ['SH-101', 'Maya Lin', 'Approved', 24],
              ['SH-102', 'Maya Lin', 'Pending', 8],
              ['SH-103', 'Devon Brooks', 'Approved', 18],
              ['SH-104', 'Maya Lin', 'Approved', 22],
              ['SH-105', 'Devon Brooks', 'Approved', 20],
              ['SH-106', 'Elena Cruz', 'Approved', 40],
            ],
            startRow: 1,
            extraCells: {
              F1: 'Technician',
              G1: 'OT Threshold',
              F2: 'Elena Cruz',
              G2: 36,
              F4: 'OT Stipend',
            },
          },
          expected: 180,
        },
      ],
      hints: [
        'First compute Approved hours with SUMIFS(D2:D7, B2:B7, F2, C2:C7, "Approved").',
        'Wrap it in IF(approved > G2, (approved - G2)*45, 0) — remember parentheses around the subtraction before multiplying by 45.',
      ],
      referenceSolution: {
        formula:
          '=IF(SUMIFS(D2:D7, B2:B7, F2, C2:C7, "Approved")>G2, (SUMIFS(D2:D7, B2:B7, F2, C2:C7, "Approved")-G2)*45, 0)',
        alternativeFormulas: [
          '=IF(SUMIFS(D2:D7, B2:B7, F2, C2:C7, "Approved")<=G2, 0, (SUMIFS(D2:D7, B2:B7, F2, C2:C7, "Approved")-G2)*45)',
          '=IF(SUMIFS($D$2:$D$7, $B$2:$B$7, F2, $C$2:$C$7, "Approved")>$G$2, (SUMIFS($D$2:$D$7, $B$2:$B$7, F2, $C$2:$C$7, "Approved")-$G$2)*45, 0)',
        ],
        explanation:
          'SUMIFS totals Approved hours for the technician in F2 (24 + 22 = 46 for Maya Lin, ignoring the 8 Pending hours). IF checks whether that total exceeds the threshold in G2 (40) and multiplies the excess 6 hours by $45 to return 270, or 0 otherwise.',
        versionCompatibility:
          'IF and SUMIFS are supported across Excel 2007 through Excel 365 and Google Sheets. Keeping the formula on IF + SUMIFS guarantees full compatibility even when shared with older desktop Excel workbooks.',
      },
      commonMistakes: [
        {
          formula:
            '=IF(SUMIFS(D2:D7, B2:B6, F2, C2:C7, "Approved")>G2, (SUMIFS(D2:D7, B2:B7, F2, C2:C7, "Approved")-G2)*45, 0)',
          expectedRuleId: 'SUMIFS_ARG_ORDER_OR_MISMATCH',
        },
        {
          formula: '=IF(SUMIF(B2:B7, F2, D2:D7)>G2, (SUMIF(B2:B7, F2, D2:D7)-G2)*45, 0)',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: '=270',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },
  },
};
