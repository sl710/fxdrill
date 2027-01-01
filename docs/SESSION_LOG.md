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
- **交付成果**：Cloudflare Worker `/api/diagnose`（嚴格 CORS、300 字元與 4 KB 限制、8s 逾時、Groq → Gemini Flash 備援、誠信 Layer 3 降級）、前端 10s 冷卻/每日 10 次額度與三層誠信標籤 UI、`.github/workflows/ci.yml` 與 `tests/worker.test.mjs`（24/24 PASS）。

---

## Session 4 — 2027-01-01 (Phase 4 程式碼與自動化部署就緒)
- **負責角色**：Track A 執行開發工程師
- **交付成果**：
  - **自動化 `/llms.txt` 生成與漂移偵測**（`scripts/generate_llms.mjs`）：從 `APP_CONFIG`、`WHITELISTED_FUNCTIONS` 與 `QUESTION_BANK` 自動生成 `public/llms.txt` 與 `dist/llms.txt`，並於 `validate_bank.mjs` 與 CI 執行 `--check` 確保零漂移。
  - **正式環境 `DIAGNOSE_API_URL` 自動切換與建置注入**（`src/config/appConfig.js`、`scripts/build.mjs`）：
    - `fxdrill.lowkeylab.app` → `https://api.fxdrill.lowkeylab.app/api/diagnose`
    - `127.0.0.1` / `localhost` → `http://127.0.0.1:8787/api/diagnose`
    - `*.pages.dev` 預覽網域未覆寫時自動走 Layer 3 離線降級；支援 `FXDRILL_DIAGNOSE_API_URL` 環境變數僅注入至 `dist/` 不汙染 `src/`
    - `scripts/build.mjs` 同步輸出 `dist/_headers`（安全標頭）、`dist/_redirects`、`dist/robots.txt`、`dist/sitemap.xml` 與 `dist/llms.txt`
  - **Cloudflare Worker & Pages 自動部署流水線**：
    - 更新 `worker/wrangler.toml` 綁定自訂網域 `api.fxdrill.lowkeylab.app`（維持零明文密鑰）
    - 新增 `.github/workflows/deploy.yml`（先通過全套驗證/測試/建置與 `dist/` 零洩漏掃描，再自動部署 `fxdrill-api` Worker 與 Cloudflare Pages `fxdrill` 專案）
    - 建立 `docs/DEPLOY_CHECKLIST.md` 詳列 Wrangler Secrets 注入、GitHub Secrets 設定、自訂網域綁定與上線後 `curl` Smoke Test 指令
  - **全套自動化驗證**：
    - 新增 `tests/build_llms.test.mjs`（3 項測試，總計 **27/27 PASS**）
    - `node scripts/generate_llms.mjs --check` PASS、`node scripts/validate_bank.mjs`（建置前後含 `dist/`）PASS、`node scripts/build.mjs` PASS
- **待人工執行項目（需雲端帳密）**：推送至 GitHub 並依 `docs/DEPLOY_CHECKLIST.md` 注入 Cloudflare Secrets 與綁定 `fxdrill.lowkeylab.app`。
