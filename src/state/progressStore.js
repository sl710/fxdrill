import { APP_CONFIG } from '../config/appConfig.js';

export const PROGRESS_SCHEMA_VERSION = 1;
const MAX_IMPORT_BYTES = 200_000;

/**
 * Format a Date object into local YYYY-MM-DD string.
 * @param {Date} [date]
 * @returns {string}
 */
export function toLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Compute day difference between two YYYY-MM-DD strings (b - a).
 * @param {string} dateA
 * @param {string} dateB
 * @returns {number}
 */
export function diffLocalDateKeys(dateA, dateB) {
  const parse = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  };
  const msA = parse(dateA);
  const msB = parse(dateB);
  if (msA === null || msB === null) return Number.NaN;
  return Math.round((msB - msA) / 86_400_000);
}

/**
 * Create a clean default progress state.
 * @param {'zh-TW' | 'en-US'} [locale]
 */
export function createEmptyProgress(locale = APP_CONFIG.defaultLocale) {
  return {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    locale: APP_CONFIG.supportedLocales.includes(locale) ? locale : APP_CONFIG.defaultLocale,
    solved: {},
    drafts: {},
    streak: {
      current: 0,
      longest: 0,
      lastSolvedDate: null,
    },
    aiUsage: {
      date: null,
      count: 0,
      lastRequestedAt: 0,
    },
  };
}

/**
 * Validate and normalize an imported or hydrated progress object.
 * Rejects invalid payloads safely without crashing.
 * @param {unknown} raw
 * @returns {{ ok: true, state: ReturnType<typeof createEmptyProgress> } | { ok: false, error: string }}
 */
export function validateProgressPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Progress payload must be a JSON object.' };
  }

  const obj = /** @type {Record<string, any>} */ (raw);
  if (obj.schemaVersion !== PROGRESS_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported schemaVersion: expected ${PROGRESS_SCHEMA_VERSION}, got ${String(obj.schemaVersion)}.`,
    };
  }

  const base = createEmptyProgress(
    APP_CONFIG.supportedLocales.includes(obj.locale) ? obj.locale : APP_CONFIG.defaultLocale
  );

  // Sanitize solved map
  if (obj.solved && typeof obj.solved === 'object' && !Array.isArray(obj.solved)) {
    for (const [qId, rec] of Object.entries(obj.solved)) {
      if (typeof qId !== 'string' || !qId.trim() || !rec || typeof rec !== 'object') continue;
      if (typeof rec.bestFormula !== 'string' || rec.bestFormula.length > 500) continue;
      base.solved[qId] = {
        bestFormula: rec.bestFormula,
        attempts: Number.isInteger(rec.attempts) && rec.attempts >= 1 ? rec.attempts : 1,
        solvedAt: typeof rec.solvedAt === 'string' ? rec.solvedAt : new Date().toISOString(),
      };
    }
  } else if (obj.solved !== undefined) {
    return { ok: false, error: 'Field "solved" must be an object.' };
  }

  // Sanitize drafts map
  if (obj.drafts && typeof obj.drafts === 'object' && !Array.isArray(obj.drafts)) {
    for (const [qId, locMap] of Object.entries(obj.drafts)) {
      if (typeof qId !== 'string' || !locMap || typeof locMap !== 'object' || Array.isArray(locMap)) continue;
      const cleanLocs = {};
      for (const loc of APP_CONFIG.supportedLocales) {
        if (typeof locMap[loc] === 'string' && locMap[loc].length <= 500) {
          cleanLocs[loc] = locMap[loc];
        }
      }
      if (Object.keys(cleanLocs).length > 0) {
        base.drafts[qId] = cleanLocs;
      }
    }
  }

  // Sanitize streak
  if (obj.streak && typeof obj.streak === 'object' && !Array.isArray(obj.streak)) {
    const current = Number.isInteger(obj.streak.current) && obj.streak.current >= 0 ? obj.streak.current : 0;
    const longest = Number.isInteger(obj.streak.longest) && obj.streak.longest >= 0 ? obj.streak.longest : current;
    const lastSolvedDate =
      typeof obj.streak.lastSolvedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.streak.lastSolvedDate)
        ? obj.streak.lastSolvedDate
        : null;
    base.streak = {
      current,
      longest: Math.max(longest, current),
      lastSolvedDate,
    };
  }

  // Sanitize aiUsage
  if (obj.aiUsage && typeof obj.aiUsage === 'object' && !Array.isArray(obj.aiUsage)) {
    base.aiUsage = {
      date:
        typeof obj.aiUsage.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.aiUsage.date)
          ? obj.aiUsage.date
          : null,
      count: Number.isInteger(obj.aiUsage.count) && obj.aiUsage.count >= 0 ? obj.aiUsage.count : 0,
      lastRequestedAt:
        typeof obj.aiUsage.lastRequestedAt === 'number' && Number.isFinite(obj.aiUsage.lastRequestedAt)
          ? obj.aiUsage.lastRequestedAt
          : 0,
    };
  }

  return { ok: true, state: base };
}

/**
 * Local-first progress store backed by browser localStorage (or injected Storage in tests).
 */
export class ProgressStore {
  /**
   * @param {{
   *   storage?: { getItem(k: string): string | null, setItem(k: string, v: string): void, removeItem?(k: string): void } | null,
   *   storageKey?: string,
   *   now?: () => Date,
   * }} [options]
   */
  constructor(options = {}) {
    this.storage =
      options.storage !== undefined
        ? options.storage
        : typeof globalThis !== 'undefined' && 'localStorage' in globalThis
          ? globalThis.localStorage
          : null;
    this.storageKey = options.storageKey ?? APP_CONFIG.storageKey;
    this.now = options.now ?? (() => new Date());
    this.state = this._load();
  }

  _load() {
    if (!this.storage) return createEmptyProgress();
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return createEmptyProgress();
      const parsed = JSON.parse(raw);
      const checked = validateProgressPayload(parsed);
      return checked.ok ? checked.state : createEmptyProgress();
    } catch {
      return createEmptyProgress();
    }
  }

  _save() {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch {
      // Ignore quota errors gracefully
    }
  }

  getState() {
    return this.state;
  }

  /**
   * Effective current streak taking today's date into account (returns 0 if expired > 1 day ago).
   */
  getActiveStreak() {
    const { current, lastSolvedDate } = this.state.streak;
    if (!lastSolvedDate || current <= 0) return 0;
    const diff = diffLocalDateKeys(lastSolvedDate, toLocalDateKey(this.now()));
    if (diff === 0 || diff === 1) return current;
    return 0;
  }

  /** @param {'zh-TW' | 'en-US'} locale */
  setLocale(locale) {
    if (!APP_CONFIG.supportedLocales.includes(locale)) return;
    this.state.locale = locale;
    this._save();
  }

  /**
   * Save in-progress formula draft for a question + locale.
   * @param {string} questionId
   * @param {'zh-TW' | 'en-US'} locale
   * @param {string} formula
   */
  setDraft(questionId, locale, formula) {
    if (!this.state.drafts[questionId]) {
      this.state.drafts[questionId] = {};
    }
    this.state.drafts[questionId][locale] = String(formula ?? '').slice(0, 500);
    this._save();
  }

  /**
   * @param {string} questionId
   * @param {'zh-TW' | 'en-US'} locale
   */
  getDraft(questionId, locale) {
    return this.state.drafts[questionId]?.[locale] ?? '';
  }

  /**
   * Record a solved question and update daily streak.
   * @param {string} questionId
   * @param {string} formula
   * @param {number} [attempts]
   */
  recordSolved(questionId, formula, attempts = 1) {
    const nowDate = this.now();
    const todayKey = toLocalDateKey(nowDate);
    const prev = this.state.solved[questionId];

    this.state.solved[questionId] = {
      bestFormula: formula,
      attempts: prev ? prev.attempts + attempts : attempts,
      solvedAt: nowDate.toISOString(),
    };

    const lastDate = this.state.streak.lastSolvedDate;
    if (!lastDate) {
      this.state.streak.current = 1;
    } else {
      const diff = diffLocalDateKeys(lastDate, todayKey);
      if (diff === 0) {
        // Already counted today; keep current streak (minimum 1)
        this.state.streak.current = Math.max(1, this.state.streak.current);
      } else if (diff === 1) {
        this.state.streak.current += 1;
      } else if (diff > 1) {
        this.state.streak.current = 1;
      }
    }

    this.state.streak.lastSolvedDate = todayKey;
    this.state.streak.longest = Math.max(this.state.streak.longest, this.state.streak.current);
    this._save();
    return this.state.solved[questionId];
  }

  /**
   * Read today's Layer 2 AI quota & 10-second cooldown state.
   * @param {number} [dailyLimit]
   * @param {number} [cooldownMs]
   */
  getAiQuotaStatus(
    dailyLimit = APP_CONFIG.aiDiagnostics.dailyLimit,
    cooldownMs = APP_CONFIG.aiDiagnostics.cooldownMs
  ) {
    const nowDate = this.now();
    const nowMs = nowDate.getTime();
    const todayKey = toLocalDateKey(nowDate);
    const usage = this.state.aiUsage || { date: null, count: 0, lastRequestedAt: 0 };

    const usedToday = usage.date === todayKey ? usage.count : 0;
    const remainingToday = Math.max(0, dailyLimit - usedToday);
    const elapsedSinceLast = usage.lastRequestedAt > 0 ? Math.max(0, nowMs - usage.lastRequestedAt) : cooldownMs;
    const cooldownRemainingMs = Math.max(0, cooldownMs - elapsedSinceLast);

    return {
      date: todayKey,
      usedToday,
      remainingToday,
      dailyLimit,
      isDailyLimitReached: usedToday >= dailyLimit,
      cooldownRemainingMs,
      cooldownRemainingSec: Math.ceil(cooldownRemainingMs / 1000),
    };
  }

  /**
   * Record a Layer 2 AI diagnosis request against today's quota and start cooldown.
   */
  recordAiRequest() {
    const nowDate = this.now();
    const todayKey = toLocalDateKey(nowDate);
    const prev = this.state.aiUsage || { date: null, count: 0, lastRequestedAt: 0 };
    const nextCount = prev.date === todayKey ? prev.count + 1 : 1;

    this.state.aiUsage = {
      date: todayKey,
      count: nextCount,
      lastRequestedAt: nowDate.getTime(),
    };
    this._save();
    return this.state.aiUsage;
  }

  /**
   * Export current progress as a formatted JSON string.
   * @returns {string}
   */
  exportJson() {
    return JSON.stringify(
      {
        app: APP_CONFIG.name,
        exportedAt: this.now().toISOString(),
        ...this.state,
      },
      null,
      2
    );
  }

  /**
   * Import progress from JSON string with strict schema validation.
   * @param {string} rawText
   * @returns {{ ok: true, solvedCount: number, streak: number } | { ok: false, error: string }}
   */
  importJson(rawText) {
    if (typeof rawText !== 'string' || rawText.trim().length === 0) {
      return { ok: false, error: 'Empty JSON input.' };
    }
    if (rawText.length > MAX_IMPORT_BYTES) {
      return { ok: false, error: 'Imported file exceeds maximum allowed size (200 KB).' };
    }
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return { ok: false, error: 'Invalid JSON syntax.' };
    }
    const validated = validateProgressPayload(parsed);
    if (!validated.ok) return validated;

    this.state = validated.state;
    this._save();
    return {
      ok: true,
      solvedCount: Object.keys(this.state.solved).length,
      streak: this.getActiveStreak(),
    };
  }

  reset() {
    const keepLocale = this.state.locale;
    this.state = createEmptyProgress(keepLocale);
    this._save();
  }
}
