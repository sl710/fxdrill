# FxDrill ROADMAP (SSOT)
> 最後更新：2027-01-02 | 網域：`fxdrill.lowkeylab.app` | 狀態：**V1.1 Live & Verified / V1.2-A 開發中** | 定位：全免費雙語 Excel 刷題工具（`lowkeylab.app` 品牌與作品集）

## 已鎖定架構決策
- **專案更名**：由原暫定名 SheetCraft 正式定案為 **FxDrill**（避免撞名）。
- **商業模式**：全免費開放，免登入、零金流。僅以靜態外連導向 Ko-fi（純自願贊助、無對價關係）。
- **已移除範圍**：買斷收費、Paywall、Lemon Squeezy License API、`Restore Purchase`、`/refund` 頁面。
- **核心引擎**：獨立 `FormulaEngineAdapter` 介面 + MIT 授權自建安全 AST（`FxDrill-SafeAST v1.2.0`，禁用 HyperFormula），鎖定 16 個白名單函數（V1.2-A 新增 `IFERROR`、`XLOOKUP`）。
- **託管與部署架構**：
  - 前端靜態站（`fxdrill`）：**Cloudflare Workers Builds (Static Assets)**（根目錄 `wrangler.jsonc` 指定 `assets.directory: "./dist"`，`npx wrangler deploy`），綁定 `https://fxdrill.lowkeylab.app`。
  - AI 診斷代理（`fxdrill-api`）：獨立 Cloudflare Worker（`worker/wrangler.toml`），綁定 `https://api.fxdrill.lowkeylab.app/api/diagnose`，主力模型 Groq `openai/gpt-oss-120b`、備援模型 Gemini `gemini-2.5-flash`。
- **AI 防護**：Layer 1 本地快取與靜態規則 → Layer 2 Cloudflare Worker（嚴格 CORS、8s 逾時、10s 前端冷卻、每日 10 次上限）→ Layer 3 429/逾時/超額無縫降級預寫最佳解。
- **法務頁面**：潔淨 URL `/privacy`、`/terms`、`/support`。

## V1.0 開發里程碑（正式結案：Live & Verified）
- [x] Phase 0：專案骨架、文件（`ROADMAP.md` / `SYSTEM_SPEC.md` / `SESSION_LOG.md`）
- [x] Phase 1：`FormulaEngineAdapter` + Layer 1 靜態規則 + 3 道雙語種子題 + `scripts/validate_bank.mjs`
- [x] Phase 2：前端 UI（桌面三欄式 / 手機公式積木）+ 頂部低調贊助連結 + `localStorage` 進度匯出匯入 + `/privacy`、`/terms`、`/support` 法務頁
- [x] Phase 3：Cloudflare Worker `/api/diagnose`（嚴格 CORS、Groq → Gemini 備援、8s 逾時、誠信降級）+ 前端 10s 冷卻/日上限與三層標籤 UI + GitHub Actions CI
- [x] Phase 4：自動化 `/llms.txt` 生成與漂移檢查、正式環境 `DIAGNOSE_API_URL` 切換、Cloudflare Workers Static Assets（`wrangler.jsonc`）與 `fxdrill-api` 雙服務正式上線驗收通過（`https://fxdrill.lowkeylab.app/llms.txt` HTTP/2 200、線上 AI 診斷實測通過）

## 已知坑點與注意事項
- **前端託管與 Wrangler 設定檔隔離**：前端站實際託管於 **Cloudflare Workers Builds (Static Assets)**（非 Cloudflare Pages）；CI 嚴禁再使用 `wrangler pages deploy`。此外，因根目錄有 `wrangler.jsonc`（前端 Static Assets），部署 `fxdrill-api` 必須明確帶上 `-c wrangler.toml`（或使用 `npm run deploy:worker`），否則會誤部署至前端站。
- **核心模組零依賴 ESM 設計**：全專案零外部 `npm` 依賴，Node 20+ 可直接執行驗證、測試、`/llms.txt` 生成與 `dist/` 靜態建置。
- **`/llms.txt` 與 Worker 白名單雙同步**：新增題目或調整函數清單後，須執行 `node scripts/generate_llms.mjs` 同步 `public/llms.txt`，並同步更新 `worker/src/index.js` 的 `ALLOWED_QUESTION_IDS`，否則 `validate_bank.mjs` 與 `tests/worker.test.mjs` 會於 CI 直接攔截。
- **零洩漏與 CORS 守則**：`GROQ_API_KEY` / `GEMINI_API_KEY` 僅能於 Cloudflare Worker `env.*` 讀取，嚴禁出現在 `src/`、`dist/`、`public/`、`index.html`、`worker/wrangler.toml`。

## V1.1 / V1.2 里程碑進度
- [x] **V1.1 題庫擴充（Live & Verified）**：已完成 `q004`–`q008` 共 5 道雙語實戰題（覆蓋原 14 函數中 `VLOOKUP`、`COUNTIFS`、`RIGHT`、`MID`、`SUM` 與雙向 `INDEX + MATCH`），全站共 8 題並完成線上驗證。
- [x] **V1.2-A 工程防呆與引擎白名單擴充**：完成 Wrangler `-c wrangler.toml` 隔離防呆，並將 `FxDrill-SafeAST` 白名單由 14 擴充至 16 個核心函數（新增 `IFERROR`、`XLOOKUP`）與 Layer 1 診斷規則、單元測試及 `/llms.txt` 同步。
- [ ] **V1.2-B 題庫擴充與進階驗收**：新增 `IFERROR` 與 `XLOOKUP` 雙語實戰題（同步 Worker `ALLOWED_QUESTION_IDS` 與 `/llms.txt`），並完成 `docs/DEPLOY_CHECKLIST.md` 第 6 節線上進階驗收（Gemini 備援切換實測與前端瀏覽器實機 CORS / 10s 冷卻 / 每日額度檢核）。
