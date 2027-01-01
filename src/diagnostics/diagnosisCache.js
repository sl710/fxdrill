/**
 * Bounded LRU cache for Layer 1 & Layer 2 formula diagnostics (0 cost, 0 latency on hit).
 * Works purely in-memory in Node/tests and optionally syncs with browser localStorage.
 */
export class DiagnosisCache {
  /**
   * @param {import('./index.d.ts').DiagnosisCacheOptions} [options]
   */
  constructor(options = {}) {
    this.maxEntries = options.maxEntries ?? 200;
    this.storage = options.storage ?? null;
    this.storageKey = options.storageKey ?? 'fxdrill_diag_cache_v1';
    /** @type {Map<string, any>} */
    this.map = new Map();
    this._hydrate();
  }

  /**
   * Build deterministic cache key from questionId, locale, and formula.
   * @param {string} questionId
   * @param {string} locale
   * @param {string} formula
   */
  static makeKey(questionId, locale, formula) {
    const normalizedFormula = String(formula ?? '').trim();
    return `${questionId}::${locale}::${normalizedFormula}`;
  }

  _hydrate() {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return;
      const entries = JSON.parse(raw);
      if (Array.isArray(entries)) {
        for (const [k, v] of entries.slice(-this.maxEntries)) {
          if (typeof k === 'string') this.map.set(k, v);
        }
      }
    } catch {
      // Ignore corrupt cache gracefully
    }
  }

  _persist() {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(Array.from(this.map.entries())));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  /** @param {string} key */
  get(key) {
    if (!this.map.has(key)) return null;
    const value = this.map.get(key);
    // Refresh LRU order
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  /**
   * @param {string} key
   * @param {any} value
   */
  set(key, value) {
    if (this.map.has(key)) {
      this.map.delete(key);
    }
    this.map.set(key, value);
    if (this.map.size > this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) this.map.delete(oldestKey);
    }
    this._persist();
  }

  clear() {
    this.map.clear();
    this._persist();
  }

  get size() {
    return this.map.size;
  }
}
