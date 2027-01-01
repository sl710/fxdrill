# FxDrill Production Deployment Checklist (`fxdrill.lowkeylab.app`)
> 定位：零月費 Cloudflare Pages + Cloudflare Worker 免費層架構

---

## 1. 首次部署 Cloudflare Worker (`fxdrill-api`) 與注入 Secrets
在專案根目錄執行（需先登入 Cloudflare `npx wrangler login`）：

```bash
cd worker

# 1. 部署 Worker 並綁定自訂網域 api.fxdrill.lowkeylab.app
npx wrangler deploy

# 2. 注入免費層 LLM Secrets（切勿寫入 wrangler.toml 或前端）
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put GEMINI_API_KEY
```

> **防爆量與降級確認**：若暫時只注入其中一把 Key，或兩把皆尚未注入，`fxdrill-api` 皆會安全運作並於無法呼叫時回傳 `{ "ok": false, "fallback": "layer3", "reason": "..." }`，前端將無縫顯示 Layer 3 離線參考解。

---

## 2. 建立 Cloudflare Pages 專案與網域綁定 (`fxdrill.lowkeylab.app`)
1. 前往 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → 建立名為 `fxdrill` 的專案（Direct Upload 或 GitHub Actions 部署）。
2. 在 `fxdrill` Pages 專案的 **Custom domains** 新增：`fxdrill.lowkeylab.app`（Cloudflare 會自動建立 CNAME 與 SSL 憑證）。
3. 確認 `api.fxdrill.lowkeylab.app` 已於 `fxdrill-api` Worker 的 **Triggers → Custom Domains** 生效（由 `worker/wrangler.toml` 的 `routes` 自動建立）。

---

## 3. 設定 GitHub Actions 自動部署（`.github/workflows/deploy.yml`）
於 GitHub 儲存庫 **Settings → Secrets and variables → Actions** 設定：

- **Secrets**：
  - `CLOUDFLARE_API_TOKEN`（權限需包含 `Cloudflare Pages: Edit` 與 `Workers Scripts: Edit`）
  - `CLOUDFLARE_ACCOUNT_ID`
- **Variables（選填）**：
  - `FXDRILL_DIAGNOSE_API_URL`：預設為 `https://api.fxdrill.lowkeylab.app/api/diagnose`（若改用其他 Worker 網址可於此覆寫，無須修改原始碼）。

每次 `push` 至 `main` 時，GitHub Actions 將自動執行：
1. `node scripts/generate_llms.mjs`（確保 `/llms.txt` 與題庫/白名單 100% 同步）
2. `node scripts/validate_bank.mjs`（合規、Schema、引擎實測、Layer 1 陷阱檢查）
3. `node --test tests/*.test.mjs`（引擎、進度、Worker CORS/備援/降級、建置全測試）
4. `node scripts/build.mjs`（輸出 `dist/` 含 `/privacy`、`/terms`、`/support`、`_redirects`、`_headers`、`robots.txt`、`sitemap.xml`、`llms.txt`）
5. 建置後 `validate_bank.mjs` 復檢 `dist/` 零金鑰洩漏
6. 自動部署 `fxdrill-api` Worker 與 Cloudflare Pages `dist/`

---

## 4. 上線後 Smoke Test 驗證指令

```bash
# 檢查潔淨 URL 與 /llms.txt（皆應回傳 HTTP 200）
curl -I https://fxdrill.lowkeylab.app/
curl -I https://fxdrill.lowkeylab.app/privacy
curl -I https://fxdrill.lowkeylab.app/terms
curl -I https://fxdrill.lowkeylab.app/support
curl -s https://fxdrill.lowkeylab.app/llms.txt | head -n 15

# 檢查 Worker 嚴格 CORS 預檢（允許正式網域，拒絕不明來源）
curl -i -X OPTIONS https://api.fxdrill.lowkeylab.app/api/diagnose \
  -H "Origin: https://fxdrill.lowkeylab.app" \
  -H "Access-Control-Request-Method: POST"

curl -i -X OPTIONS https://api.fxdrill.lowkeylab.app/api/diagnose \
  -H "Origin: https://evil.example.com" \
  -H "Access-Control-Request-Method: POST"

# 檢查 POST /api/diagnose（應回傳 Layer 2 AI 診斷或誠信 Layer 3 降級 JSON）
curl -s -X POST https://api.fxdrill.lowkeylab.app/api/diagnose \
  -H "Origin: https://fxdrill.lowkeylab.app" \
  -H "Content-Type: application/json" \
  -d '{"questionId":"q001-sumifs-revenue","locale":"zh-TW","formula":"=SUMIFS(D2:D9, B2:B9, \"台北\")"}'
```
