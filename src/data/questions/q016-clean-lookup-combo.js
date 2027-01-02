/**
 * Seed Question 16 (Capstone Challenge): Dirty data cleanup + extraction + error-safe lookup.
 * Combines TRIM, LEFT/MID, IFERROR, and VLOOKUP across messy SKU / employee badge strings
 * with varying leading spaces and missing-key fallback verification.
 */
export const q016CleanLookupCombo = {
  id: 'q016-clean-lookup-combo',
  slug: 'clean-extract-iferror-vlookup-combo',
  order: 16,
  difficulty: 'advanced',
  category: 'lookup',
  requiredFunctions: ['TRIM', 'LEFT', 'IFERROR', 'VLOOKUP'],
  tags: ['TRIM', 'LEFT', 'MID', 'IFERROR', 'VLOOKUP', 'data-cleaning', 'combo'],
  locales: {
    'zh-TW': {
      title: '壓軸挑戰：清理髒資料料號後精準查價並容錯',
      scenario:
        '你是台灣精密製造商「立昇工業」的採購管理師。倉管系統匯出的查詢料號常夾帶不規則前後空白與備註文字（例如 "  SKU-204 / 急件  "），直接拿去對照標準料件表會全部查無資料。你需要一氣呵成完成去空白、擷取料號、精準查價與查無料號容錯。',
      prompt:
        '原始料號字串放在 F2。請在目標儲存格 G2 撰寫綜合公式：先用 TRIM 清除 F2 前後多餘空白，再用 LEFT（或 MID）擷取前 7 碼標準料號，接著以 VLOOKUP 從料件表 A2:D7 精準查出第 3 欄的「採購單價」（第 4 參數填 FALSE 或 0）；最外層以 IFERROR 包住，查無此料號時回傳 "查無此料號"。',
      targetCell: 'G2',
      formulaBlocks: [
        '=IFERROR(',
        'VLOOKUP(',
        'LEFT(TRIM(F2),7)',
        'MID(TRIM(F2),1,7)',
        'A2:D7',
        '3',
        'FALSE',
        '"查無此料號"',
        ',',
        ')',
      ],
      dataset: {
        sheetName: '料件採購對照表',
        headers: ['標準料號', '品名規格', '採購單價', '安全庫存'],
        rows: [
          ['SKU-108', '鋁合金散熱座', 680, 120],
          ['SKU-204', '伺服馬達驅動板', 420, 80],
          ['SKU-315', '工業級光學感測器', 1850, 45],
          ['SKU-412', '不鏽鋼固定支架', 290, 200],
          ['SKU-509', '耐高溫矽膠導線', 145, 350],
          ['SKU-621', '防水接頭模組', 530, 150],
        ],
        startRow: 1,
        extraCells: {
          F1: '原始查詢料號',
          F2: '  SKU-204 / 急件  ',
          G1: '查詢採購單價',
        },
      },
      testCases: [
        {
          id: 'zh-two-leading-spaces',
          label: '主測資：含 2 格前導空白與後綴備註（"  SKU-204 / 急件  "）-> 查出單價 420',
          grid: {
            headers: ['標準料號', '品名規格', '採購單價', '安全庫存'],
            rows: [
              ['SKU-108', '鋁合金散熱座', 680, 120],
              ['SKU-204', '伺服馬達驅動板', 420, 80],
              ['SKU-315', '工業級光學感測器', 1850, 45],
              ['SKU-412', '不鏽鋼固定支架', 290, 200],
              ['SKU-509', '耐高溫矽膠導線', 145, 350],
              ['SKU-621', '防水接頭模組', 530, 150],
            ],
            startRow: 1,
            extraCells: {
              F1: '原始查詢料號',
              F2: '  SKU-204 / 急件  ',
              G1: '查詢採購單價',
            },
          },
          expected: 420,
        },
        {
          id: 'zh-one-leading-space',
          label: '變動測資：含 1 格前導空白（" SKU-315 / 常規 "，防跳過 TRIM 硬抓位置）-> 1850',
          grid: {
            headers: ['標準料號', '品名規格', '採購單價', '安全庫存'],
            rows: [
              ['SKU-108', '鋁合金散熱座', 680, 120],
              ['SKU-204', '伺服馬達驅動板', 420, 80],
              ['SKU-315', '工業級光學感測器', 1850, 45],
              ['SKU-412', '不鏽鋼固定支架', 290, 200],
              ['SKU-509', '耐高溫矽膠導線', 145, 350],
              ['SKU-621', '防水接頭模組', 530, 150],
            ],
            startRow: 1,
            extraCells: {
              F1: '原始查詢料號',
              F2: ' SKU-315 / 常規 ',
              G1: '查詢採購單價',
            },
          },
          expected: 1850,
        },
        {
          id: 'zh-no-leading-space',
          label: '變動測資：無前導空白僅有尾端空白（"SKU-108 / 樣品   "）-> 680',
          grid: {
            headers: ['標準料號', '品名規格', '採購單價', '安全庫存'],
            rows: [
              ['SKU-108', '鋁合金散熱座', 680, 120],
              ['SKU-204', '伺服馬達驅動板', 420, 80],
              ['SKU-315', '工業級光學感測器', 1850, 45],
              ['SKU-412', '不鏽鋼固定支架', 290, 200],
              ['SKU-509', '耐高溫矽膠導線', 145, 350],
              ['SKU-621', '防水接頭模組', 530, 150],
            ],
            startRow: 1,
            extraCells: {
              F1: '原始查詢料號',
              F2: 'SKU-108 / 樣品   ',
              G1: '查詢採購單價',
            },
          },
          expected: 680,
        },
        {
          id: 'zh-not-found',
          label: '變動測資：清理後仍查無此料號（"  SKU-999 / 已停產  "），攔截 #N/A 回傳 "查無此料號"',
          grid: {
            headers: ['標準料號', '品名規格', '採購單價', '安全庫存'],
            rows: [
              ['SKU-108', '鋁合金散熱座', 680, 120],
              ['SKU-204', '伺服馬達驅動板', 420, 80],
              ['SKU-315', '工業級光學感測器', 1850, 45],
              ['SKU-412', '不鏽鋼固定支架', 290, 200],
              ['SKU-509', '耐高溫矽膠導線', 145, 350],
              ['SKU-621', '防水接頭模組', 530, 150],
            ],
            startRow: 1,
            extraCells: {
              F1: '原始查詢料號',
              F2: '  SKU-999 / 已停產  ',
              G1: '查詢採購單價',
            },
          },
          expected: '查無此料號',
        },
      ],
      hints: [
        '由內而外拆解：先用 TRIM(F2) 去除前後多餘空白，再用 LEFT(TRIM(F2), 7) 或 MID(TRIM(F2), 1, 7) 取出 7 碼標準料號。',
        '把乾淨的料號當作 VLOOKUP 的第 1 參數：VLOOKUP(LEFT(TRIM(F2), 7), A2:D7, 3, FALSE)。',
        '最外層再套上 IFERROR(..., "查無此料號")，當遇到停產或未建檔料號時就能優雅取代 #N/A。',
      ],
      referenceSolution: {
        formula: '=IFERROR(VLOOKUP(LEFT(TRIM(F2), 7), A2:D7, 3, FALSE), "查無此料號")',
        alternativeFormulas: [
          '=IFERROR(VLOOKUP(MID(TRIM(F2), 1, 7), A2:D7, 3, FALSE), "查無此料號")',
          '=IFERROR(VLOOKUP(LEFT(TRIM(F2), 7), $A$2:$D$7, 3, 0), "查無此料號")',
          '=XLOOKUP(LEFT(TRIM(F2), 7), A2:A7, C2:C7, "查無此料號")',
        ],
        explanation:
          '最內層 TRIM(F2) 清除前後不規則空白，LEFT(..., 7)（或等價的 MID(..., 1, 7)）切出標準 7 碼料號 "SKU-204"；接著 VLOOKUP(..., A2:D7, 3, FALSE) 精準查回第 3 欄採購單價 420；外層 IFERROR 則在料號不存在時攔截 #N/A 並回傳 "查無此料號"。',
        versionCompatibility:
          'TRIM、LEFT、MID、IFERROR 與 VLOOKUP 自 Excel 2007 至 Excel 365 與 Google Sheets 皆 100% 相容，是實務清理髒資料並查表的黃金組合。若環境僅限 Excel 365 或 Google Sheets，亦可使用精簡的 XLOOKUP 替代解。',
      },
      commonMistakes: [
        {
          formula: '=VLOOKUP(LEFT(TRIM(F2), 7), A2:D7, 3, FALSE)',
          expectedRuleId: 'RUNTIME_ERROR_DETAIL',
        },
        {
          formula: '=IFERROR(VLOOKUP(LEFT(TRIM(F2), 7), A2:D7, 3), "查無此料號")',
          expectedRuleId: 'VLOOKUP_MISSING_EXACT_MATCH',
        },
        {
          formula: '=IFERROR(VLOOKUP(LEFT(TRIM(F2), 7), A2:D7, 3, FALSE))',
          expectedRuleId: 'IFERROR_INVALID_ARGS',
        },
      ],
    },

    'en-US': {
      title: 'Capstone Challenge: Clean Dirty Badge ID & Error-Safe VLOOKUP',
      scenario:
        'You are an IT Operations analyst at Summit BioTech reconciling raw access-badge exports. Scanned strings arrive with inconsistent leading/trailing spaces and a trailing shift suffix (e.g., "  EMP-405 | Day  "), causing direct lookups against the HR directory to fail. You need one resilient formula to trim, extract the 7-character Employee ID, look up the Cost Center, and handle unregistered guest badges.',
      prompt:
        'The raw badge string is in F2. In target cell G2, combine TRIM, LEFT (or MID), VLOOKUP, and IFERROR: clean F2 with TRIM, extract the first 7 characters as the Employee ID, perform an exact VLOOKUP over A2:D7 to return column 3 (Cost Center) with FALSE or 0, and wrap everything in IFERROR to return "Unregistered" if no match exists.',
      targetCell: 'G2',
      formulaBlocks: [
        '=IFERROR(',
        'VLOOKUP(',
        'LEFT(TRIM(F2),7)',
        'MID(TRIM(F2),1,7)',
        'A2:D7',
        '3',
        'FALSE',
        '"Unregistered"',
        ',',
        ')',
      ],
      dataset: {
        sheetName: 'Employee_Directory',
        headers: ['Employee ID', 'Full Name', 'Cost Center', 'Site'],
        rows: [
          ['EMP-218', 'Hannah Cho', 'CC-205', 'Boston'],
          ['EMP-312', 'Marcus Vance', 'CC-318', 'Austin'],
          ['EMP-405', 'Priya Patel', 'CC-410', 'Seattle'],
          ['EMP-519', 'Owen Gallagher', 'CC-112', 'Denver'],
          ['EMP-604', 'Sofia Morales', 'CC-520', 'Boston'],
          ['EMP-731', 'Daniel Kim', 'CC-309', 'Seattle'],
        ],
        startRow: 1,
        extraCells: {
          F1: 'Raw Badge Scan',
          F2: '  EMP-405 | Day  ',
          G1: 'Cost Center',
        },
      },
      testCases: [
        {
          id: 'en-two-leading-spaces',
          label: 'Primary case: 2 leading spaces + shift suffix ("  EMP-405 | Day  ") -> "CC-410"',
          grid: {
            headers: ['Employee ID', 'Full Name', 'Cost Center', 'Site'],
            rows: [
              ['EMP-218', 'Hannah Cho', 'CC-205', 'Boston'],
              ['EMP-312', 'Marcus Vance', 'CC-318', 'Austin'],
              ['EMP-405', 'Priya Patel', 'CC-410', 'Seattle'],
              ['EMP-519', 'Owen Gallagher', 'CC-112', 'Denver'],
              ['EMP-604', 'Sofia Morales', 'CC-520', 'Boston'],
              ['EMP-731', 'Daniel Kim', 'CC-309', 'Seattle'],
            ],
            startRow: 1,
            extraCells: {
              F1: 'Raw Badge Scan',
              F2: '  EMP-405 | Day  ',
              G1: 'Cost Center',
            },
          },
          expected: 'CC-410',
        },
        {
          id: 'en-one-leading-space',
          label: 'Dynamic case: 1 leading space (" EMP-218 | Night ", defeats fixed-offset MID without TRIM) -> "CC-205"',
          grid: {
            headers: ['Employee ID', 'Full Name', 'Cost Center', 'Site'],
            rows: [
              ['EMP-218', 'Hannah Cho', 'CC-205', 'Boston'],
              ['EMP-312', 'Marcus Vance', 'CC-318', 'Austin'],
              ['EMP-405', 'Priya Patel', 'CC-410', 'Seattle'],
              ['EMP-519', 'Owen Gallagher', 'CC-112', 'Denver'],
              ['EMP-604', 'Sofia Morales', 'CC-520', 'Boston'],
              ['EMP-731', 'Daniel Kim', 'CC-309', 'Seattle'],
            ],
            startRow: 1,
            extraCells: {
              F1: 'Raw Badge Scan',
              F2: ' EMP-218 | Night ',
              G1: 'Cost Center',
            },
          },
          expected: 'CC-205',
        },
        {
          id: 'en-no-leading-space',
          label: 'Dynamic case: zero leading spaces with trailing padding ("EMP-312 | Remote   ") -> "CC-318"',
          grid: {
            headers: ['Employee ID', 'Full Name', 'Cost Center', 'Site'],
            rows: [
              ['EMP-218', 'Hannah Cho', 'CC-205', 'Boston'],
              ['EMP-312', 'Marcus Vance', 'CC-318', 'Austin'],
              ['EMP-405', 'Priya Patel', 'CC-410', 'Seattle'],
              ['EMP-519', 'Owen Gallagher', 'CC-112', 'Denver'],
              ['EMP-604', 'Sofia Morales', 'CC-520', 'Boston'],
              ['EMP-731', 'Daniel Kim', 'CC-309', 'Seattle'],
            ],
            startRow: 1,
            extraCells: {
              F1: 'Raw Badge Scan',
              F2: 'EMP-312 | Remote   ',
              G1: 'Cost Center',
            },
          },
          expected: 'CC-318',
        },
        {
          id: 'en-not-found',
          label: 'Edge case: cleaned guest badge ("  EMP-999 | Guest  ") triggers #N/A -> "Unregistered"',
          grid: {
            headers: ['Employee ID', 'Full Name', 'Cost Center', 'Site'],
            rows: [
              ['EMP-218', 'Hannah Cho', 'CC-205', 'Boston'],
              ['EMP-312', 'Marcus Vance', 'CC-318', 'Austin'],
              ['EMP-405', 'Priya Patel', 'CC-410', 'Seattle'],
              ['EMP-519', 'Owen Gallagher', 'CC-112', 'Denver'],
              ['EMP-604', 'Sofia Morales', 'CC-520', 'Boston'],
              ['EMP-731', 'Daniel Kim', 'CC-309', 'Seattle'],
            ],
            startRow: 1,
            extraCells: {
              F1: 'Raw Badge Scan',
              F2: '  EMP-999 | Guest  ',
              G1: 'Cost Center',
            },
          },
          expected: 'Unregistered',
        },
      ],
      hints: [
        'Build from the inside out: TRIM(F2) strips stray spaces, and LEFT(TRIM(F2), 7) (or MID(TRIM(F2), 1, 7)) isolates the 7-character Employee ID.',
        'Pass that cleaned ID into VLOOKUP(..., A2:D7, 3, FALSE) to fetch Cost Center from column 3.',
        'Wrap the lookup in IFERROR(..., "Unregistered") so unknown contractor or guest badges return clean text instead of #N/A.',
      ],
      referenceSolution: {
        formula: '=IFERROR(VLOOKUP(LEFT(TRIM(F2), 7), A2:D7, 3, FALSE), "Unregistered")',
        alternativeFormulas: [
          '=IFERROR(VLOOKUP(MID(TRIM(F2), 1, 7), A2:D7, 3, FALSE), "Unregistered")',
          '=IFERROR(VLOOKUP(LEFT(TRIM(F2), 7), $A$2:$D$7, 3, 0), "Unregistered")',
          '=XLOOKUP(LEFT(TRIM(F2), 7), A2:A7, C2:C7, "Unregistered")',
        ],
        explanation:
          'TRIM(F2) removes inconsistent outer spaces, LEFT(..., 7) (or equivalent MID(..., 1, 7)) extracts the clean 7-character ID "EMP-405", VLOOKUP(..., A2:D7, 3, FALSE) matches column A exactly to return Cost Center "CC-410", and IFERROR catches #N/A for missing IDs to return "Unregistered".',
        versionCompatibility:
          'TRIM, LEFT, MID, IFERROR, and VLOOKUP are supported from Excel 2007 through Excel 365 and Google Sheets, making this pattern universally portable. On Excel 365 or Google Sheets, you can also simplify the outer layers using the XLOOKUP alternative.',
      },
      commonMistakes: [
        {
          formula: '=VLOOKUP(LEFT(TRIM(F2), 7), A2:D7, 3, FALSE)',
          expectedRuleId: 'RUNTIME_ERROR_DETAIL',
        },
        {
          formula: '=IFERROR(VLOOKUP(LEFT(TRIM(F2), 7), A2:D7, 3), "Unregistered")',
          expectedRuleId: 'VLOOKUP_MISSING_EXACT_MATCH',
        },
        {
          formula: '=IFERROR(VLOOKUP(LEFT(TRIM(F2), 7), A2:D7, 3, FALSE))',
          expectedRuleId: 'IFERROR_INVALID_ARGS',
        },
      ],
    },
  },
};
