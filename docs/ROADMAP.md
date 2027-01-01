# FxDrill ROADMAP (SSOT)
> 最後更新：2027-01-01 | 網域：`fxdrill.lowkeylab.app` | 定位：全免費雙語 Excel 刷題工具（`lowkeylab.app` 品牌與作品集）

## 已鎖定架構決策
- **專案更名**：由原暫定名 SheetCraft 正式定案為 **FxDrill**（避免撞名）。
- **商業模式**：全免費開放，免登入、零金流。僅以靜態外連導向 Buy Me a Coffee / Ko-fi（純自願贊助、無對價關係）。
- **已移除範圍**：買斷收費、Paywall、Lemon Squeezy License API、`Restore Purchase`、`/refund` 頁面。
- **核心引擎**：獨立 `FormulaEngineAdapter` 介面 + MIT 授權解析器/安全 AST（禁用 HyperFormula），鎖定 14 個白名單函數。
- **AI 防護**：Layer 1 本地快取與靜態規則 → Layer 2 Cloudflare Worker（免費層 Groq / Gemini + 10 秒冷卻與每日 10 次上限）→ Layer 3 429/逾時/超額無縫降級預寫最佳解。
- **法務頁面**：潔淨 URL `/privacy`、`/terms`、`/support`。

## V1 開發里程碑
- [x] Phase 0：專案骨架、文件（`ROADMAP.md` / `SYSTEM_SPEC.md` / `SESSION_LOG.md`）
- [x] Phase 1：`FormulaEngineAdapter` + Layer 1 靜態規則 + 3 道雙語種子題 + `scripts/validate_bank.mjs`
- [x] Phase 2：前端 UI（桌面三欄式 / 手機公式積木）+ 頂部低調贊助連結 + `localStorage` 進度匯出匯入 + `/privacy`、`/terms`、`/support` 法務頁
- [x] Phase 3：Cloudflare Worker `/api/diagnose`（嚴格 CORS、Groq → Gemini Flash 輪替、8s 逾時、誠信降級）+ 前端 10s 冷卻/日上限與三層標籤 UI + GitHub Actions CI
- [x] Phase 4（程式碼與自動化就緒）：自動化 `/llms.txt` 生成與漂移檢查、正式環境 `DIAGNOSE_API_URL` 切換、Cloudflare Pages + Worker 自動部署 Workflow（`.github/workflows/deploy.yml`）、SEO/安全標頭輸出（`_headers`、`robots.txt`、`sitemap.xml`）與上線檢核清單（`docs/DEPLOY_CHECKLIST.md`）
  - ⏳ 待人類操作（需雲端帳密）：推送 GitHub、注入 Cloudflare Worker Secrets（`GROQ_API_KEY` / `GEMINI_API_KEY`）、設定 GitHub Secrets（`CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`）並於 Cloudflare Pages 綁定 `fxdrill.lowkeylab.app`。

## 已知坑點與注意事項
- **核心模組零依賴 ESM 設計**：全專案零外部 `npm` 依賴，Node 20+ 可直接執行驗證、測試、`/llms.txt` 生成與 `dist/` 靜態建置。
- **`/llms.txt` 漂移防護**：每當新增題目或調整白名單設定時，須執行 `node scripts/generate_llms.mjs` 同步 `public/llms.txt`，否則 `validate_bank.mjs` 與 CI 會直接攔截。
- **正式與預覽環境 API 切換**：`fxdrill.lowkeylab.app` 預設指向 `https://api.fxdrill.lowkeylab.app/api/diagnose`、`127.0.0.1` 指向 `http://127.0.0.1:8787/api/diagnose`、`*.pages.dev` 預覽網域未顯式注入時自動走 Layer 3 離線降級以避免誤耗正式額度。
- **Worker 題目白名單同步**：`worker/src/index.js` 的 `ALLOWED_QUESTION_IDS` 須與 `QUESTION_BANK` 保持一致（由 `tests/worker.test.mjs` 自動斷言）。
- **零洩漏與 CORS 守則**：`GROQ_API_KEY` / `GEMINI_API_KEY` 僅能於 Cloudflare Worker `env.*` 讀取，嚴禁出現在 `src/`、`dist/`、`public/`、`index.html`、`worker/wrangler.toml`。

## 下次開工唯一優先任務
- 依 `docs/DEPLOY_CHECKLIST.md` 完成首次 GitHub 推送與 Cloudflare Worker / Pages 憑證設定，驗證 `https://fxdrill.lowkeylab.app/` 與 `https://api.fxdrill.lowkeylab.app/api/diagnose` 正式上線；上線後即可進入 **V1.1 題庫擴充**（新增第 4–10 題涵蓋 `VLOOKUP`、`COUNTIFS`、`RIGHT`、`MID`、`SUM`）。
