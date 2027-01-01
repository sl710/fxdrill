export type SupportedLocale = 'zh-TW' | 'en-US';
export type CertaintyLevel = 'fact' | 'hint' | 'ai_suggestion' | 'reference_fallback';

export interface DiagnosticFinding {
  ruleId: string;
  severity: 'error' | 'warning' | 'info';
  certainty: CertaintyLevel;
  title: string;
  message: string;
  suggestion?: string;
}

export interface DiagnosisResult {
  layer: 1 | 2 | 3;
  fromCache: boolean;
  locale: SupportedLocale;
  certainty: CertaintyLevel;
  findings: DiagnosticFinding[];
  canEscalateToLayer2: boolean;
  blockedByCooldown?: boolean;
  cooldownRemainingSec?: number;
  provider?: 'groq' | 'gemini';
  model?: string;
  disclaimer?: string;
  fallback?: {
    formula: string;
    explanation: string;
    versionCompatibility: string;
    reason: string;
  };
}

export interface DiagnosisCacheOptions {
  maxEntries?: number;
  storage?: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
  } | null;
  storageKey?: string;
}
