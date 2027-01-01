import { APP_CONFIG } from '../config/appConfig.js';

/**
 * Clean bilingual legal & support page content for:
 *   /privacy, /terms, /support
 * Zero payment flows or paid tiers.
 */
export const LEGAL_PAGES = Object.freeze({
  '/privacy': {
    'zh-TW': {
      title: '隱私權政策 — FxDrill',
      heading: '隱私權政策（Privacy Policy）',
      updated: '最後更新：2027-01-01',
      sections: [
        {
          heading: '1. 免登入與零個人帳號資料',
          body: 'FxDrill（fxdrill.lowkeylab.app）為全免費開放之公開學習工具，不提供會員註冊、不要求登入，亦不蒐集姓名、電子郵件、信用卡或任何付款資訊。',
        },
        {
          heading: '2. 本地儲存（localStorage）',
          body: '你的刷題完成狀態、草稿公式、連勝天數（Streak）與介面語言偏好，皆僅儲存在你本機瀏覽器的 localStorage（鍵值：fxdrill_progress_v1）。你可以隨時透過「進度備份」功能匯出 JSON 檔案或一鍵清空。',
        },
        {
          heading: '3. 公式求值與診斷資料',
          body: '所有表格計算與 Layer 1 語法/陷阱診斷皆於你的瀏覽器本地端執行，不會上傳至任何伺服器。未來 Phase 3 啟用選用之 Layer 2 AI 深入診斷時，僅會在你主動點擊按鈕時傳送「題目編號與你輸入的單一公式字串」，絕不含個人身分資料。',
        },
        {
          heading: '4. 外部贊助連結',
          body: '本站於導覽列、頁尾與完題卡片提供連往 Buy Me a Coffee 與 Ko-fi 之純靜態外部超連結。點擊後將離開本站，外部平台之隱私條款依各該服務商規定為準。',
        },
      ],
    },
    'en-US': {
      title: 'Privacy Policy — FxDrill',
      heading: 'Privacy Policy',
      updated: 'Last updated: 2027-01-01',
      sections: [
        {
          heading: '1. No Accounts & Zero Personal Data Collection',
          body: 'FxDrill (fxdrill.lowkeylab.app) is a 100% free, open-access learning tool. We do not offer user registration, require logins, or collect names, email addresses, or payment details.',
        },
        {
          heading: '2. Browser-Only Storage (localStorage)',
          body: 'Your solved drills, draft formulas, daily streak, and language preference are stored exclusively in your browser’s localStorage (key: fxdrill_progress_v1). You can export a JSON backup or wipe your local data at any time.',
        },
        {
          heading: '3. Local Formula Evaluation & Diagnostics',
          body: 'All spreadsheet formula evaluations and Layer 1 static checks execute 100% locally in your browser. When optional Layer 2 AI diagnostics launch in Phase 3, only the question ID and submitted formula string will be transmitted upon explicit user request.',
        },
        {
          heading: '4. External Voluntary Support Links',
          body: 'FxDrill includes static outbound links to Buy Me a Coffee and Ko-fi. Visiting those third-party sites is governed by their respective privacy policies.',
        },
      ],
    },
  },

  '/terms': {
    'zh-TW': {
      title: '使用條款 — FxDrill',
      heading: '使用條款（Terms of Use）',
      updated: '最後更新：2027-01-01',
      sections: [
        {
          heading: '1. 免費開放與 MIT 授權',
          body: 'FxDrill 由 lowkeylab.app 維護，作為公開學習工具與個人技術作品集免費提供使用。核心公式引擎與程式碼採 MIT 授權條款開放，所有使用者皆享有完整功能，無付費牆或權限分級。',
        },
        {
          heading: '2. 教學用途與免責聲明',
          body: '本工具以現況（AS-IS）提供，旨在協助練習 14 個核心 Excel 函數之邏輯與實務陷阱。雖然引擎力求對齊 Microsoft Excel 行為，仍不對實際商業財務決策或外部試算表差異承擔法律責任。',
        },
        {
          heading: '3. 合理使用與防爆量機制',
          body: '為維持公開免費服務之穩定性，公式求值設有長度、巢狀深度與儲存格範圍上限；未來 AI 深入診斷亦設有冷卻時間與每日免費額度，超額或遇尖峰時將自動降級顯示內建最佳解。',
        },
        {
          heading: '4. 自願贊助聲明（無對價關係）',
          body: `透過外部連結（Buy Me a Coffee / Ko-fi）給予作者之任何贊助均屬「${APP_CONFIG.sponsorship.disclosure['zh-TW']}」，不構成商品買賣、服務訂閱、專屬客服或任何功能解鎖承諾。`,
        },
      ],
    },
    'en-US': {
      title: 'Terms of Use — FxDrill',
      heading: 'Terms of Use',
      updated: 'Last updated: 2027-01-01',
      sections: [
        {
          heading: '1. Free Open Access & MIT License',
          body: 'FxDrill is maintained by lowkeylab.app as a free public tool and technical portfolio project under the MIT License. All features are freely available to everyone without paywalls, license keys, or paid tiers.',
        },
        {
          heading: '2. Educational Use & As-Is Disclaimer',
          body: 'FxDrill is provided "AS IS" for practicing core Excel formulas and diagnostics. While we closely match standard Microsoft Excel behavior across the 14 supported functions, we provide no warranty for production financial or business reporting.',
        },
        {
          heading: '3. Fair Use & Safety Limits',
          body: 'To keep the public service reliable at zero cost, formula evaluation enforces safe length, nesting depth, and range limits. Optional AI diagnostics enforce client cooldowns and daily caps with seamless fallback to built-in reference guides.',
        },
        {
          heading: '4. Voluntary Support (No Quid Pro Quo)',
          body: `Any voluntary contribution via external Buy Me a Coffee or Ko-fi links is strictly "${APP_CONFIG.sponsorship.disclosure['en-US']}". Contributions do not purchase software licenses, premium features, or SLA support.`,
        },
      ],
    },
  },

  '/support': {
    'zh-TW': {
      title: '支援與常見問題 — FxDrill',
      heading: '支援與常見問題（Support & FAQ）',
      updated: '最後更新：2027-01-01',
      sections: [
        {
          heading: 'Q1：為什麼某些函數（如 XLOOKUP、SUMIF）無法執行？',
          body: 'FxDrill 採用自建 MIT 授權安全 AST 引擎，刻意聚焦於跨版本相容性最高的 14 個職場核心函數：SUM、IF、IFS、SUMIFS、COUNTIFS、VLOOKUP、INDEX、MATCH、LEFT、RIGHT、MID、TRIM、TEXT、CONCAT。使用 INDEX + MATCH 即可完美取代 XLOOKUP，SUMIFS / COUNTIFS 亦可完全涵蓋單條件需求。',
        },
        {
          heading: 'Q2：換電腦或清除瀏覽器快取後，刷題進度會不見嗎？',
          body: '由於本站免登入且僅存於本機 localStorage，建議點擊右上角「進度備份」匯出 JSON 檔案保存，並可於新裝置隨時一鍵匯入還原。',
        },
        {
          heading: 'Q3：切換中文 / 英文時為什麼連表格資料都變了？',
          body: '這是 FxDrill 的特色設計！切換 zh-TW 與 en-US 時，除了介面翻譯，我們會同步切換成貼近當地職場脈絡的商業情境與獨立表格資料集（例如台灣手搖飲團購報表 vs 美國 SaaS 發票帳本）。',
        },
        {
          heading: 'Q4：如何支持 FxDrill 持續維護？',
          body: `FxDrill 全站永久免費且無付費功能。若你喜歡這個開源專案，歡迎透過下方靜態連結請作者喝杯咖啡（${APP_CONFIG.sponsorship.disclosure['zh-TW']}）。`,
        },
      ],
    },
    'en-US': {
      title: 'Support & FAQ — FxDrill',
      heading: 'Support & Frequently Asked Questions',
      updated: 'Last updated: 2027-01-01',
      sections: [
        {
          heading: 'Q1: Why are functions like XLOOKUP or SUMIF not enabled?',
          body: 'FxDrill runs a custom MIT-licensed safe AST engine focused on 14 universally compatible workplace functions: SUM, IF, IFS, SUMIFS, COUNTIFS, VLOOKUP, INDEX, MATCH, LEFT, RIGHT, MID, TRIM, TEXT, and CONCAT. Use INDEX + MATCH for left-lookups across every Excel version, and SUMIFS / COUNTIFS for both single- and multi-criteria summaries.',
        },
        {
          heading: 'Q2: How do I transfer my drill progress to another device?',
          body: 'Because FxDrill requires no login and stores data strictly in localStorage, click "Backup JSON" in the top bar to export a portable JSON file and import it on any other browser.',
        },
        {
          heading: 'Q3: Why do the spreadsheet numbers and companies change when I switch languages?',
          body: 'By design! Switching between zh-TW and en-US swaps both the UI and the underlying business scenario, headers, currencies, and test datasets for authentic bilingual practice.',
        },
        {
          heading: 'Q4: How can I support FxDrill?',
          body: `FxDrill is 100% free with zero paywalls. If you find it helpful, voluntary coffee links are available below (${APP_CONFIG.sponsorship.disclosure['en-US']}).`,
        },
      ],
    },
  },
});
