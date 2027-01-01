# FxDrill System Specification (`SYSTEM_SPEC.md`)
> 版本：v1.0 (Phase 0–1 基準) | 最後更新：2027-01-01 | 網域：`fxdrill.lowkeylab.app` | 授權：MIT

---

## 1. 專案定位與不可違反紅線

FxDrill 是一款全免費、零金流、零售後壓力的中英雙語 Excel 刷題與公式診斷 Web 應用，定位為 `lowkeylab.app` 個人技術作品集與公開學習工具。

### 1.1 硬性合規限制
1. **命名一致性**：全專案（HTML Title、Metadata、`docs/`、`package.json`、`public/llms.txt`）統一使用 **FxDrill**，不得殘留舊暫定名。
2. **零金流與無付費牆**：禁止存在任何金流串接、License 驗證、付費彈窗、登入牆或免費/Pro 權限分級，亦不設 `/refund` 頁面。
3. **純靜態贊助入口**：僅在「頂部導覽列右側（極簡低調）」、「頁尾」與「完成解題卡片」提供靜態外部超連結（`<a href="..." target="_blank" rel="noopener noreferrer">`）導向 Buy Me a Coffee / Ko-fi，並清楚標示「純自願贊助、無對價關係」（EN: "Voluntary support only — no paid features or quid pro quo"）。
4. **MIT 商業相容引擎**：嚴禁引入 HyperFormula（GPLv3）。所有公式解析與求值皆經由 `FormulaEngineAdapter` 介面隔離，底層採用自建零依賴、MIT 授權的安全 AST 求值器。
5. **潔淨法務路由**：僅提供 `/privacy`、`/terms`、`/support`。

---

## 2. 專案目錄架構

```text
fxdrill/
├── docs/
│   ├── ROADMAP.md                # Single Source of Truth 進度與決策
│   ├── SYSTEM_SPEC.md            # 本架構與介面規格書
│   └── SESSION_LOG.md            # 每次開發交接與驗證紀錄
├── public/
│   └── llms.txt                  # AI/搜尋引擎標準化專案說明（CI 同步檢查）
├── src/
│   ├── config/
│   │   └── appConfig.js          # 網域、贊助外連、AI 冷卻與日上限常數
│   ├── engine/
│   │   ├── FormulaEngineAdapter.d.ts  # Adapter 介面與型別契約
│   │   ├── FormulaEngineAdapter.js    # 抽象基類、白名單與共用型別工具
│   │   ├── SafeAstFormulaEngine.js    # MIT 零依賴安全 AST 求值器實作
│   │   ├── tokenizer.js               # 詞法分析器（含座標/範圍/字串/全形偵測）
│   │   ├── parser.js                  # 遞迴下降語法分析器（AST 建構）
│   │   ├── functions.js               # 14 個白名單函數精準實作
│   │   ├── errors.js                  # Excel 標準錯誤型別 (#N/A, #VALUE! 等)
│   │   └── index.js                   # 預設引擎匯出與工廠函數
│   ├── diagnostics/
│   │   ├── index.d.ts                 # 診斷系統型別定義
│   │   ├── layer1Rules.js             # Layer 1 本地靜態語法/陷阱規則引擎
│   │   ├── diagnosisCache.js          # Layer 1 本地 LRU 快取（支援自訂儲存）
│   │   └── index.js                   # 三層診斷協調器入口（Phase 1 啟用 L1 + L3 降級）
│   ├── data/
│   │   └── questions/
│   │       ├── index.js               # 題庫註冊表
│   │       ├── q001-sumifs-revenue.js # 種子題 1：多條件營收彙總 (SUMIFS)
│   │       ├── q002-index-match-lookup.js # 種子題 2：雙向精準查表 (INDEX + MATCH / VLOOKUP)
│   │       └── q003-text-cleaning-ifs.js  # 種子題 3：文字清理與分級標記 (TRIM + LEFT/MID + IFS/IF + CONCAT)
│   └── main.js                        # Phase 2 前端 SPA 進入點佔位
├── scripts/
│   └── validate_bank.mjs              # 題庫 Schema、引擎實測、Layer 1 與合規自動化驗證
├── tests/
│   └── engine.test.mjs                # 核心引擎與 Layer 1 單元測試 (node --test)
├── index.html                         # SPA HTML 骨架（含雙語 SEO Metadata）
├── package.json                       # ESM 設定與驗證/開發腳本
└── LICENSE                            # MIT License
```

> **設計說明**：`src/engine/`、`src/diagnostics/` 與 `src/data/` 採用標準 ESM (`.js`) 搭配 `.d.ts` 型別宣告，確保 `node scripts/validate_bank.mjs` 與 `node --test` 可在任意 Node 20+ 環境零建置、零依賴直接執行，同時在 Phase 2 串接 Vite + TypeScript 前端時具備完整型別檢查。

---

## 3. 核心公式引擎規格 (`FormulaEngineAdapter`)

### 3.1 Adapter 介面契約
所有公式執行與語法檢查必須透過 `FormulaEngineAdapter`，禁止 UI 或驗證腳本直接依賴特定解析器實作細節：

```ts
export interface FormulaEngineAdapter {
  readonly name: string;
  readonly license: 'MIT';
  getSupportedFunctions(): readonly string[];
  validateSyntax(formula: string): SyntaxValidationResult;
  extractFunctions(formula: string): string[];
  evaluate(formula: string, grid: SheetGrid, options?: EvaluateOptions): EvaluationResult;
  evaluateAgainstTestCases(
    formula: string,
    testCases: readonly QuestionTestCase[]
  ): TestSuiteResult;
}
```

### 3.2 14 個白名單函數鎖定清單
僅支援下列 14 個核心函數（大小寫不敏感，非白名單一律回傳 `#NAME?`）：
- **聚合與條件彙總**：`SUM`, `SUMIFS`, `COUNTIFS`
- **邏輯判斷**：`IF`, `IFS`
- **查表參照**：`VLOOKUP`, `INDEX`, `MATCH`
- **文字處理與格式化**：`LEFT`, `RIGHT`, `MID`, `TRIM`, `TEXT`, `CONCAT`

### 3.3 支援語法與安全邊界
- **儲存格參照**：`A1`、`$A$1`、`$A1`、`A$1`、範圍 `A1:D20`（支援反向範圍自動正規化如 `B5:A1` → `A1:B5`）。
- **運算子優先權（由低至高）**：
  1. 比較：`=`, `<>`, `<`, `<=`, `>`, `>=`（文字比較不區分大小寫，對齊 Excel）
  2. 文字串接：`&`
  3. 加減：`+`, `-`
  4. 乘除：`*`, `/`
  5. 次方：`^`
  6. 一元正負：`+x`, `-x`
  7. 百分比後綴：`x%`（等同 `x / 100`）
- **條件表達式（`SUMIFS` / `COUNTIFS`）**：
  - 支援比較運算子前綴：`>`, `>=`, `<`, `<=`, `<>`, `=`
  - 支援萬用字元：`*`（任意字元序列）、`?`（單一字元）、`~*` / `~?`（跳脫字元）
  - 支援日期字串與數字自動對齊比較
- **安全防護**：
  - 禁止使用 `eval`、`new Function` 或動態程式碼執行
  - 公式最大長度限制：500 字元
  - 最大 AST 巢狀深度：32 層
  - 單次範圍展開最大儲存格數：10,000 格
  - 浮點數答案比對容差：預設 `1e-6`（避免 IEEE-754 如 `0.1 + 0.2` 誤判）

---

## 4. 三層 AI 防爆量診斷架構

### 4.1 層級分工
| 層級 | 執行位置 | 延遲 / 成本 | 確定性標記 | 職責 |
| --- | --- | --- | --- | --- |
| **Layer 1** | 前端本地 | 0 ms / \$0 | `certainty: "fact"`（確定事實）或 `"hint"` | 本地快取命中 + 靜態語法/陷阱規則 + 引擎實際錯誤碼定位 |
| **Layer 2** | Cloudflare Worker `/api/diagnose` (Phase 3) | ~1–3 s / 免費層 | `certainty: "ai_suggestion"` | 呼叫 Groq / Gemini Flash 分析語意邏輯錯誤；前端 10 秒冷卻 + 每日次數上限 |
| **Layer 3** | 前端與 Worker 共用降級邏輯 | 0 ms / \$0 | `certainty: "reference_fallback"` | 遇 HTTP 429、5xx、逾時或額度耗盡時，無縫回傳題庫預寫最佳解與新舊版相容性說明 |

### 4.2 Layer 1 確定事實規則清單（v1）
1. `MISSING_LEADING_EQUALS`：公式未以 `=` 開頭。
2. `FULLWIDTH_CHARACTERS`：偵測到全形符號（`＝`、`（`、`）`、`，`、`「`、`」`、`“`、`”`）。
3. `UNBALANCED_PARENTHESES`：左右括號數量不符或順序錯置。
4. `UNCLOSED_STRING`：雙引號字串未正確閉合。
5. `UNSUPPORTED_FUNCTION`：使用非 14 白名單函數（例如 `XLOOKUP`、`SUMIF`、`COUNTIF`、`CONCATENATE`），主動建議白名單對應解法。
6. `VLOOKUP_MISSING_EXACT_MATCH`：`VLOOKUP` 僅提供 3 個參數，提醒省略第 4 參數會預設近似比對導致誤查。
7. `VLOOKUP_INVALID_COL_INDEX`：`VLOOKUP` 第 3 參數小於 1 或超出查找範圍欄數。
8. `MATCH_MISSING_MATCH_TYPE`：`MATCH` 僅提供 2 個參數，提醒省略第 3 參數預設為 `1`（需遞增排序）。
9. `SUMIFS_ARG_ORDER_OR_MISMATCH`：`SUMIFS` 參數數量異常（需為 `3, 5, 7...`）或加總範圍與條件範圍列數/欄數不一致，或疑似將 `SUMIF` 參數順序（條件區間在前）誤用於 `SUMIFS`。
10. `COUNTIFS_ARG_MISMATCH`：`COUNTIFS` 參數非成對出現或各條件範圍維度不一致。
11. `IFS_MISSING_FALLBACK`：`IFS` 參數非偶數，或缺少 `TRUE` 保底條件可能導致 `#N/A`。
12. `RUNTIME_ERROR_DETAIL`：針對引擎回傳之 `#DIV/0!`、`#N/A`、`#VALUE!`、`#REF!`、`#NAME?`、`#NUM!` 提供確定事實說明。
13. `HARDCODED_CONSTANT`：使用者未參照任何儲存格或未使用必要函數（疑似直接填入硬編碼答案）。

---

## 5. 雙語題庫資料規格

每道題目在 `src/data/questions/` 皆須遵循統一結構，且切換 `zh-TW` / `en-US` 時**同步切換商業情境、欄位名稱與表格資料集**：

- `id`：全域唯一識別碼（如 `q001-sumifs-revenue`）
- `difficulty`：`'beginner' | 'intermediate' | 'advanced'`
- `category`：主題分類（如 `'aggregation'`, `'lookup'`, `'text-logic'`）
- `requiredFunctions`：本題訓練目標函數清單（須為 14 白名單子集）
- `locales['zh-TW']` & `locales['en-US']`：
  - `title`：題目標題
  - `scenario`：貼近當地職場脈絡的商業背景（繁中為台灣/亞太企業情境；英文為歐美/國際 SaaS 或零售情境）
  - `prompt`：明確的計算目標與預期輸出格式
  - `targetCell`：使用者撰寫公式的目標儲存格（如 `F2`）
  - `formulaBlocks`：手機端（`< 768px`）點選插入輔助鈕清單
  - `dataset`：`{ sheetName, headers, rows, startRow: 1 }`（第 1 列為欄位標題，第 2 列起為資料）
  - `testCases`：至少 2 組測資（主測資 + 變動資料集驗證，確保無法靠硬編碼常數通過）
  - `hints`：2–3 階漸進提示
  - `referenceSolution`：
    - `formula`：最佳標準解
    - `alternativeFormulas`：其他等價解法（亦須通過全數測資）
    - `explanation`：逐步拆解說明
    - `versionCompatibility`：Excel 2016 / 2019 / 365 / Google Sheets 相容性提示（供 Layer 3 降級顯示）
  - `commonMistakes`：供自動化測試驗證 Layer 1 規則可準確命中之錯誤公式樣本

---

## 6. 純前端狀態與進度匯出規格（Phase 2 預留）

- 儲存位置：`localStorage['fxdrill_progress_v1']`
- 資料欄位：
  - `schemaVersion`: `1`
  - `locale`: `'zh-TW' | 'en-US'`
  - `solved`: `Record<questionId, { bestFormula, attempts, solvedAt }>`
  - `streak`: `{ current, longest, lastSolvedDate }`（以使用者本地日期 `YYYY-MM-DD` 計算）
  - `aiUsage`: `{ date, count, lastRequestedAt }`
- 匯出/匯入：提供純 JSON 檔案下載與上傳匯入，匯入前進行 Schema 與型別安全驗證。

---

## 7. 自動化驗證門檻

每次提交或完成階段任務，必須通過：
1. `node scripts/validate_bank.mjs`（Exit code `0`）：驗證題庫 Schema、白名單函數、雙語全測資執行、防硬編碼、Layer 1 錯誤樣本命中與禁用字詞合規檢查。
2. `node --test tests/engine.test.mjs`（Exit code `0`）：驗證 14 個白名單函數邊界案例、AST 安全限制與 Layer 1 快取/規則。
