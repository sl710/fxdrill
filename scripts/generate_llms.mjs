#!/usr/bin/env node
/**
 * Automated `/llms.txt` generator & drift detector for FxDrill.
 * Single source of truth: pulls metadata from APP_CONFIG, WHITELISTED_FUNCTIONS, and QUESTION_BANK.
 *
 * Usage:
 *   node scripts/generate_llms.mjs         # Regenerates public/llms.txt
 *   node scripts/generate_llms.mjs --check # Exits with code 1 if public/llms.txt is out of sync
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { APP_CONFIG } from '../src/config/appConfig.js';
import { createDefaultFormulaEngine, WHITELISTED_FUNCTIONS } from '../src/engine/index.js';
import { QUESTION_BANK } from '../src/data/questions/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const LLMS_PATH = path.join(ROOT_DIR, 'public', 'llms.txt');

/**
 * Render deterministic llms.txt markdown from live project SSOT.
 * @returns {string}
 */
export function generateLlmsContent() {
  const questionLines = QUESTION_BANK.map((q) => {
    const zh = q.locales['zh-TW'].title;
    const en = q.locales['en-US'].title;
    const fns = q.requiredFunctions.join(', ');
    return `- \`${q.id}\` (${q.difficulty} | ${fns}): ${en} / ${zh}`;
  }).join('\n');

  const engineMeta = createDefaultFormulaEngine().getEngineMeta();
  const functionList = WHITELISTED_FUNCTIONS.map((fn) => `\`${fn}\``).join(', ');
  const cooldownSec = Math.round(APP_CONFIG.aiDiagnostics.cooldownMs / 1000);
  const timeoutSec = Math.round(APP_CONFIG.aiDiagnostics.timeoutMs / 1000);
  const dailyLimit = APP_CONFIG.aiDiagnostics.dailyLimit;

  return `# ${APP_CONFIG.name}

> Free, open-access bilingual (zh-TW / en-US) Excel formula practice and diagnostics web application at ${APP_CONFIG.url} (a public tool & portfolio project by ${APP_CONFIG.brand}).

## Positioning
- **100% Free & Open Access**: No login, no paywall, no subscription, no license key, and no payment processing inside the app.
- **License**: ${APP_CONFIG.license} License. Uses a custom, MIT-licensed safe AST formula engine (\`${engineMeta.name} v${engineMeta.version}\` via \`FormulaEngineAdapter\`) with zero external dependencies.
- **Voluntary Sponsorship**: Optional static external links to Ko-fi (${APP_CONFIG.sponsorship.kofiUrl}) are provided strictly as voluntary support with no quid pro quo (${APP_CONFIG.sponsorship.disclosure['zh-TW']}).

## Core Capabilities
- **Bilingual Business Scenarios (\`zh-TW\` / \`en-US\`)**: Switching languages synchronously swaps the UI, workplace scenarios, spreadsheet datasets, and verification test cases.
- **${WHITELISTED_FUNCTIONS.length} Core Whitelisted Excel Functions**: ${functionList}.
- **3-Layer Cost-Safe Formula Diagnostics**:
  1. **Layer 1 (Offline Rules & Local Cache)**: Zero-cost, zero-latency deterministic syntax & Excel pitfall rules distinguishing verified facts from hints.
  2. **Layer 2 (Cloudflare Worker \`/api/diagnose\`)**: Free-tier Groq with automatic Gemini Flash failover, strict CORS whitelist, ${timeoutSec}s timeout, ${cooldownSec}s client cooldown, and ${dailyLimit} free requests/day cap.
  3. **Layer 3 (Offline Reference Fallback)**: Seamless fallback to built-in reference solutions and Excel version compatibility notes on HTTP 429, timeout, offline state, or daily cap reached.
- **Local-First Progress**: Solved drills, daily streaks, and bilingual drafts are stored strictly in browser \`localStorage\` (\`${APP_CONFIG.storageKey}\`) with JSON export/import.

## Seed Question Bank (${QUESTION_BANK.length} Bilingual Drills)
${questionLines}

## Clean Routes
- \`${APP_CONFIG.url}/\` — Interactive Excel formula drill workspace (supports \`?q=<questionId>\` direct drill links)
- \`${APP_CONFIG.url}${APP_CONFIG.legalRoutes.privacy}\` — Privacy policy
- \`${APP_CONFIG.url}${APP_CONFIG.legalRoutes.terms}\` — Terms of use
- \`${APP_CONFIG.url}${APP_CONFIG.legalRoutes.support}\` — Support, FAQ & Changelog
- \`${APP_CONFIG.url}/llms.txt\` — Machine-readable project summary

## Documentation
- Roadmap (SSOT): \`docs/ROADMAP.md\`
- System Specification: \`docs/SYSTEM_SPEC.md\`
- Deployment Checklist: \`docs/DEPLOY_CHECKLIST.md\`
`;
}

function runCli() {
  const checkMode = process.argv.includes('--check');
  const expected = generateLlmsContent();

  if (checkMode) {
    if (!fs.existsSync(LLMS_PATH)) {
      console.error('FAIL: public/llms.txt does not exist. Run: node scripts/generate_llms.mjs');
      process.exit(1);
    }
    const actual = fs.readFileSync(LLMS_PATH, 'utf8');
    if (actual !== expected) {
      console.error('FAIL: public/llms.txt is out of sync with SSOT. Run: node scripts/generate_llms.mjs');
      process.exit(1);
    }
    console.log('OK: public/llms.txt is up to date.');
    return;
  }

  fs.mkdirSync(path.dirname(LLMS_PATH), { recursive: true });
  fs.writeFileSync(LLMS_PATH, expected, 'utf8');
  console.log(`Generated ${path.relative(ROOT_DIR, LLMS_PATH)} (${QUESTION_BANK.length} bilingual drills, ${WHITELISTED_FUNCTIONS.length} functions).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runCli();
}
