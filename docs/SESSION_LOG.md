# FxDrill Session Log

---

## Session 1 — 2027-01-01 (Phase 0 + Phase 1 完成)
- **負責角色**：Track A 執行開發工程師
- **交付成果**：
  - **Phase 0 骨架與文件**：建立/更新 `docs/ROADMAP.md`、`docs/SYSTEM_SPEC.md`、`docs/SESSION_LOG.md`、`package.json`、`LICENSE`、`index.html`、`public/llms.txt`、`src/config/appConfig.js`。
  - **Phase 1 核心引擎（MIT 零依賴安全 AST）**：建立 `FormulaEngineAdapter` 與 `SafeAstFormulaEngine`（14 個白名單函數、`IF`/`IFS` 惰性求值、安全上限）。
  - **Layer 1 診斷與 Layer 3 降級**：建立 `DiagnosisCache`、14 條靜態確定事實/提示規則與 `buildLayer3Fallback()`。
  - **3 道中英雙語種子題**：`q001-sumifs-revenue`、`q002-index-match-lookup`、`q003-text-cleaning-ifs`。
  - **自動化驗證**：`validate_bank.mjs`（28 組測資、18 組陷阱）PASS、`engine.test.mjs` 11/11 PASS。

---

## Session 2 — 2027-01-01 (Phase 2 完成)
- **負責角色**：Track A 執行開發工程師
- **交付成果**：
  - **純前端進度與 JSON 匯出/匯入**：建立 `src/state/progressStore.js`（`localStorage['fxdrill_progress_v1']`、跨日/同日/斷鏈 Streak 計算、雙語草稿隔離、嚴格 Schema 校驗之 JSON 匯出與匯入）。
  - **桌面三欄式 + 手機端（`< 768px`）公式積木 UI**：
    - 建立 `src/ui/appController.js`、`src/ui/spreadsheetView.js`、`src/i18n/uiStrings.js`、`src/styles/main.css`
    - 支援語言切換即時同步切換商業情境、互動 A1 資料表與測資，並保留各語系草稿
    - 行動端 `< 768px` 預設顯示「公式積木點選插入輔助鈕」（點擊即於游標處插入）
    - 僅於「頂部導覽列右側（極簡低調）」、「頁尾」與「完成解題卡片」放置純靜態外部贊助連結（`target="_blank" rel="noopener noreferrer"`），並清楚標註「純自願贊助、無對價關係」
  - **潔淨法務路由與靜態建置**：
    - 建立 `src/router.js` 與 `src/data/legalPages.js`，完整提供 `/privacy`、`/terms`、`/support` 雙語頁面（嚴格禁止 `/refund`）
    - 建立零依賴 `scripts/dev_server.mjs` 與 `scripts/build.mjs`（輸出 Cloudflare Pages 可直接部署之 `dist/` 與 `_redirects`）
    - `package.json` 確認設定 `"engines": { "node": ">=20" }`
  - **自動化與實機驗證**：
    - 擴充 `scripts/validate_bank.mjs`（新增 `/refund` 路由禁令、三法務頁完整性、贊助無對價文案、Node 20 engines 檢查）
    - 新增 `tests/progress.test.mjs`（5 項測試，總計 16/16 PASS）
    - 瀏覽器實機驗證通過：1280×800 桌面三欄式、zh-TW → en-US 資料集即時切換、公式通過與 Streak/完題卡片更新、JSON 備份視窗、390×844 手機公式積木點選插入，以及 `/privacy`、`/terms`、`/support`（0 Console Error）
- **下一步**：進入 Phase 3（Cloudflare Worker `/api/diagnose` + 10 秒冷卻/日上限 + HTTP 429 無縫降級至 Layer 3）。
