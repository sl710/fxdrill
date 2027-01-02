import { APP_CONFIG } from '../config/appConfig.js';
import { createDefaultFormulaEngine, WHITELISTED_FUNCTIONS } from '../engine/index.js';
import {
  DiagnosisCache,
  diagnoseLayer1,
  buildLayer3Fallback,
  requestLayer2Diagnosis,
} from '../diagnostics/index.js';
import { QUESTION_BANK, getQuestionById } from '../data/questions/index.js';
import { LEGAL_PAGES } from '../data/legalPages.js';
import { UI_STRINGS } from '../i18n/uiStrings.js';
import { ProgressStore } from '../state/progressStore.js';
import { resolveRoute, navigateTo } from '../router.js';
import { escapeHtml, formatDisplayValue, renderSpreadsheetHtml } from './spreadsheetView.js';

/**
 * Resolve an initial question ID from URL search params (e.g. `?q=q005-vlookup-exact`).
 * Returns a valid question ID from QUESTION_BANK, or null if absent/invalid.
 * @param {string} search
 * @returns {string | null}
 */
export function resolveQuestionIdFromSearch(search) {
  if (!search || typeof search !== 'string') return null;
  try {
    const params = new URLSearchParams(search);
    const qid = params.get('q')?.trim();
    if (!qid) return null;
    return getQuestionById(qid) ? qid : null;
  } catch {
    return null;
  }
}

/**
 * Build the canonical shareable URL for a specific drill.
 * @param {string} questionId
 * @returns {string}
 */
export function buildDrillShareUrl(questionId) {
  return `${APP_CONFIG.url}/?q=${encodeURIComponent(questionId)}`;
}

/**
 * Render static external sponsorship links (voluntary only, zero quid pro quo).
 * Strictly uses target="_blank" rel="noopener noreferrer".
 * @param {'zh-TW' | 'en-US'} locale
 * @param {'compact' | 'full'} variant
 * @param {{ includeBrand?: boolean }} [options]
 */
function renderSponsorLinks(locale, variant = 'full', options = {}) {
  const { kofiUrl, disclosure } = APP_CONFIG.sponsorship;
  const { includeBrand = false } = options;
  const note = disclosure[locale];
  if (variant === 'compact') {
    return `
      <a
        class="nav-sponsor-link"
        href="${kofiUrl}"
        target="_blank"
        rel="noopener noreferrer"
        title="${escapeHtml(note)}"
        aria-label="${escapeHtml(UI_STRINGS[locale].navSponsorLabel)} - ${escapeHtml(note)}"
      >
        <span aria-hidden="true">☕</span>
        <span>${escapeHtml(UI_STRINGS[locale].navSponsorLabel)}</span>
      </a>
    `;
  }

  const brandAnchor = includeBrand
    ? `
        <a
          class="sponsor-ext-link footer-brand-link"
          href="${APP_CONFIG.brandUrl}"
          target="_blank"
          rel="noopener noreferrer"
        >
          ${escapeHtml(APP_CONFIG.brandName)} ↗
        </a>
      `
    : '';

  return `
    <div class="sponsor-links-group">
      <div class="sponsor-anchors">
        ${brandAnchor}
        <a class="sponsor-ext-link" href="${kofiUrl}" target="_blank" rel="noopener noreferrer">
          💛 Ko-fi ↗
        </a>
      </div>
      <p class="sponsor-disclosure">${escapeHtml(note)}</p>
    </div>
  `;
}

/**
 * Mount the full FxDrill SPA into a DOM root container.
 * @param {HTMLElement} rootEl
 */
export function mountFxDrillApp(rootEl) {
  const engine = createDefaultFormulaEngine();
  const store = new ProgressStore();
  const diagCache = new DiagnosisCache({
    storage: typeof window !== 'undefined' ? window.localStorage : null,
  });

  const initialRoute = resolveRoute(typeof window !== 'undefined' ? window.location.pathname : '/');
  const initialQueryQid =
    typeof window !== 'undefined' && initialRoute === '/'
      ? resolveQuestionIdFromSearch(window.location.search)
      : null;

  const uiState = {
    route: initialRoute,
    activeQuestionId: initialQueryQid || QUESTION_BANK[0].id,
    difficultyFilter: 'all', // 'all' | 'beginner' | 'intermediate' | 'advanced'
    mobileDrawerOpen: false,
    formulaText: '',
    revealedHints: 0,
    showFallback: false,
    showBackupModal: false,
    showDesktopBlocks: false,
    backupNotice: null, // { type: 'success' | 'error', text: string }
    copiedKey: null,
    lastRun: null, // { questionId, locale, formula, evalPrimary, suite, diagnosis }
    aiLoading: false,
    aiResult: null, // { questionId, locale, result: DiagnosisResult }
    cooldownTimerId: null,
  };

  function syncCooldownTimer() {
    if (typeof window === 'undefined') return;
    const quota = store.getAiQuotaStatus();
    if (quota.cooldownRemainingMs > 0 && !uiState.cooldownTimerId) {
      uiState.cooldownTimerId = window.setInterval(() => {
        const nextQuota = store.getAiQuotaStatus();
        if (nextQuota.cooldownRemainingMs <= 0) {
          window.clearInterval(uiState.cooldownTimerId);
          uiState.cooldownTimerId = null;
        }
        render();
      }, 1000);
    }
  }

  async function triggerAiDiagnosis() {
    if (uiState.aiLoading) return;
    const q = getActiveQuestion();
    const locale = getLocale();
    const formula = uiState.formulaText;

    // Ensure Layer 1 & test evaluation have run at least once for current formula
    if (!uiState.lastRun || uiState.lastRun.formula !== formula || uiState.lastRun.questionId !== q.id) {
      runEvaluation();
    }

    uiState.aiLoading = true;
    render();

    const result = await requestLayer2Diagnosis({
      question: q,
      locale,
      formula,
      testSuiteResult: uiState.lastRun?.suite ?? null,
      progressStore: store,
      cache: diagCache,
    });

    uiState.aiLoading = false;
    if (!result.blockedByCooldown) {
      uiState.aiResult = { questionId: q.id, locale, result };
      if (result.layer === 3) {
        uiState.showFallback = true;
      }
    }
    syncCooldownTimer();
    render();
  }

  function getLocale() {
    return store.getState().locale;
  }

  function getStrings() {
    return UI_STRINGS[getLocale()];
  }

  function getActiveQuestion() {
    return getQuestionById(uiState.activeQuestionId) || QUESTION_BANK[0];
  }

  function selectQuestionById(qid) {
    if (!qid || !getQuestionById(qid)) return;
    const changed = qid !== uiState.activeQuestionId;
    uiState.activeQuestionId = qid;
    uiState.mobileDrawerOpen = false;
    if (changed) {
      uiState.revealedHints = 0;
      uiState.showFallback = false;
      uiState.lastRun = null;
      syncDraftForActiveQuestion();
      if (
        typeof window !== 'undefined' &&
        window.history?.replaceState &&
        uiState.route === '/' &&
        new URLSearchParams(window.location.search).has('q')
      ) {
        window.history.replaceState({}, '', `/?q=${encodeURIComponent(qid)}`);
      }
    }
    render();
  }

  function syncDraftForActiveQuestion() {
    const locale = getLocale();
    const q = getActiveQuestion();
    const savedDraft = store.getDraft(q.id, locale);
    const solvedRec = store.getState().solved[q.id];
    uiState.formulaText = savedDraft || (solvedRec ? solvedRec.bestFormula : '');
  }

  syncDraftForActiveQuestion();

  function updateDocumentMeta() {
    if (typeof document === 'undefined') return;
    const locale = getLocale();
    document.documentElement.lang = locale === 'zh-TW' ? 'zh-Hant' : 'en';
    if (uiState.route in LEGAL_PAGES) {
      document.title = LEGAL_PAGES[uiState.route][locale].title;
    } else {
      document.title =
        locale === 'zh-TW'
          ? 'FxDrill — 免費中英雙語 Excel 刷題與公式診斷工具'
          : 'FxDrill — Free Bilingual Excel Formula Drills & Diagnostics';
    }
  }

  function runEvaluation() {
    const q = getActiveQuestion();
    const locale = getLocale();
    const loc = q.locales[locale];
    const formula = uiState.formulaText;

    const evalPrimary = engine.evaluate(formula, loc.dataset);
    const suite = engine.evaluateAgainstTestCases(formula, loc.testCases);
    const diagnosis = diagnoseLayer1({
      question: q,
      locale,
      formula,
      cache: diagCache,
      evaluationResult: evalPrimary,
      testSuiteResult: suite,
    });

    const passedWithoutHardcode = suite.allPassed && suite.hasCellReference;
    if (passedWithoutHardcode) {
      store.recordSolved(q.id, formula.trim());
    }

    uiState.lastRun = {
      questionId: q.id,
      locale,
      formula,
      evalPrimary,
      suite,
      diagnosis,
      passed: passedWithoutHardcode,
    };

    render();
  }

  function insertFormulaBlock(token) {
    const input = rootEl.querySelector('#fx-formula-input');
    const current = uiState.formulaText;
    let next = current + token;
    let caretPos = next.length;

    if (input instanceof HTMLInputElement) {
      const start = input.selectionStart ?? current.length;
      const end = input.selectionEnd ?? current.length;
      // Avoid double leading '=' when inserting a starter block like '=SUMIFS('
      let insertStr = token;
      if (start === 0 && current.startsWith('=') && token.startsWith('=')) {
        insertStr = token.slice(1);
      } else if (start > 0 && token.startsWith('=') && current.trimStart().startsWith('=')) {
        insertStr = token.slice(1);
      }
      next = current.slice(0, start) + insertStr + current.slice(end);
      caretPos = start + insertStr.length;
    }

    uiState.formulaText = next;
    store.setDraft(uiState.activeQuestionId, getLocale(), next);
    render();

    const updatedInput = rootEl.querySelector('#fx-formula-input');
    if (updatedInput instanceof HTMLInputElement) {
      updatedInput.focus();
      updatedInput.setSelectionRange(caretPos, caretPos);
    }
  }

  function renderNavbar() {
    const locale = getLocale();
    const s = getStrings();
    const streak = store.getActiveStreak();

    return `
      <header class="topbar">
        <div class="topbar-inner">
          <div class="topbar-left">
            <div class="brand-cluster">
              <a href="/" data-route="/" class="brand-link">
                <span class="brand-mark" aria-hidden="true">fx</span>
                <span class="brand-name">${APP_CONFIG.name}</span>
              </a>
              <a
                href="${APP_CONFIG.brandUrl}"
                target="_blank"
                rel="noopener noreferrer"
                class="brand-byline"
              >
                by ${escapeHtml(APP_CONFIG.brandName)}
              </a>
            </div>
            <span class="free-pill">${escapeHtml(s.freeBadge)}</span>
          </div>
          <nav class="topbar-right" aria-label="Primary actions">
            <span class="streak-pill" title="${escapeHtml(s.streakLabel)}">
              <span aria-hidden="true">🔥</span>
              <strong>${streak}</strong>
              <span>${escapeHtml(s.streakDays)}</span>
            </span>
            <button type="button" class="nav-btn" data-action="open-backup">
              ${escapeHtml(s.progressBtn)}
            </button>
            <button
              type="button"
              class="nav-btn nav-lang-btn"
              data-action="toggle-locale"
              aria-label="${escapeHtml(s.langSwitchAria)}"
            >
              🌐 ${escapeHtml(s.langSwitchLabel)}
            </button>
            ${renderSponsorLinks(locale, 'compact')}
          </nav>
        </div>
      </header>
    `;
  }

  function renderFooter() {
    const locale = getLocale();
    const s = getStrings();
    return `
      <footer class="site-footer">
        <div class="footer-inner">
          <div class="footer-meta">
            <p class="footer-brand">
              <strong>${APP_CONFIG.name}</strong> · <span>${APP_CONFIG.domain}</span>
            </p>
            <p class="footer-sub">${escapeHtml(s.footerLicense)}</p>
            <nav class="footer-links" aria-label="Legal and support">
              <a href="/privacy" data-route="/privacy">${escapeHtml(s.footerLegal.privacy)}</a>
              <span aria-hidden="true">·</span>
              <a href="/terms" data-route="/terms">${escapeHtml(s.footerLegal.terms)}</a>
              <span aria-hidden="true">·</span>
              <a href="/support" data-route="/support">${escapeHtml(s.footerLegal.support)}</a>
              <span aria-hidden="true">·</span>
              <a href="/llms.txt" target="_blank" rel="noopener noreferrer">llms.txt</a>
            </nav>
          </div>
          <div class="footer-sponsor">
            <p class="footer-sponsor-heading">${escapeHtml(s.footerSponsorTitle)}</p>
            ${renderSponsorLinks(locale, 'full', { includeBrand: true })}
          </div>
        </div>
      </footer>
    `;
  }

  function renderLegalPage(routeKey) {
    const locale = getLocale();
    const s = getStrings();
    const page = LEGAL_PAGES[routeKey]?.[locale];
    if (!page) {
      return `
        <main class="legal-main">
          <div class="legal-card">
            <a href="/" data-route="/" class="back-link">${escapeHtml(s.backToApp)}</a>
            <h1>${escapeHtml(s.notFoundTitle)}</h1>
            <p>${escapeHtml(s.notFoundDesc)}</p>
          </div>
        </main>
      `;
    }

    const sectionsHtml = page.sections
      .map(
        (sec) => `
          <section class="legal-section">
            <h2>${escapeHtml(sec.heading)}</h2>
            <p>${escapeHtml(sec.body)}</p>
          </section>
        `
      )
      .join('');

    const changelogHtml = page.changelog
      ? `
          <section class="legal-section changelog-section" aria-label="${escapeHtml(page.changelog.heading)}">
            <h2>${escapeHtml(page.changelog.heading)}</h2>
            <details class="changelog-details">
              <summary class="changelog-summary">${escapeHtml(page.changelog.summary)}</summary>
              <div class="changelog-list">
                ${page.changelog.entries
                  .map(
                    (entry) => `
                      <div class="changelog-entry">
                        <span class="changelog-version">${escapeHtml(entry.version)}</span>
                        <ul class="changelog-items">
                          ${entry.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
                        </ul>
                      </div>
                    `
                  )
                  .join('')}
              </div>
            </details>
          </section>
        `
      : '';

    return `
      <main class="legal-main">
        <article class="legal-card">
          <a href="/" data-route="/" class="back-link">${escapeHtml(s.backToApp)}</a>
          <h1>${escapeHtml(page.heading)}</h1>
          <p class="legal-updated">${escapeHtml(page.updated)}</p>
          ${sectionsHtml}
          ${changelogHtml}
        </article>
      </main>
    `;
  }

  function renderWorkspace() {
    const locale = getLocale();
    const s = getStrings();
    const q = getActiveQuestion();
    const loc = q.locales[locale];
    const solvedMap = store.getState().solved;
    const solvedCount = QUESTION_BANK.filter((item) => Boolean(solvedMap[item.id])).length;
    const progressPct = Math.round((solvedCount / QUESTION_BANK.length) * 100);
    const currIdx = Math.max(
      0,
      QUESTION_BANK.findIndex((item) => item.id === q.id)
    );
    const prevQuestion = currIdx > 0 ? QUESTION_BANK[currIdx - 1] : null;
    const nextQuestion = currIdx < QUESTION_BANK.length - 1 ? QUESTION_BANK[currIdx + 1] : null;
    const isActiveSolved = Boolean(solvedMap[q.id]);

    const activeRun =
      uiState.lastRun && uiState.lastRun.questionId === q.id && uiState.lastRun.locale === locale
        ? uiState.lastRun
        : null;

    const activeAiResult =
      uiState.aiResult && uiState.aiResult.questionId === q.id && uiState.aiResult.locale === locale
        ? uiState.aiResult.result
        : null;

    const aiQuota = store.getAiQuotaStatus();
    const aiDisabled = uiState.aiLoading || aiQuota.cooldownRemainingSec > 0 || !uiState.formulaText.trim();
    const aiButtonText = uiState.aiLoading
      ? s.aiDiagnosingBtn
      : aiQuota.cooldownRemainingSec > 0
        ? s.aiCooldownBtn(aiQuota.cooldownRemainingSec)
        : aiQuota.isDailyLimitReached
          ? s.aiQuotaExhaustedBtn
          : s.aiDiagnoseBtn;

    // Column 1: Difficulty filter pills + filtered question list
    const filterKeys = ['all', 'beginner', 'intermediate', 'advanced'];
    const filterPillsHtml = filterKeys
      .map((key) => {
        const isFilterActive = uiState.difficultyFilter === key;
        return `
          <button
            type="button"
            class="q-filter-pill${isFilterActive ? ' is-active' : ''}"
            data-action="set-difficulty-filter"
            data-filter="${key}"
            aria-pressed="${isFilterActive ? 'true' : 'false'}"
          >
            ${escapeHtml(s.difficultyFilters[key])}
          </button>
        `;
      })
      .join('');

    const filteredQuestions =
      uiState.difficultyFilter === 'all'
        ? QUESTION_BANK
        : QUESTION_BANK.filter((item) => item.difficulty === uiState.difficultyFilter);

    const questionItemsHtml =
      filteredQuestions.length > 0
        ? filteredQuestions
            .map((item) => {
              const itemLoc = item.locales[locale];
              const isActive = item.id === q.id;
              const isSolved = Boolean(solvedMap[item.id]);
              return `
                <button
                  type="button"
                  class="q-item${isActive ? ' is-active' : ''}${isSolved ? ' is-solved' : ''}"
                  data-action="select-question"
                  data-qid="${escapeHtml(item.id)}"
                >
                  <div class="q-item-top">
                    <span class="q-order">#${String(item.order).padStart(2, '0')}</span>
                    <span class="q-diff q-diff-${item.difficulty}">${escapeHtml(s.difficulty[item.difficulty])}</span>
                    ${isSolved ? `<span class="q-check" aria-label="${escapeHtml(s.solvedBadgeAria)}">✓</span>` : ''}
                  </div>
                  <div class="q-item-title">${escapeHtml(itemLoc.title)}</div>
                  <div class="q-item-fns">
                    ${item.requiredFunctions.map((fn) => `<code>${escapeHtml(fn)}</code>`).join('')}
                  </div>
                </button>
              `;
            })
            .join('')
        : `<p class="muted-empty q-filter-empty">${escapeHtml(s.filterEmpty)}</p>`;

    // Mobile formula blocks
    const blocksHtml = loc.formulaBlocks
      .map(
        (block) =>
          `<button type="button" class="formula-block-chip" data-action="insert-block" data-token="${escapeHtml(block)}">${escapeHtml(block)}</button>`
      )
      .join('');

    // Hints
    const revealedHintsHtml =
      uiState.revealedHints > 0
        ? `
          <div class="panel-card hints-card">
            <h3 class="panel-title">${escapeHtml(s.hintBtn)} (${uiState.revealedHints}/${loc.hints.length})</h3>
            <ol class="hints-list">
              ${loc.hints
                .slice(0, uiState.revealedHints)
                .map((hint) => `<li>${escapeHtml(hint)}</li>`)
                .join('')}
            </ol>
          </div>
        `
        : '';

    // Test cases result HTML
    let testResultsHtml = `<p class="muted-empty">${escapeHtml(s.resultsEmpty)}</p>`;
    if (activeRun) {
      const bannerClass = activeRun.passed ? 'status-banner is-pass' : 'status-banner is-fail';
      const bannerText = activeRun.passed
        ? s.allPassedBanner
        : s.partialPassedBanner(activeRun.suite.passedCount, activeRun.suite.totalCount);

      const tcRows = activeRun.suite.results
        .map(
          (r) => `
            <li class="tc-item ${r.passed ? 'is-pass' : 'is-fail'}">
              <div class="tc-head">
                <span class="tc-badge">${r.passed ? 'PASS' : 'FAIL'}</span>
                <span class="tc-label">${escapeHtml(r.label)}</span>
              </div>
              <div class="tc-values">
                <span><strong>${escapeHtml(s.expectedLabel)}:</strong> <code>${escapeHtml(formatDisplayValue(r.expected))}</code></span>
                <span><strong>${escapeHtml(s.actualLabel)}:</strong> <code>${escapeHtml(formatDisplayValue(r.actual))}</code></span>
              </div>
            </li>
          `
        )
        .join('');

      testResultsHtml = `
        <div class="${bannerClass}">${escapeHtml(bannerText)}</div>
        <ul class="tc-list">${tcRows}</ul>
      `;
    }

    // Layer 1 Diagnostics HTML
    let diagnosticsHtml = '';
    if (activeRun) {
      const diag = activeRun.diagnosis;
      const findingsHtml = diag.findings
        .map((f) => {
          const certLabel = f.certainty === 'fact' ? s.certaintyFact : s.certaintyHint;
          return `
            <div class="finding-card severity-${f.severity}">
              <div class="finding-meta">
                <span class="cert-badge cert-${f.certainty}">${escapeHtml(certLabel)}</span>
                <span class="rule-id">${escapeHtml(f.ruleId)}</span>
              </div>
              <h4 class="finding-title">${escapeHtml(f.title)}</h4>
              <p class="finding-msg">${escapeHtml(f.message)}</p>
              ${f.suggestion ? `<p class="finding-suggestion">${escapeHtml(f.suggestion)}</p>` : ''}
            </div>
          `;
        })
        .join('');

      const escalateHint = diag.canEscalateToLayer2
        ? `<p class="layer2-note">${escapeHtml(s.layer2ReadyNote)}</p>`
        : '';

      if (findingsHtml || escalateHint) {
        diagnosticsHtml = `
          <section class="panel-card layer1-card">
            <div class="panel-header-row">
              <h3 class="panel-title">${escapeHtml(s.diagnosticsTitle)}</h3>
              <div class="diag-badges">
                <span class="layer-badge layer-1">${escapeHtml(s.layer1Badge)}</span>
                ${diag.fromCache ? `<span class="cache-badge">${escapeHtml(s.cachedBadge)}</span>` : ''}
              </div>
            </div>
            ${findingsHtml}
            ${escalateHint}
          </section>
        `;
      }
    }

    // Layer 2 AI Diagnosis Card (distinct violet badge + honest AI disclaimer)
    let layer2CardHtml = '';
    if (activeAiResult && activeAiResult.layer === 2 && activeAiResult.findings.length > 0) {
      const f = activeAiResult.findings[0];
      const providerTag = activeAiResult.provider ? activeAiResult.provider.toUpperCase() : 'AI';
      layer2CardHtml = `
        <section class="panel-card layer2-card">
          <div class="panel-header-row">
            <div class="diag-badges">
              <span class="layer-badge layer-2">${escapeHtml(s.layer2Badge)}</span>
              <span class="cert-badge cert-ai">${escapeHtml(s.certaintyAi)} · ${escapeHtml(providerTag)}</span>
              ${activeAiResult.fromCache ? `<span class="cache-badge">${escapeHtml(s.cachedBadge)}</span>` : ''}
            </div>
          </div>
          <h4 class="finding-title">${escapeHtml(f.title)}</h4>
          <p class="finding-msg">${escapeHtml(f.message)}</p>
          ${f.suggestion ? `<p class="finding-suggestion">${escapeHtml(f.suggestion)}</p>` : ''}
          <p class="ai-disclaimer">${escapeHtml(activeAiResult.disclaimer || s.aiDisclaimerDefault)}</p>
        </section>
      `;
    }

    // Solved celebration card (includes prev/next nav + static voluntary sponsorship link)
    let solvedCardHtml = '';
    if (activeRun?.passed) {
      solvedCardHtml = `
        <section class="panel-card solved-card">
          <div class="solved-header">
            <span class="solved-icon" aria-hidden="true">🎉</span>
            <h3>${escapeHtml(s.solvedCardTitle)}</h3>
          </div>
          <div class="solved-nav-row">
            <button
              type="button"
              class="btn-secondary solved-nav-btn"
              data-action="select-question"
              data-qid="${prevQuestion ? escapeHtml(prevQuestion.id) : ''}"
              ${prevQuestion ? '' : 'disabled'}
            >
              ${escapeHtml(s.prevQuestionBtn)}
            </button>
            <button
              type="button"
              class="btn-primary solved-nav-btn"
              data-action="select-question"
              data-qid="${nextQuestion ? escapeHtml(nextQuestion.id) : ''}"
              ${nextQuestion ? '' : 'disabled'}
            >
              ${escapeHtml(s.nextQuestionBtn)}
            </button>
          </div>
          <div class="solved-share-row">
            <button
              type="button"
              class="solved-share-btn${uiState.copiedKey === 'drill-link' ? ' is-copied' : ''}"
              data-action="copy-drill-link"
              data-qid="${escapeHtml(q.id)}"
            >
              <span aria-hidden="true">${uiState.copiedKey === 'drill-link' ? '✓' : '🔗'}</span>
              <span>${escapeHtml(uiState.copiedKey === 'drill-link' ? s.copiedDrillLinkBtn : s.copyDrillLinkBtn)}</span>
            </button>
          </div>
          <div class="solved-sponsor-box">
            <p class="solved-sponsor-lead">${escapeHtml(s.solvedCardSponsorLead)}</p>
            ${renderSponsorLinks(locale, 'full')}
          </div>
        </section>
      `;
    }

    // Layer 3 Offline Reference Solution & Excel Version Compatibility card
    let fallbackCardHtml = '';
    const autoLayer3 = activeAiResult && activeAiResult.layer === 3 ? activeAiResult : null;
    if (uiState.showFallback || activeRun?.passed || autoLayer3) {
      const l3 =
        autoLayer3 ||
        buildLayer3Fallback({
          question: q,
          locale,
          reason: activeRun?.passed ? 'manual' : 'manual',
        });
      const altFormulas = loc.referenceSolution.alternativeFormulas || [];
      const fallbackBannerMsg = l3.findings?.[0]?.message || '';
      fallbackCardHtml = `
        <section class="panel-card fallback-card">
          <div class="panel-header-row">
            <h3 class="panel-title">${escapeHtml(s.refFormulaLabel)}</h3>
            <div class="diag-badges">
              <span class="layer-badge layer-3">${escapeHtml(s.layer3Badge)}</span>
              ${autoLayer3 ? `<span class="cert-badge cert-fallback">${escapeHtml(s.certaintyFallback)}</span>` : ''}
            </div>
          </div>
          ${fallbackBannerMsg ? `<p class="fallback-reason-note">${escapeHtml(fallbackBannerMsg)}</p>` : ''}
          <div class="code-box">
            <code>${escapeHtml(l3.fallback.formula)}</code>
            <button type="button" class="copy-mini-btn" data-action="copy-formula" data-copy-key="main" data-formula="${escapeHtml(l3.fallback.formula)}">
              ${escapeHtml(uiState.copiedKey === 'main' ? s.copiedBtn : s.copyBtn)}
            </button>
          </div>
          ${
            altFormulas.length > 0
              ? `
                <div class="ref-subblock">
                  <span class="ref-label">${escapeHtml(s.refAltLabel)}</span>
                  <div class="code-box">
                    <code>${escapeHtml(altFormulas[0])}</code>
                    <button type="button" class="copy-mini-btn" data-action="copy-formula" data-copy-key="alt" data-formula="${escapeHtml(altFormulas[0])}">
                      ${escapeHtml(uiState.copiedKey === 'alt' ? s.copiedBtn : s.copyBtn)}
                    </button>
                  </div>
                </div>
              `
              : ''
          }
          <div class="ref-subblock">
            <span class="ref-label">${escapeHtml(s.refExplainLabel)}</span>
            <p class="ref-text">${escapeHtml(l3.fallback.explanation)}</p>
          </div>
          <div class="ref-subblock compat-box">
            <span class="ref-label">${escapeHtml(s.refCompatLabel)}</span>
            <p class="ref-text">${escapeHtml(l3.fallback.versionCompatibility)}</p>
          </div>
        </section>
      `;
    }

    const spreadsheetHtml = renderSpreadsheetHtml({
      dataset: loc.dataset,
      targetCell: loc.targetCell,
      targetPreview: activeRun
        ? {
            hasRun: true,
            ok: activeRun.evalPrimary.ok,
            passed: activeRun.passed,
            value: activeRun.evalPrimary.value,
          }
        : null,
      targetLabel: s.sheetTargetCellPlaceholder(loc.targetCell),
      targetLegendText: s.sheetTargetLegend(loc.targetCell),
    });

    return `
      <main class="workspace-grid">
        <!-- Column 1: Question Bank & Progress -->
        <aside class="col-left" aria-label="${escapeHtml(s.questionListTitle)}">
          <div class="panel-card q-bank-card">
            <button
              type="button"
              class="mobile-q-toggle${uiState.mobileDrawerOpen ? ' is-open' : ''}"
              data-action="toggle-mobile-drawer"
              aria-expanded="${uiState.mobileDrawerOpen ? 'true' : 'false'}"
              aria-controls="fx-q-bank-body"
              aria-label="${escapeHtml(s.mobileDrawerAria(uiState.mobileDrawerOpen))}"
            >
              <span class="mobile-q-toggle-main">
                <span class="mobile-q-pos">${escapeHtml(s.questionPosition(currIdx + 1, QUESTION_BANK.length))}</span>
                <span class="mobile-q-sep" aria-hidden="true">・</span>
                <span class="mobile-q-title">${escapeHtml(loc.title)}</span>
                ${isActiveSolved ? `<span class="q-check mobile-q-check" aria-label="${escapeHtml(s.solvedBadgeAria)}">✓</span>` : ''}
              </span>
              <span class="mobile-q-toggle-meta">
                <span class="mobile-q-progress">${escapeHtml(s.solvedCounter(solvedCount, QUESTION_BANK.length))}</span>
                <span class="mobile-q-chevron" aria-hidden="true">${uiState.mobileDrawerOpen ? '▲' : '▼'}</span>
              </span>
            </button>

            <div id="fx-q-bank-body" class="q-bank-body${uiState.mobileDrawerOpen ? ' is-mobile-open' : ''}">
              <div class="panel-header-row q-bank-desktop-head">
                <h2 class="panel-title">${escapeHtml(s.questionListTitle)}</h2>
                <span class="progress-text">${escapeHtml(s.solvedCounter(solvedCount, QUESTION_BANK.length))}</span>
              </div>
              <div class="progress-track" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100">
                <div class="progress-fill" style="width:${progressPct}%"></div>
              </div>
              <div class="q-filter-bar" role="group" aria-label="${escapeHtml(s.filterAriaLabel)}">
                ${filterPillsHtml}
              </div>
              <div class="q-list">${questionItemsHtml}</div>
            </div>
          </div>

          <div class="panel-card whitelist-card">
            <h3 class="panel-title">${escapeHtml(s.whitelistTitle)}</h3>
            <div class="whitelist-pills">
              ${WHITELISTED_FUNCTIONS.map((fn) => `<span class="fn-pill">${fn}</span>`).join('')}
            </div>
          </div>
        </aside>

        <!-- Column 2: Scenario, Spreadsheet & Formula Bar -->
        <section class="col-center" aria-label="Drill Editor">
          <article class="panel-card scenario-card">
            <div class="scenario-head">
              <div>
                <div class="scenario-badges">
                  <span class="q-diff q-diff-${q.difficulty}">${escapeHtml(s.difficulty[q.difficulty])}</span>
                  <span class="target-pill">${escapeHtml(s.targetCellBadge(loc.targetCell))}</span>
                </div>
                <h1 class="question-title">${escapeHtml(loc.title)}</h1>
              </div>
              <div class="required-fn-list">
                ${q.requiredFunctions.map((fn) => `<code>${escapeHtml(fn)}</code>`).join('')}
              </div>
            </div>
            <div class="scenario-body">
              <p class="scenario-text"><strong>${escapeHtml(s.scenarioLabel)}：</strong>${escapeHtml(loc.scenario)}</p>
              <p class="prompt-text"><strong>${escapeHtml(s.taskLabel)}：</strong>${escapeHtml(loc.prompt)}</p>
            </div>
          </article>

          <div class="panel-card sheet-card">
            <div class="panel-header-row">
              <h2 class="panel-title">${escapeHtml(s.sheetPreviewTitle)}</h2>
              ${
                loc.dataset.extraCells
                  ? `<span class="extra-legend">${escapeHtml(s.extraCellsLabel)}</span>`
                  : ''
              }
            </div>
            ${spreadsheetHtml}
          </div>

          <div class="panel-card editor-card">
            <div class="editor-guide-row">
              <label for="fx-formula-input" class="editor-guide-title">
                ✍️ ${escapeHtml(s.formulaEditorHeading(loc.targetCell))}
              </label>
              <span class="editor-guide-sub">${escapeHtml(s.formulaEditorSub)}</span>
            </div>

            <form id="fx-formula-form" class="formula-form" autocomplete="off">
              <label for="fx-formula-input" class="fx-prefix" aria-label="Formula input">fx</label>
              <input
                id="fx-formula-input"
                type="text"
                class="fx-input"
                spellcheck="false"
                autocapitalize="off"
                autocomplete="off"
                placeholder="${escapeHtml(s.formulaBarPlaceholder)}"
                value="${escapeHtml(uiState.formulaText)}"
              />
              <button type="submit" class="btn-primary btn-run-check">${escapeHtml(s.runBtn)}</button>
            </form>

            <div class="editor-actions">
              <button
                type="button"
                class="btn-ai"
                data-action="request-ai"
                title="${escapeHtml(!uiState.formulaText.trim() ? s.aiDiagnoseDisabledTip : s.aiDiagnoseBtn)}"
                ${aiDisabled ? 'disabled' : ''}
              >
                🤖 ${escapeHtml(aiButtonText)}
              </button>
              <button
                type="button"
                class="btn-secondary"
                data-action="reveal-hint"
                ${uiState.revealedHints >= loc.hints.length ? 'disabled' : ''}
              >
                💡 ${escapeHtml(uiState.revealedHints === 0 ? s.hintBtn : s.nextHintBtn)}
              </button>
              <button type="button" class="btn-secondary" data-action="toggle-fallback">
                📘 ${escapeHtml(s.fallbackBtn)}
              </button>
              <button type="button" class="btn-secondary" data-action="clear-formula">${escapeHtml(s.clearBtn)}</button>
              <button type="button" class="btn-ghost desktop-only-btn" data-action="toggle-desktop-blocks">
                🧩 ${escapeHtml(s.mobileBlocksTitle)}
              </button>
            </div>
            <p class="ai-quota-meta">${escapeHtml(s.aiQuotaLabel(aiQuota.remainingToday, aiQuota.dailyLimit))}</p>

            <!-- Mobile (< 768px) always-visible Formula Block quick-insert tray -->
            <div class="mobile-blocks-tray${uiState.showDesktopBlocks ? ' is-desktop-open' : ''}">
              <div class="mobile-blocks-head">
                <span class="mobile-blocks-title">${escapeHtml(s.mobileBlocksTitle)}</span>
                <span class="mobile-blocks-sub">${escapeHtml(s.mobileBlocksSub)}</span>
              </div>
              <div class="mobile-blocks-list">${blocksHtml}</div>
            </div>

            <div class="editor-nav-row" aria-label="Question navigation">
              <button
                type="button"
                class="btn-secondary nav-step-btn"
                data-action="select-question"
                data-qid="${prevQuestion ? escapeHtml(prevQuestion.id) : ''}"
                ${prevQuestion ? '' : 'disabled'}
              >
                ${escapeHtml(s.prevQuestionBtn)}
              </button>
              <span class="editor-nav-pos">${escapeHtml(s.questionPosition(currIdx + 1, QUESTION_BANK.length))}</span>
              <button
                type="button"
                class="btn-secondary nav-step-btn"
                data-action="select-question"
                data-qid="${nextQuestion ? escapeHtml(nextQuestion.id) : ''}"
                ${nextQuestion ? '' : 'disabled'}
              >
                ${escapeHtml(s.nextQuestionBtn)}
              </button>
            </div>
          </div>
        </section>

        <!-- Column 3: Verification, Layer 1 Diagnostics, Layer 2 AI & Layer 3 Fallback -->
        <aside class="col-right" aria-label="${escapeHtml(s.resultsTitle)}">
          ${solvedCardHtml}

          <section class="panel-card">
            <h2 class="panel-title">${escapeHtml(s.resultsTitle)}</h2>
            ${testResultsHtml}
          </section>

          ${diagnosticsHtml}
          ${layer2CardHtml}
          ${revealedHintsHtml}
          ${fallbackCardHtml}
        </aside>
      </main>
    `;
  }

  function renderBackupModal() {
    if (!uiState.showBackupModal) return '';
    const s = getStrings();
    const noticeHtml = uiState.backupNotice
      ? `<p class="modal-notice is-${uiState.backupNotice.type}">${escapeHtml(uiState.backupNotice.text)}</p>`
      : '';

    return `
      <div class="modal-backdrop" data-action="close-backup-backdrop" role="dialog" aria-modal="true" aria-labelledby="backup-modal-title">
        <div class="modal-card">
          <div class="panel-header-row">
            <h2 id="backup-modal-title" class="panel-title">${escapeHtml(s.backupModalTitle)}</h2>
            <button type="button" class="btn-ghost" data-action="close-backup" aria-label="${escapeHtml(s.closeBtn)}">✕</button>
          </div>
          <p class="modal-desc">${escapeHtml(s.backupModalDesc)}</p>
          ${noticeHtml}
          <div class="modal-actions">
            <button type="button" class="btn-primary" data-action="export-json">⬇ ${escapeHtml(s.exportBtn)}</button>
            <label class="btn-secondary file-upload-btn">
              ⬆ ${escapeHtml(s.importBtn)}
              <input id="fx-import-file" type="file" accept="application/json,.json" hidden />
            </label>
            <button type="button" class="btn-danger-outline" data-action="reset-progress">${escapeHtml(s.resetBtn)}</button>
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    updateDocumentMeta();
    const mainContent = uiState.route === '/' ? renderWorkspace() : renderLegalPage(uiState.route);
    rootEl.innerHTML = `
      <div class="app-shell">
        ${renderNavbar()}
        ${mainContent}
        ${renderFooter()}
        ${renderBackupModal()}
      </div>
    `;
    bindEvents();
  }

  function bindEvents() {
    const form = rootEl.querySelector('#fx-formula-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        runEvaluation();
      });
    }

    const input = rootEl.querySelector('#fx-formula-input');
    if (input instanceof HTMLInputElement) {
      input.addEventListener('input', (e) => {
        uiState.formulaText = e.target.value;
        store.setDraft(uiState.activeQuestionId, getLocale(), uiState.formulaText);
        const aiBtn = rootEl.querySelector('[data-action="request-ai"]');
        if (aiBtn instanceof HTMLButtonElement) {
          const quota = store.getAiQuotaStatus();
          aiBtn.disabled = uiState.aiLoading || quota.cooldownRemainingSec > 0 || !uiState.formulaText.trim();
        }
      });
    }

    const importFileInput = rootEl.querySelector('#fx-import-file');
    if (importFileInput instanceof HTMLInputElement) {
      importFileInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          const res = store.importJson(text);
          const s = getStrings();
          if (res.ok) {
            uiState.backupNotice = { type: 'success', text: s.importSuccess(res.solvedCount) };
            syncDraftForActiveQuestion();
          } else {
            uiState.backupNotice = { type: 'error', text: s.importFailed(res.error) };
          }
        } catch {
          uiState.backupNotice = { type: 'error', text: getStrings().importFailed('Read error') };
        }
        render();
      });
    }
  }

  // Delegated click handler on rootEl (registered once)
  rootEl.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    // Internal clean-URL navigation
    const routeAnchor = target.closest('a[data-route]');
    if (routeAnchor) {
      e.preventDefault();
      const nextRoute = routeAnchor.getAttribute('data-route') || '/';
      navigateTo(nextRoute, () => {
        uiState.route = resolveRoute(nextRoute);
        window.scrollTo({ top: 0, behavior: 'instant' });
        render();
      });
      return;
    }

    const actionEl = target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.getAttribute('data-action');

    if (action === 'toggle-locale') {
      const nextLocale = getLocale() === 'zh-TW' ? 'en-US' : 'zh-TW';
      store.setLocale(nextLocale);
      uiState.revealedHints = 0;
      uiState.lastRun = null;
      syncDraftForActiveQuestion();
      render();
      return;
    }

    if (action === 'select-question') {
      const qid = actionEl.getAttribute('data-qid');
      if (qid) {
        selectQuestionById(qid);
      }
      return;
    }

    if (action === 'set-difficulty-filter') {
      const nextFilter = actionEl.getAttribute('data-filter') || 'all';
      if (['all', 'beginner', 'intermediate', 'advanced'].includes(nextFilter)) {
        uiState.difficultyFilter = nextFilter;
        render();
      }
      return;
    }

    if (action === 'toggle-mobile-drawer') {
      uiState.mobileDrawerOpen = !uiState.mobileDrawerOpen;
      render();
      return;
    }

    if (action === 'focus-formula') {
      const input = rootEl.querySelector('#fx-formula-input');
      if (input instanceof HTMLInputElement) {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input.focus();
      }
      return;
    }

    if (action === 'insert-block') {
      const token = actionEl.getAttribute('data-token') || '';
      insertFormulaBlock(token);
      return;
    }

    if (action === 'clear-formula') {
      uiState.formulaText = '';
      uiState.lastRun = null;
      store.setDraft(uiState.activeQuestionId, getLocale(), '');
      render();
      const input = rootEl.querySelector('#fx-formula-input');
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }

    if (action === 'reveal-hint') {
      const maxHints = getActiveQuestion().locales[getLocale()].hints.length;
      if (uiState.revealedHints < maxHints) {
        uiState.revealedHints += 1;
        render();
      }
      return;
    }

    if (action === 'toggle-fallback') {
      uiState.showFallback = !uiState.showFallback;
      render();
      return;
    }

    if (action === 'request-ai') {
      triggerAiDiagnosis();
      return;
    }

    if (action === 'toggle-desktop-blocks') {
      uiState.showDesktopBlocks = !uiState.showDesktopBlocks;
      render();
      return;
    }

    if (action === 'copy-formula') {
      const formula = actionEl.getAttribute('data-formula') || '';
      const key = actionEl.getAttribute('data-copy-key') || 'main';
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(formula).catch(() => {});
      }
      uiState.copiedKey = key;
      render();
      setTimeout(() => {
        if (uiState.copiedKey === key) {
          uiState.copiedKey = null;
          render();
        }
      }, 1500);
      return;
    }

    if (action === 'copy-drill-link') {
      const qid = actionEl.getAttribute('data-qid') || uiState.activeQuestionId;
      const shareUrl = buildDrillShareUrl(qid);
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(shareUrl).catch(() => {});
      } else if (typeof document !== 'undefined') {
        try {
          const tempInput = document.createElement('textarea');
          tempInput.value = shareUrl;
          tempInput.setAttribute('readonly', '');
          tempInput.style.position = 'fixed';
          tempInput.style.opacity = '0';
          document.body.appendChild(tempInput);
          tempInput.select();
          document.execCommand('copy');
          tempInput.remove();
        } catch {
          // Ignore clipboard fallback errors in restricted contexts
        }
      }
      uiState.copiedKey = 'drill-link';
      render();
      setTimeout(() => {
        if (uiState.copiedKey === 'drill-link') {
          uiState.copiedKey = null;
          render();
        }
      }, 1800);
      return;
    }

    if (action === 'open-backup') {
      uiState.showBackupModal = true;
      uiState.backupNotice = null;
      render();
      return;
    }

    if (action === 'close-backup' || (action === 'close-backup-backdrop' && target === actionEl)) {
      uiState.showBackupModal = false;
      uiState.backupNotice = null;
      render();
      return;
    }

    if (action === 'export-json') {
      const payload = store.exportJson();
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fxdrill-progress-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    }

    if (action === 'reset-progress') {
      if (window.confirm(getStrings().resetConfirm)) {
        store.reset();
        diagCache.clear();
        uiState.formulaText = '';
        uiState.lastRun = null;
        uiState.backupNotice = null;
        uiState.showBackupModal = false;
        render();
      }
    }
  });

  if (typeof window !== 'undefined') {
    window.addEventListener('popstate', () => {
      uiState.route = resolveRoute(window.location.pathname);
      if (uiState.route === '/') {
        const qidFromUrl = resolveQuestionIdFromSearch(window.location.search);
        if (qidFromUrl && qidFromUrl !== uiState.activeQuestionId) {
          uiState.activeQuestionId = qidFromUrl;
          uiState.revealedHints = 0;
          uiState.showFallback = false;
          uiState.lastRun = null;
          syncDraftForActiveQuestion();
        }
      }
      render();
    });
  }

  render();
  return { engine, store };
}
