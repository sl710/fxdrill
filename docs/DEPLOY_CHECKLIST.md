# FxDrill Production Deployment Checklist (`fxdrill.lowkeylab.app`)
> 定位：零月費 **Cloudflare Workers Builds (Static Assets)** 前端站 + **Cloudflare Worker (`fxdrill-api`)** 免費層 AI 代理架構

---

## 1. 部署架構與模型對齊紀錄
- **前端靜態站（`fxdrill`）**：託管於 **Cloudflare Workers Builds (Static Assets)**，由根目錄 [`wrangler.jsonc`](../wrangler.jsonc) 指定 `assets.directory: "./dist"`。
  - Build command：`node scripts/build.mjs`
  - Deploy command：`npx wrangler deploy`
  - 自訂網域：`https://fxdrill.lowkeylab.app`（已實測 `/llms.txt` HTTP/2 200）
- **AI 診斷代理（`fxdrill-api`）**：獨立部署於 `worker/` 目錄（[`worker/wrangler.toml`](../worker/wrangler.toml)），自訂網域 `https://api.fxdrill.lowkeylab.app`。
  - 主力模型（Groq）：`openai/gpt-oss-120b`
  - 備援模型（Gemini）：`gemini-2.5-flash`
  - 雙失敗誠信降級：回傳 `{ "ok": false, "fallback": "layer3", "reason": "..." }`

---

## 2. Cloudflare Worker (`fxdrill-api`) 部署與 Secrets 注入

> **工程防呆守則（Wrangler 設定檔隔離）**：因根目錄有 `wrangler.jsonc`（前端 Static Assets），部署 `fxdrill-api` 必須明確帶上 `-c wrangler.toml`，否則會誤部署至前端站。

於本地或 CI 部署 `fxdrill-api`（需先登入 Cloudflare `npx wrangler login`）：

```bash
# 方式 A：於專案根目錄使用防呆 npm script（推薦）
npm run deploy:worker
# 等同於：npx wrangler deploy -c worker/wrangler.toml

# 方式 B：切換至 worker/ 目錄後明確指定 -c wrangler.toml
cd worker

# 1. 部署 Worker 並套用自訂網域 api.fxdrill.lowkeylab.app
npx wrangler deploy -c wrangler.toml

# 2. 注入免費層 LLM Secrets（切勿寫入 wrangler.toml 或前端程式碼）
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put GEMINI_API_KEY
```

> **防爆量與降級確認**：若僅注入單一 Key 或暫時未設定，`fxdrill-api` 皆會安全降級並回傳 Layer 3 契約 JSON，前端無縫顯示內建參考解。

---

## 3. Cloudflare Workers Builds 前端設定與 `fxdrill build token` 權限
1. 前往 Cloudflare Dashboard → **Workers & Pages** → 選擇 **`fxdrill`** Worker（Git 整合 Workers Builds）。
2. 確認根目錄 `wrangler.jsonc` 設定：
   ```jsonc
   {
     "name": "fxdrill",
     "compatibility_date": "2026-01-01",
     "assets": {
       "directory": "./dist"
     }
   }
   ```
3. **`fxdrill build token` 權限說明**：
   - Cloudflare Workers Builds / GitHub Actions 部署皆針對 **Workers**（非舊版 Pages），Token 必須具備：
     - `Account` → `Workers Scripts: Edit`
     - `Account` → `Account Settings: Read`（讀取帳號資訊）
     - 若需自動綁定自訂網域 Route：`Zone` → `Workers Routes: Edit`（對應 `lowkeylab.app` Zone）
   - 不再需要 `Cloudflare Pages: Edit` 權限，亦禁止再執行 `wrangler pages deploy` 以免與 Workers Static Assets 衝突。
4. 於 `fxdrill` Worker 的 **Settings → Domains & Routes** 綁定自訂網域：`fxdrill.lowkeylab.app`。

---

## 4. GitHub Actions 自動化（`.github/workflows/ci.yml` & `deploy.yml`）
於 GitHub 儲存庫 **Settings → Secrets and variables → Actions** 設定：

- **Secrets**（用於自動部署 `fxdrill-api` Worker）：
  - `CLOUDFLARE_API_TOKEN`（具備 `Workers Scripts: Edit` 與 `Workers Routes: Edit`）
  - `CLOUDFLARE_ACCOUNT_ID`
- **Variables（選填）**：
  - `FXDRILL_DIAGNOSE_API_URL`：預設 `https://api.fxdrill.lowkeylab.app/api/diagnose`

每次 `push` 至 `main` 時：
- **GitHub Actions (`deploy.yml`)** 依序執行：`generate_llms.mjs --check` → `validate_bank.mjs` → `node --test tests/*.test.mjs` → `build.mjs` → 建置後 `dist/` 零洩漏復檢 → 以 `workingDirectory: worker` 搭配 `command: deploy -c wrangler.toml` 部署 `fxdrill-api` Worker（防止誤讀根目錄 `wrangler.jsonc`）。
- **Cloudflare Workers Builds** 由 Git 觸發自動執行 `node scripts/build.mjs` 與 `npx wrangler deploy`，發佈前端 Static Assets 至 `fxdrill.lowkeylab.app`。

---

## 5. 上線後 Smoke Test 驗證指令

```bash
# 1. 檢查潔淨 URL 與 /llms.txt（皆應回傳 HTTP/2 200）
curl -I https://fxdrill.lowkeylab.app/
curl -I https://fxdrill.lowkeylab.app/privacy
curl -I https://fxdrill.lowkeylab.app/terms
curl -I https://fxdrill.lowkeylab.app/support
curl -s https://fxdrill.lowkeylab.app/llms.txt | head -n 15

# 2. 檢查 Worker 嚴格 CORS 預檢（允許正式網域，拒絕不明來源）
curl -i -X OPTIONS https://api.fxdrill.lowkeylab.app/api/diagnose \
  -H "Origin: https://fxdrill.lowkeylab.app" \
  -H "Access-Control-Request-Method: POST"

curl -i -X OPTIONS https://api.fxdrill.lowkeylab.app/api/diagnose \
  -H "Origin: https://evil.example.com" \
  -H "Access-Control-Request-Method: POST"

# 3. 檢查 POST /api/diagnose（主力 Groq openai/gpt-oss-120b）
curl -s -X POST https://api.fxdrill.lowkeylab.app/api/diagnose \
  -H "Origin: https://fxdrill.lowkeylab.app" \
  -H "Content-Type: application/json" \
  -d '{"questionId":"q001-sumifs-revenue","locale":"zh-TW","formula":"=SUMIFS(D2:D9, B2:B9, \"台北\")"}'
```

---

## 6. 線上驗收紀錄與進階待驗項（Live QA Checklist）
- [x] **V1.1 題庫擴充（`q004`–`q008`）線上驗證通過（2027-01-01）**：
  - `fxdrill.lowkeylab.app` 雙語 UI、全 8 題（`q001`–`q008`）資料集切換與本機公式判題皆實測通過；
  - `api.fxdrill.lowkeylab.app/api/diagnose` 已同步最新 `ALLOWED_QUESTION_IDS`（含 `q004`–`q008`），線上 Layer 2 AI 診斷呼叫驗證通過。
  - **部署坑點確認**：因根目錄有 `wrangler.jsonc`（前端 Static Assets），部署 `fxdrill-api` 必須明確帶上 `-c wrangler.toml`，否則會誤部署至前端站（已於 `.github/workflows/deploy.yml` 與 `package.json` `deploy:worker` 完成防呆）。
- [ ] **Gemini 備援降級實測**：於測試環境或暫時讓 Groq 回傳錯誤／移除 `GROQ_API_KEY` 時，驗證 `/api/diagnose` 自動切換至備援模型 `gemini-2.5-flash` 並回傳 `"provider": "gemini"`；同時驗證雙模型皆不可用時回傳 `{ "ok": false, "fallback": "layer3", "reason": "..." }` 且絕不出現 500 HTML。
- [ ] **前端瀏覽器實機 CORS / 10 秒冷卻 / 每日額度檢核**：
  1. 以瀏覽器開啟 `https://fxdrill.lowkeylab.app/`，輸入錯誤公式並點擊「AI 深入診斷（L2）」，於 DevTools Network 確認 `OPTIONS` 與 `POST https://api.fxdrill.lowkeylab.app/api/diagnose` CORS 正常通過且卡片顯示 `Layer 2 AI 診斷建議` 與免責聲明。
  2. 送出後確認按鈕立即進入 **10 秒冷卻倒數並停用**（無法連點）。
  3. 確認 `localStorage['fxdrill_progress_v1'].aiUsage.count` 遞增且剩餘次數從 `10` 降為 `9`；將計數設為 `10` 後再次點擊，確認無紅字報錯並無縫顯示 `Layer 3 離線參考解`。
