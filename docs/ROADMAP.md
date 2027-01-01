# FxDrill ROADMAP (SSOT)
> 最後更新：2027-01-01 | 網域：`fxdrill.lowkeylab.app` | 定位：全免費雙語 Excel 刷題工具（`lowkeylab.app` 品牌與作品集）

## 已鎖定架構決策
- **專案更名**：由原暫定名 SheetCraft 正式定案為 **FxDrill**（避免撞名）。
- **商業模式**：全免費開放，免登入、零金流。僅以靜態外連導向 Buy Me a Coffee / Ko-fi（純自願贊助、無對價關係）。
- **已移除範圍**：買斷收費、Paywall、Lemon Squeezy License API、`Restore Purchase`、`/refund` 頁面。
- **核心引擎**：獨立 `FormulaEngineAdapter` 介面 + MIT 授權解析器/安全 AST（禁用 HyperFormula），鎖定 14 個白名單函數。
- **AI 防護**：Layer 1 本地快取與靜態規則 → Layer 2 Cloudflare Worker（免費層 Groq / Gemini + 冷卻與日上限）→ Layer 3 429 無縫降級預寫最佳解。
- **法務頁面**：潔淨 URL `/privacy`、`/terms`、`/support`。

## V1 開發里程碑
- [x] Phase 0：專案骨架、文件（`ROADMAP.md` / `SYSTEM_SPEC.md` / `SESSION_LOG.md`）
- [x] Phase 1：`FormulaEngineAdapter` + Layer 1 靜態規則 + 3 道雙語種子題 + `scripts/validate_bank.mjs`
- [x] Phase 2：前端 UI（桌面三欄式 / 手機公式積木）+ 頂部低調贊助連結 + `localStorage` 進度匯出匯入 + `/privacy`、`/terms`、`/support` 法務頁
- [ ] Phase 3：Cloudflare Worker `/api/diagnose`（Groq / Gemini + 429 降級）
- [ ] Phase 4：GitHub Actions（CI 驗證 → 生成 `/llms.txt` → 自動部署 Cloudflare Pages）+ 法務頁上線

## 已知坑點與注意事項
- **核心模組零依賴 ESM 設計**：`src/engine/`、`src/diagnostics/`、`src/data/`、`src/state/` 與 `src/router.js` 採零外部依賴原生 ESM，且不假設瀏覽器全域物件存在，確保 Node 20+ 可零編譯直接跑通 `validate_bank.mjs`、`node --test` 與 `scripts/build.mjs`。
- **Node 路徑環境**：本機環境透過 `nvm` 安裝 Node（v26.15.1），非互動式 Shell 需確認 PATH 指向 Node 20+；`package.json` 已宣告 `"engines": { "node": ">=20" }`。
- **惰性求值（Lazy Evaluation）**：`IF` 與 `IFS` 於 AST 層採惰性求值，避免未進入的分支提早觸發 `#DIV/0!` 或 `#VALUE!`。
- **繁中全形標點陷阱**：Layer 1 規則與 Tokenizer 皆優先攔截全形標點並以 `certainty: "fact"` 回報。
- **合規掃描嚴格比對**：`scripts/validate_bank.mjs` 會對 `src/`、`public/`、`index.html`、`package.json` 進行禁用字串與 `/refund` 路由掃描，連註解亦不可殘留禁用路由字面值。
- **行動端窄螢幕排版**：390px 寬度下，頂部導覽列贊助連結收斂為純圖示（保留完整 `title` 與 `aria-label` 無對價說明）以維持單行高度；互動試算表採水平捲動容器（`.sheet-scroll`）確保 A–F 欄不破版。

## 下次開工唯一優先任務
- **Phase 3**：建立 Cloudflare Worker `/api/diagnose`（整合免費層 Groq / Gemini Flash、前端 10 秒冷卻 + 每日次數上限控管，並於 HTTP 429 / 逾時 / 超額時無縫降級至 Layer 3 預寫最佳解與新舊版相容性提示，絕不紅字報錯或卡死）。
