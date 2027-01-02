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
      heading: '隱私權政策',
      updated: '最後更新：2027-01-01',
      sections: [
        {
          heading: '1. 免登入與零個人帳號資料',
          body: 'FxDrill（fxdrill.lowkeylab.app）為全免費開放之公開學習工具，不提供會員註冊、不要求登入，亦不蒐集姓名、電子郵件、信用卡或任何付款資訊。',
        },
        {
          heading: '2. 瀏覽器本機儲存',
          body: '你的刷題完成狀態、草稿公式、連勝天數與介面語言偏好，皆僅儲存在你本機瀏覽器的 localStorage（鍵值：fxdrill_progress_v1）。你可以隨時透過「進度備份」功能匯出 JSON 檔案或一鍵清空。',
        },
        {
          heading: '3. 公式運算與診斷資料',
          body: '所有表格計算與 Layer 1 語法／陷阱診斷皆於你的瀏覽器本機端執行，不會上傳至任何伺服器。使用選用之 Layer 2 AI 診斷功能時，僅會在你主動點選按鈕時傳送「題目編號與你輸入的單一公式字串」，絕不含個人身分資料。',
        },
        {
          heading: '4. 外部贊助連結',
          body: '本站於導覽列、頁尾與完題卡片提供連往 Ko-fi 之純靜態外部超連結。點選後將離開本站，外部平台之隱私條款依各該服務商規定為準。',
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
          body: 'FxDrill includes static outbound links to Ko-fi. Visiting those third-party sites is governed by their respective privacy policies.',
        },
      ],
    },
  },

  '/terms': {
    'zh-TW': {
      title: '使用條款 — FxDrill',
      heading: '使用條款',
      updated: '最後更新：2027-01-02',
      sections: [
        {
          heading: '1. 免費開放與 MIT 授權',
          body: 'FxDrill 由 lowkeylab.app 維護，作為公開學習工具與個人技術作品集免費提供使用。核心公式引擎與程式碼採 MIT 授權條款開放，所有使用者皆享有完整功能，無付費牆或權限分級。',
        },
        {
          heading: '2. 教學用途與免責聲明',
          body: '本工具依現況提供，旨在協助練習 18 個核心 Excel 函數之邏輯與實務陷阱。雖然引擎力求對齊 Microsoft Excel 行為，仍不對實際商業財務決策或外部試算表差異承擔法律責任。',
        },
        {
          heading: '3. 合理使用與防爆量機制',
          body: '為維持公開免費服務之穩定性，公式運算設有長度、巢狀深度與儲存格範圍上限；AI 診斷亦設有冷卻時間與每日免費額度，超額或遇尖峰時將自動切換顯示內建參考解。',
        },
        {
          heading: '4. 自願贊助聲明（無對價關係）',
          body: `透過外部連結（Ko-fi）給予作者之任何贊助均屬「${APP_CONFIG.sponsorship.disclosure['zh-TW']}」，不構成商品買賣、服務訂閱、專屬客服或任何功能解鎖承諾。`,
        },
      ],
    },
    'en-US': {
      title: 'Terms of Use — FxDrill',
      heading: 'Terms of Use',
      updated: 'Last updated: 2027-01-02',
      sections: [
        {
          heading: '1. Free Open Access & MIT License',
          body: 'FxDrill is maintained by lowkeylab.app as a free public tool and technical portfolio project under the MIT License. All features are freely available to everyone without paywalls, license keys, or paid tiers.',
        },
        {
          heading: '2. Educational Use & As-Is Disclaimer',
          body: 'FxDrill is provided "AS IS" for practicing core Excel formulas and diagnostics. While we closely match standard Microsoft Excel behavior across the 18 supported functions, we provide no warranty for production financial or business reporting.',
        },
        {
          heading: '3. Fair Use & Safety Limits',
          body: 'To keep the public service reliable at zero cost, formula evaluation enforces safe length, nesting depth, and range limits. Optional AI diagnostics enforce client cooldowns and daily caps with seamless fallback to built-in reference guides.',
        },
        {
          heading: '4. Voluntary Support (No Quid Pro Quo)',
          body: `Any voluntary contribution via external Ko-fi links is strictly "${APP_CONFIG.sponsorship.disclosure['en-US']}". Contributions do not purchase software licenses, premium features, or SLA support.`,
        },
      ],
    },
  },

  '/support': {
    'zh-TW': {
      title: '支援與常見問題 — FxDrill',
      heading: '支援與常見問題',
      updated: '最後更新：2027-01-02',
      sections: [
        {
          heading: 'Q1：為什麼某些函數（如 SUMIF、HLOOKUP）無法執行？',
          body: 'FxDrill 採用自建 MIT 授權安全計算引擎，刻意聚焦於最實用的 18 個職場核心函數：SUM、IF、IFS、IFERROR、SUMIFS、COUNTIFS、VLOOKUP、XLOOKUP、INDEX、MATCH、LEFT、RIGHT、MID、TRIM、TEXT、CONCAT、ROUND、SUMPRODUCT。使用 SUMIFS / COUNTIFS 可完整涵蓋單條件與多條件需求，XLOOKUP 與 INDEX + MATCH 亦可取代傳統 HLOOKUP。',
        },
        {
          heading: 'Q2：換電腦或清除瀏覽器快取後，刷題進度會不見嗎？',
          body: '由於本站免登入且僅存於本機瀏覽器，建議點選右上角「進度備份」匯出備份檔儲存，並可於新裝置隨時一鍵匯入還原。',
        },
        {
          heading: 'Q3：切換中文 / 英文時為什麼連表格資料都變了？',
          body: '這是 FxDrill 的特色設計！切換繁體中文與英文時，除了介面翻譯，我們會同步切換成貼近當地職場脈絡的商業情境與獨立表格資料集（例如台灣手搖飲團購報表 vs 美國 SaaS 發票帳本）。',
        },
        {
          heading: 'Q4：如何贊助 FxDrill 持續維護？',
          body: `FxDrill 全站永久免費且無付費功能。若你喜歡這個開源專案，歡迎透過下方靜態連結請作者喝杯咖啡（${APP_CONFIG.sponsorship.disclosure['zh-TW']}）。`,
        },
      ],
      changelog: {
        heading: '版本紀錄',
        summary: '展開查看更新重點（v1.0.0 – v1.3.0）',
        entries: [
          {
            version: 'v1.3.0',
            items: [
              '新增 ROUND 與 SUMPRODUCT 兩個常用計算函數，支援的職場核心函數擴增至 18 個。',
              '新增指定題目分享網址功能，完成題目後可一鍵複製連結傳給朋友一起練習。',
              '新增主品牌連結與版本紀錄，讓資訊查詢與回訪更方便。',
            ],
          },
          {
            version: 'v1.2.0',
            items: [
              '新增 IFERROR 與 XLOOKUP 函數支援，涵蓋錯誤防呆與反向查表實戰。',
              '新增 4 道進階實戰題目（累計 12 題），並加入難度篩選、上下題切換與手機收合題單。',
            ],
          },
          {
            version: 'v1.1.0',
            items: [
              '擴充 5 道雙語商業實戰題目，完整涵蓋統計、查表與文字整理等日常報表情境。',
              '優化繁體中文介面用語與新手操作引導，讓公式除錯與提示更易懂。',
            ],
          },
          {
            version: 'v1.0.0',
            items: [
              'FxDrill 正式上線：全免費、免登入的中英雙語 Excel 刷題與公式診斷工具。',
              '內建多組測試情境自動驗算、常見錯誤即時提醒、AI 輔助診斷與本機進度備份。',
            ],
          },
        ],
      },
    },
    'en-US': {
      title: 'Support & FAQ — FxDrill',
      heading: 'Support & Frequently Asked Questions',
      updated: 'Last updated: 2027-01-02',
      sections: [
        {
          heading: 'Q1: Why are functions like SUMIF or HLOOKUP not enabled?',
          body: 'FxDrill runs a custom MIT-licensed safe formula engine focused on 18 core workplace functions: SUM, IF, IFS, IFERROR, SUMIFS, COUNTIFS, VLOOKUP, XLOOKUP, INDEX, MATCH, LEFT, RIGHT, MID, TRIM, TEXT, CONCAT, ROUND, and SUMPRODUCT. Use SUMIFS / COUNTIFS for both single- and multi-criteria summaries, and XLOOKUP or INDEX + MATCH instead of HLOOKUP.',
        },
        {
          heading: 'Q2: How do I transfer my drill progress to another device?',
          body: 'Because FxDrill requires no login and stores data strictly in your browser, click "Backup JSON" in the top bar to export a portable backup file and import it on any other browser.',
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
      changelog: {
        heading: 'Changelog',
        summary: 'View release highlights (v1.0.0 – v1.3.0)',
        entries: [
          {
            version: 'v1.3.0',
            items: [
              'Added ROUND and SUMPRODUCT support, expanding the core function set to 18 workplace functions.',
              'Added direct drill links and a one-click "Copy drill link" button on the completion card.',
              'Added Lowkey Lab navigation links and this release changelog.',
            ],
          },
          {
            version: 'v1.2.0',
            items: [
              'Added IFERROR and XLOOKUP support for error handling and reverse lookups.',
              'Added 4 new bilingual drills (12 total), difficulty filters, prev/next navigation, and a collapsible mobile drill list.',
            ],
          },
          {
            version: 'v1.1.0',
            items: [
              'Added 5 new bilingual business drills covering lookup, summary, and text-cleaning workflows.',
              'Polished Traditional Chinese copy and beginner-friendly formula hints.',
            ],
          },
          {
            version: 'v1.0.0',
            items: [
              'Initial launch of FxDrill: a free, no-login bilingual Excel drill and formula diagnostics tool.',
              'Included multi-case verification, instant mistake checks, optional AI guidance, and local progress backup.',
            ],
          },
        ],
      },
    },
  },
});
