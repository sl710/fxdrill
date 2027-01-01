import { APP_CONFIG } from './config/appConfig.js';
import { createDefaultFormulaEngine } from './engine/index.js';
import { QUESTION_BANK } from './data/questions/index.js';
import { mountFxDrillApp } from './ui/appController.js';

/**
 * Pure metadata bootstrap helper (safe to invoke in Node tests without DOM).
 */
export function bootstrapApp() {
  const engine = createDefaultFormulaEngine();
  return {
    config: APP_CONFIG,
    engineMeta: engine.getEngineMeta(),
    questionCount: QUESTION_BANK.length,
  };
}

// Auto-mount when running inside a browser document
if (typeof document !== 'undefined') {
  const mount = () => {
    const root = document.getElementById('app');
    if (root) mountFxDrillApp(root);
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
}
