# FxDrill Session Log

---

## Session 1 — 2027-01-01 (Phase 0 + Phase 1 完成)
- **負責角色**：Track A 執行開發工程師
- **交付成果**：Phase 0 骨架與文件、`FormulaEngineAdapter` + `SafeAstFormulaEngine`（MIT 14 白名單函數）、Layer 1 規則/快取與 Layer 3 降級、3 道中英雙語種子題、`validate_bank.mjs` 與 `engine.test.mjs`（11/11 PASS）。

---

## Session 2 — 2027-01-01 (Phase 2 完成)
- **負責角色**：Track A 執行開發工程師
- **交付成果**：桌面三欄式與手機 `< 768px` 公式積木 UI、雙語資料集即時切換、`ProgressStore`（`localStorage` 進度/Streak/JSON 匯出匯入）、`/privacy` / `/terms` / `/support` 法務頁（嚴禁 `/refund`）、純靜態自願贊助外連與瀏覽器實機驗證（16/16 PASS）。

---

## Session 3 — 2027-01-01 (Phase 3 完成)
- **負責角色**：Track A 執行開發工程師
- **交付成果**：Cloudflare Worker `/api/diagnose`（嚴格 CORS、300 字元與 4 KB 限制、8s 逾時、Groq → Gemini 備援、誠信 Layer 3 降級）、前端 10s 冷卻/每日 10 次額度與三層誠信標籤 UI、`.github/workflows/ci.yml` 與 `tests/worker.test.mjs`（24/24 PASS）。

---

## Session 4 — 2027-01-01 (Phase 4 程式碼與自動化部署就緒)
- **負責角色**：Track A 執行開發工程師
- **交付成果**：自動化 `/llms.txt` 生成與 `--check` 漂移偵測（`scripts/generate_llms.mjs`）、正式環境 `DIAGNOSE_API_URL` 自動切換與建置期注入、`dist/_headers` / `robots.txt` / `sitemap.xml` 輸出、`.github/workflows/deploy.yml`、`docs/DEPLOY_CHECKLIST.md` 與 `tests/build_llms.test.mjs`（27/27 PASS）。

---

## Session 5 — 2027-01-01 (V1.0 正式上線排查、Workers Static Assets 對齊與收尾清理)
- **負責角色**：人類維運部署 + Track A 執行開發工程師
- **上線排查與修復紀錄**：
  - **部署架構切換至 Workers Static Assets**：前端站改由 Cloudflare Workers Builds (Static Assets) 託管，於根目錄新增 `wrangler.jsonc`（`name: "fxdrill"`、`assets.directory: "./dist"`），Build command 為 `node scripts/build.mjs`、Deploy command 為 `npx wrangler deploy`，解決 `/llms.txt` 存取問題並實測 `https://fxdrill.lowkeylab.app/llms.txt` 回傳 **HTTP/2 200**。
  - **Token 權限對齊**：調整 `fxdrill build token` 對應 Workers Builds（`Workers Scripts: Edit` / `Workers Routes: Edit`），不再依賴 Cloudflare Pages 權限。
  - **上游 LLM 模型對齊**：將 `worker/wrangler.toml` 與 `worker/src/index.js` 對齊為線上實測通過之主力模型 Groq `openai/gpt-oss-120b` 與備援模型 Gemini `gemini-2.5-flash`，線上 `/api/diagnose` 實測通過。
- **本輪收尾清理（待人類審核後 commit / push）**：
  - 清理 `.github/workflows/deploy.yml`：移除過時 `deploy_pages`（`wrangler pages deploy`）步驟，保留完整驗證門檻（`generate_llms.mjs --check` → `validate_bank.mjs` → `node --test tests/*.test.mjs` → `build.mjs` → `dist/` 復檢）與 `worker/` (`fxdrill-api`) 部署步驟。
  - 同步 `docs/DEPLOY_CHECKLIST.md`：全面對齊 Workers Static Assets、`fxdrill build token` 權限與最新模型名稱，補上「Gemini 備援降級實測」與「前端瀏覽器實機 CORS / 10 秒冷卻 / 每日額度檢核」兩項待驗清單。
  - 更新 `docs/ROADMAP.md`：正式標記 **V1.0 Live & Verified**，鎖定下一階段為 V1.1 題庫擴充（並載明若導入 `XLOOKUP` / `IFERROR` 須先擴充白名單與同步 `public/llms.txt` / Worker `ALLOWED_QUESTION_IDS`）。

---

## Session 6 — 2027-01-02 (V1.1 線上驗證紀錄 + V1.2-A 工程防呆與 SafeAST 16 函數擴充)
- **負責角色**：人類維運驗收 + Track A 執行開發工程師
- **V1.1 線上驗證通過紀錄**：
  - V1.1-A（繁中文案在地化、新手 UX 優化、Favicon/OG Metadata）與 V1.1-B（新增 `q004`–`q008` 共 5 道中英雙語實戰題，全題庫達 8 題）已正式部署上線，且 `q004`–`q008` 於 `fxdrill.lowkeylab.app` 與 `api.fxdrill.lowkeylab.app/api/diagnose` 線上驗證通過。
- **工程坑防呆處理（Wrangler 設定檔隔離）**：
  - **踩坑紀錄**：因根目錄有 `wrangler.jsonc`（前端 Static Assets），部署 `fxdrill-api` 必須明確帶上 `-c wrangler.toml`，否則會誤部署至前端站。
  - **防呆修正**：更新 `.github/workflows/deploy.yml`（`workingDirectory: worker` 明確指定 `command: deploy -c wrangler.toml`）、於 `package.json` 新增 `"deploy:worker": "npx wrangler deploy -c worker/wrangler.toml"`，並同步補齊 `docs/DEPLOY_CHECKLIST.md`。
- **V1.2-A 核心引擎白名單擴充（14 → 16 函數）**：
  - 於 `src/engine/` 擴充 `FxDrill-SafeAST`（零依賴 MIT）新增 `IFERROR`（惰性求值，捕捉所有 Excel 錯誤值）與 `XLOOKUP`（預設 `match_mode=0` 精確比對、自訂 `[if_not_found]`、支援垂直／水平一維反向查詢與 `-1`/`1`/`2` 比對模式）。
  - 同步更新 `src/diagnostics/layer1Rules.js`（不再誤判 `IFERROR`/`XLOOKUP` 為未支援函數，補齊參數／範圍錯誤檢查與舊版 Excel `INDEX + MATCH` 替代建議）、`scripts/generate_llms.mjs` + `public/llms.txt`、`worker/src/index.js` 與 `tests/engine.test.mjs`。
