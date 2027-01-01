/**
 * Seed Question 4: Multi-criteria order / support ticket counting using COUNTIFS.
 * Bilingual scenarios & datasets switch completely between zh-TW and en-US.
 */
export const q004CountifsOrders = {
  id: 'q004-countifs-orders',
  slug: 'countifs-multi-criteria-tickets',
  order: 4,
  difficulty: 'beginner',
  category: 'aggregation',
  requiredFunctions: ['COUNTIFS'],
  tags: ['COUNTIFS', 'multi-criteria', 'operations', 'sla'],
  locales: {
    'zh-TW': {
      title: '多條件電商客服逾期工單計數',
      scenario:
        '你是台灣生活選物電商「好日選物」的客服主管。週會前需要從客服工單清單中，盤點「物流配送」分類裡尚未結案、且已超過 24 小時 SLA 等待時限的案件總筆數，評估是否調度支援人力。',
      prompt:
        '請在目標儲存格 F2 撰寫公式，計算「問題分類」（B2:B9）為「物流配送」、「處理狀態」（C2:C9）不等於「已結案」（"<>已結案"）、且「等待時數」（D2:D9）大於 24（">24"）的工單筆數。',
      targetCell: 'F2',
      formulaBlocks: ['=COUNTIFS(', 'B2:B9', '"物流配送"', 'C2:C9', '"<>已結案"', 'D2:D9', '">24"', ',', ')'],
      dataset: {
        sheetName: '客服工單清單',
        headers: ['工單編號', '問題分類', '處理狀態', '等待時數'],
        rows: [
          ['CS-301', '物流配送', '處理中', 30],
          ['CS-302', '帳務退款', '處理中', 48],
          ['CS-303', '物流配送', '已結案', 36],
          ['CS-304', '物流配送', '待回覆', 24],
          ['CS-305', '物流配送', '待回覆', 28],
          ['CS-306', '商品瑕疵', '處理中', 40],
          ['CS-307', '物流配送', '處理中', 52],
          ['CS-308', '物流配送', '處理中', 12],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'zh-main',
          label: '主測資：好日選物本週客服工單明細（含剛好 24 小時邊界值）',
          grid: {
            headers: ['工單編號', '問題分類', '處理狀態', '等待時數'],
            rows: [
              ['CS-301', '物流配送', '處理中', 30],
              ['CS-302', '帳務退款', '處理中', 48],
              ['CS-303', '物流配送', '已結案', 36],
              ['CS-304', '物流配送', '待回覆', 24],
              ['CS-305', '物流配送', '待回覆', 28],
              ['CS-306', '商品瑕疵', '處理中', 40],
              ['CS-307', '物流配送', '處理中', 52],
              ['CS-308', '物流配送', '處理中', 12],
            ],
            startRow: 1,
          },
          expected: 3,
        },
        {
          id: 'zh-shifted',
          label: '變動測資：含 25 小時臨界值與多筆未結案配送案件',
          grid: {
            headers: ['工單編號', '問題分類', '處理狀態', '等待時數'],
            rows: [
              ['CS-401', '物流配送', '待回覆', 25],
              ['CS-402', '物流配送', '已結案', 60],
              ['CS-403', '物流配送', '處理中', 24],
              ['CS-404', '物流配送', '處理中', 32],
              ['CS-405', '帳務退款', '待回覆', 50],
              ['CS-406', '物流配送', '待派單', 41],
              ['CS-407', '物流配送', '待回覆', 29],
              ['CS-408', '物流配送', '處理中', 18],
            ],
            startRow: 1,
          },
          expected: 4,
        },
      ],
      hints: [
        'COUNTIFS 參數皆為成對的「條件範圍, 條件」，且所有條件範圍的起始列與結束列必須完全一致（皆為第 2 列到第 9 列）。',
        '排除「已結案」的寫法為 "<>已結案"；超過 24 小時（不含剛好 24）需寫成 ">24"。',
      ],
      referenceSolution: {
        formula: '=COUNTIFS(B2:B9, "物流配送", C2:C9, "<>已結案", D2:D9, ">24")',
        alternativeFormulas: [
          '=COUNTIFS($B$2:$B$9,"物流配送",$C$2:$C$9,"<>已結案",$D$2:$D$9,">24")',
        ],
        explanation:
          'COUNTIFS 同時比對三組條件：B2:B9 等於 "物流配送"、C2:C9 不等於 "已結案"（"<>已結案"），以及 D2:D9 嚴格大於 24（">24"）。主測資中符合條件的為 CS-301、CS-305 與 CS-307，共 3 筆（CS-304 剛好 24 小時不計入）。',
        versionCompatibility:
          'COUNTIFS 支援 Excel 2007 以上所有版本、Excel 365 與 Google Sheets，即使只有單一條件也能取代 COUNTIF，避免跨表擴充條件時重寫函數名稱。',
      },
      commonMistakes: [
        {
          formula: '=COUNTIF(B2:B9, "物流配送")',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: '=COUNTIFS(B2:B9, "物流配送", C2:C8, "<>已結案", D2:D9, ">24")',
          expectedRuleId: 'COUNTIFS_ARG_MISMATCH',
        },
        {
          formula: '=3',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },

    'en-US': {
      title: 'Multi-Criteria Open Support Ticket Count',
      scenario:
        'You are a Support Operations Manager at HarborDesk, a cloud helpdesk platform. Before the weekly standup, you need to count how many High-priority tickets remain open (Status is not "Closed") and have breached the 12-hour SLA threshold.',
      prompt:
        'In target cell F2, write a COUNTIFS formula to count rows where Priority (B2:B9) is "High", Status (C2:C9) is not "Closed" ("<>Closed"), and Open Hours (D2:D9) is strictly greater than 12 (">12").',
      targetCell: 'F2',
      formulaBlocks: ['=COUNTIFS(', 'B2:B9', '"High"', 'C2:C9', '"<>Closed"', 'D2:D9', '">12"', ',', ')'],
      dataset: {
        sheetName: 'Support_Queue',
        headers: ['Ticket ID', 'Priority', 'Status', 'Open Hours'],
        rows: [
          ['TKT-501', 'High', 'Open', 18],
          ['TKT-502', 'Medium', 'Open', 26],
          ['TKT-503', 'High', 'Closed', 30],
          ['TKT-504', 'High', 'Escalated', 12],
          ['TKT-505', 'High', 'Escalated', 15],
          ['TKT-506', 'Low', 'Open', 40],
          ['TKT-507', 'High', 'Open', 8],
          ['TKT-508', 'High', 'Pending', 22],
        ],
        startRow: 1,
      },
      testCases: [
        {
          id: 'en-main',
          label: 'Primary dataset: HarborDesk ticket queue (12-hour boundary excluded)',
          grid: {
            headers: ['Ticket ID', 'Priority', 'Status', 'Open Hours'],
            rows: [
              ['TKT-501', 'High', 'Open', 18],
              ['TKT-502', 'Medium', 'Open', 26],
              ['TKT-503', 'High', 'Closed', 30],
              ['TKT-504', 'High', 'Escalated', 12],
              ['TKT-505', 'High', 'Escalated', 15],
              ['TKT-506', 'Low', 'Open', 40],
              ['TKT-507', 'High', 'Open', 8],
              ['TKT-508', 'High', 'Pending', 22],
            ],
            startRow: 1,
          },
          expected: 3,
        },
        {
          id: 'en-shifted',
          label: 'Edge dataset: 13-hour breach included & more closed tickets',
          grid: {
            headers: ['Ticket ID', 'Priority', 'Status', 'Open Hours'],
            rows: [
              ['TKT-601', 'High', 'Open', 13],
              ['TKT-602', 'High', 'Closed', 45],
              ['TKT-603', 'High', 'Pending', 12],
              ['TKT-604', 'Medium', 'Escalated', 20],
              ['TKT-605', 'High', 'Escalated', 19],
              ['TKT-606', 'High', 'Open', 9],
              ['TKT-607', 'Low', 'Open', 36],
              ['TKT-608', 'High', 'Closed', 16],
            ],
            startRow: 1,
          },
          expected: 2,
        },
      ],
      hints: [
        'COUNTIFS takes paired (criteria_range, criteria) arguments, and every criteria range must have identical row bounds (rows 2 to 9).',
        'Use "<>Closed" to exclude closed tickets and ">12" for strictly greater than 12 hours.',
      ],
      referenceSolution: {
        formula: '=COUNTIFS(B2:B9, "High", C2:C9, "<>Closed", D2:D9, ">12")',
        alternativeFormulas: [
          '=COUNTIFS($B$2:$B$9,"High",$C$2:$C$9,"<>Closed",$D$2:$D$9,">12")',
        ],
        explanation:
          'COUNTIFS counts rows matching all three conditions simultaneously: Priority="High", Status<>"Closed", and Open Hours>12. In the primary dataset, TKT-501, TKT-505, and TKT-508 qualify (3 tickets; TKT-504 at exactly 12 hours does not).',
        versionCompatibility:
          'COUNTIFS works across Excel 2007+, Excel 365, and Google Sheets, and cleanly replaces COUNTIF for both single- and multi-criteria counting.',
      },
      commonMistakes: [
        {
          formula: '=COUNTIF(B2:B9, "High")',
          expectedRuleId: 'UNSUPPORTED_FUNCTION',
        },
        {
          formula: '=COUNTIFS(B2:B9, "High", C2:C9)',
          expectedRuleId: 'COUNTIFS_ARG_MISMATCH',
        },
        {
          formula: '=3',
          expectedRuleId: 'HARDCODED_CONSTANT',
        },
      ],
    },
  },
};
