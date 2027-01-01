#!/usr/bin/env node
/**
 * FxDrill Automated Bank & Compliance Validator (`scripts/validate_bank.mjs`)
 *
 * Verifies:
 * 1. Zero compliance violations (no SheetCraft, HyperFormula, Paywall, LicenseKeyModal, Lemon Squeezy)
 * 2. Engine MIT license & exact 16-function whitelist
 * 3. Bilingual question schema completeness & genuine zh-TW / en-US dataset separation
 * 4. Reference & alternative solutions pass 100% of test cases via FormulaEngineAdapter
 * 5. Anti-hardcoding check (cell references required & >= 2 distinct test case outputs)
 * 6. Layer 1 static rules catch every documented common mistake & Layer 3 fallback works
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createDefaultFormulaEngine, WHITELIST_SET } from '../src/engine/index.js';
import { diagnoseLayer1, buildLayer3Fallback, DiagnosisCache } from '../src/diagnostics/index.js';
import { QUESTION_BANK } from '../src/data/questions/index.js';
import { LEGAL_PAGES } from '../src/data/legalPages.js';
import { APP_CONFIG } from '../src/config/appConfig.js';
import { resolveRoute } from '../src/router.js';
import { generateLlmsContent } from './generate_llms.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const REQUIRED_LOCALES = ['zh-TW', 'en-US'];

const FORBIDDEN_PATTERNS = [
  { label: 'Old name "SheetCraft"', regex: /\bSheetCraft\b/i },
  { label: 'Forbidden GPL engine "HyperFormula"', regex: /\bhyperformula\b/i },
  { label: 'Forbidden paywall component "LicenseKeyModal"', regex: /\bLicenseKeyModal\b/i },
  { label: 'Forbidden payment flow "Restore Purchase"', regex: /Restore\s+Purchase/i },
  { label: 'Forbidden payment vendor "Lemon Squeezy"', regex: /lemon\s*squeezy/i },
  { label: 'Forbidden route "/refund"', regex: /['"`]\/refund(?:\/|['"`])/i },
];

const FORBIDDEN_SECRET_PATTERNS = [
  { label: 'Secret identifier "GROQ_API_KEY"', regex: /\bGROQ_API_KEY\b/ },
  { label: 'Secret identifier "GEMINI_API_KEY"', regex: /\bGEMINI_API_KEY\b/ },
  { label: 'Plaintext Groq key prefix "gsk_"', regex: /\bgsk_[A-Za-z0-9]{10,}\b/ },
  { label: 'Plaintext Google API key prefix "AIzaSy"', regex: /\bAIzaSy[A-Za-z0-9_-]{10,}\b/ },
];

const errors = [];
const warnings = [];

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function collectFiles(dirPath, collected = []) {
  if (!fs.existsSync(dirPath)) return collected;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, collected);
    } else {
      collected.push(full);
    }
  }
  return collected;
}

function runComplianceScan() {
  const targets = [
    path.join(ROOT_DIR, 'package.json'),
    path.join(ROOT_DIR, 'index.html'),
    path.join(ROOT_DIR, 'public'),
    path.join(ROOT_DIR, 'src'),
  ];

  const files = [];
  for (const target of targets) {
    if (!fs.existsSync(target)) {
      fail(`Required project path missing: ${path.relative(ROOT_DIR, target)}`);
      continue;
    }
    const stat = fs.statSync(target);
    if (stat.isDirectory()) collectFiles(target, files);
    else files.push(target);
  }

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT_DIR, file);
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.regex.test(content)) {
        fail(`Compliance violation in ${rel}: detected ${rule.label}`);
      }
    }
    for (const secretRule of FORBIDDEN_SECRET_PATTERNS) {
      if (secretRule.regex.test(content)) {
        fail(`Secret leakage violation in ${rel}: detected ${secretRule.label}`);
      }
    }
  }

  // Also scan dist/ (when built) and worker/wrangler.toml for secret leaks
  const secretScanExtras = [
    path.join(ROOT_DIR, 'dist'),
    path.join(ROOT_DIR, 'worker', 'wrangler.toml'),
  ];
  for (const extraTarget of secretScanExtras) {
    if (!fs.existsSync(extraTarget)) continue;
    const extraFiles = fs.statSync(extraTarget).isDirectory()
      ? collectFiles(extraTarget)
      : [extraTarget];
    for (const file of extraFiles) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(ROOT_DIR, file);
      for (const secretRule of FORBIDDEN_SECRET_PATTERNS) {
        if (secretRule.regex.test(content)) {
          fail(`Secret leakage violation in ${rel}: detected ${secretRule.label}`);
        }
      }
    }
  }

  // Ensure Cloudflare Worker never uses wildcard CORS '*'
  const workerEntry = path.join(ROOT_DIR, 'worker', 'src', 'index.js');
  if (fs.existsSync(workerEntry)) {
    const workerSrc = fs.readFileSync(workerEntry, 'utf8');
    if (/['"]Access-Control-Allow-Origin['"]\s*:\s*['"]\*['"]/.test(workerSrc)) {
      fail('Security violation in worker/src/index.js: wildcard CORS "*" is strictly forbidden');
    }
  }

  // Verify package.json name, license & engines.node
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
  if (pkg.name !== 'fxdrill') {
    fail(`package.json name must be "fxdrill", got "${pkg.name}"`);
  }
  if (pkg.license !== 'MIT') {
    fail(`package.json license must be "MIT", got "${pkg.license}"`);
  }
  if (!pkg.engines?.node || !String(pkg.engines.node).includes('20')) {
    fail('package.json must specify engines.node >= 20');
  }

  // Verify clean legal pages (/privacy, /terms, /support) and absence of /refund
  for (const route of ['/privacy', '/terms', '/support']) {
    if (resolveRoute(route) !== route) {
      fail(`Router failed to resolve required clean route "${route}"`);
    }
    for (const locale of REQUIRED_LOCALES) {
      const page = LEGAL_PAGES[route]?.[locale];
      if (!page || !page.heading || !Array.isArray(page.sections) || page.sections.length === 0) {
        fail(`Missing legal page content for ${route}[${locale}]`);
      }
    }
  }
  if (resolveRoute('/refund') !== 'not-found') {
    fail('Forbidden route "/refund" must resolve to "not-found"');
  }

  // Verify voluntary sponsorship disclosure wording
  const zhDisclosure = APP_CONFIG.sponsorship?.disclosure?.['zh-TW'] || '';
  const enDisclosure = (APP_CONFIG.sponsorship?.disclosure?.['en-US'] || '').toLowerCase();
  if (!zhDisclosure.includes('純自願') || !zhDisclosure.includes('無對價')) {
    fail('zh-TW sponsorship disclosure must explicitly state 純自願 & 無對價');
  }
  if (!enDisclosure.includes('voluntary') || !enDisclosure.includes('no quid pro quo')) {
    fail('en-US sponsorship disclosure must explicitly state voluntary & no quid pro quo');
  }

  // Verify public/llms.txt exists, mentions FxDrill, and matches SSOT generator
  const llmsPath = path.join(ROOT_DIR, 'public', 'llms.txt');
  if (!fs.existsSync(llmsPath)) {
    fail('Missing public/llms.txt');
  } else {
    const llms = fs.readFileSync(llmsPath, 'utf8');
    if (!llms.includes('FxDrill') || !llms.includes('fxdrill.lowkeylab.app')) {
      fail('public/llms.txt must reference FxDrill and fxdrill.lowkeylab.app');
    }
    const expectedLlms = generateLlmsContent();
    if (llms !== expectedLlms) {
      fail('public/llms.txt is out of sync with generate_llms.mjs. Run: node scripts/generate_llms.mjs');
    }
  }
}

function validateEngineContract(engine) {
  const meta = engine.getEngineMeta();
  if (meta.license !== 'MIT') {
    fail(`Engine license must be MIT, got ${meta.license}`);
  }
  if (meta.supportedFunctions.length !== 16) {
    fail(`Expected exactly 16 whitelisted functions, got ${meta.supportedFunctions.length}`);
  }
  return meta;
}

function validateQuestionBank(engine) {
  if (!Array.isArray(QUESTION_BANK) || QUESTION_BANK.length < 3) {
    fail(`Question bank must contain at least 3 seed questions, found ${QUESTION_BANK?.length ?? 0}`);
    return { totalTestsRun: 0, totalMistakesVerified: 0 };
  }

  const seenIds = new Set();
  const seenSlugs = new Set();
  const cache = new DiagnosisCache();
  let totalTestsRun = 0;
  let totalMistakesVerified = 0;

  for (const q of QUESTION_BANK) {
    if (!q.id || typeof q.id !== 'string') {
      fail('Question missing string id');
      continue;
    }
    if (seenIds.has(q.id)) fail(`Duplicate question id: ${q.id}`);
    seenIds.add(q.id);

    if (!q.slug || seenSlugs.has(q.slug)) fail(`Missing or duplicate slug on ${q.id}`);
    seenSlugs.add(q.slug);

    if (!Array.isArray(q.requiredFunctions) || q.requiredFunctions.length === 0) {
      fail(`${q.id}: requiredFunctions must be a non-empty array`);
    } else {
      for (const fn of q.requiredFunctions) {
        if (!WHITELIST_SET.has(fn)) {
          fail(`${q.id}: requiredFunction "${fn}" is NOT in the 16-function whitelist`);
        }
      }
    }

    // Verify bilingual localization & independent datasets
    for (const locale of REQUIRED_LOCALES) {
      const loc = q.locales?.[locale];
      if (!loc) {
        fail(`${q.id}: missing locale "${locale}"`);
        continue;
      }

      const prefix = `${q.id}[${locale}]`;
      for (const field of ['title', 'scenario', 'prompt', 'targetCell']) {
        if (!loc[field] || typeof loc[field] !== 'string' || !loc[field].trim()) {
          fail(`${prefix}: missing required string field "${field}"`);
        }
      }

      if (!Array.isArray(loc.formulaBlocks) || loc.formulaBlocks.length < 3) {
        fail(`${prefix}: formulaBlocks must provide mobile quick-insert chips (>= 3 items)`);
      }

      if (!loc.dataset || !Array.isArray(loc.dataset.headers) || !Array.isArray(loc.dataset.rows) || loc.dataset.rows.length === 0) {
        fail(`${prefix}: invalid or empty dataset`);
      }

      if (!Array.isArray(loc.testCases) || loc.testCases.length < 2) {
        fail(`${prefix}: must provide at least 2 test cases to prevent hardcoded constants`);
        continue;
      }

      const distinctExpected = new Set(loc.testCases.map((tc) => JSON.stringify(tc.expected)));
      if (distinctExpected.size < 2) {
        fail(`${prefix}: testCases must produce at least 2 distinct expected values`);
      }

      const ref = loc.referenceSolution;
      if (!ref || !ref.formula || !ref.explanation || !ref.versionCompatibility) {
        fail(`${prefix}: incomplete referenceSolution (formula, explanation, versionCompatibility required)`);
        continue;
      }

      // Execute primary reference solution + all alternative formulas
      const formulasToVerify = [
        { label: 'referenceSolution', formula: ref.formula },
        ...(ref.alternativeFormulas ?? []).map((f, idx) => ({
          label: `alternativeFormulas[${idx}]`,
          formula: f,
        })),
      ];

      for (const entry of formulasToVerify) {
        const suite = engine.evaluateAgainstTestCases(entry.formula, loc.testCases);
        totalTestsRun += suite.totalCount;

        if (!suite.hasCellReference) {
          fail(`${prefix} (${entry.label}): solution does not reference any cell`);
        }

        for (const fn of suite.usedFunctions) {
          if (!WHITELIST_SET.has(fn)) {
            fail(`${prefix} (${entry.label}): uses non-whitelisted function "${fn}"`);
          }
        }

        if (!suite.allPassed) {
          for (const res of suite.results.filter((r) => !r.passed)) {
            fail(
              `${prefix} (${entry.label}) failed test "${res.id}": expected=${JSON.stringify(res.expected)}, actual=${JSON.stringify(res.actual)} (${res.errorCode ?? 'value mismatch'})`
            );
          }
        }
      }

      // Verify Layer 1 rules catch every documented common mistake
      if (Array.isArray(loc.commonMistakes)) {
        for (const mistake of loc.commonMistakes) {
          const suite = engine.evaluateAgainstTestCases(mistake.formula, loc.testCases);
          const diag = diagnoseLayer1({
            question: q,
            locale,
            formula: mistake.formula,
            cache,
            testSuiteResult: suite,
          });
          const hit = diag.findings.some((f) => f.ruleId === mistake.expectedRuleId);
          totalMistakesVerified += 1;
          if (!hit) {
            fail(
              `${prefix}: Layer 1 failed to flag "${mistake.expectedRuleId}" for sample mistake "${mistake.formula}" (got: ${diag.findings.map((f) => f.ruleId).join(', ') || 'none'})`
            );
          }
        }
      }

      // Verify Layer 3 fallback
      const fallback = buildLayer3Fallback({ question: q, locale, reason: 'rate_limited' });
      if (fallback.layer !== 3 || fallback.certainty !== 'reference_fallback' || !fallback.fallback?.formula) {
        fail(`${prefix}: Layer 3 fallback returned invalid structure`);
      }
    }

    // Verify zh-TW and en-US datasets & scenarios actually switch
    if (q.locales?.['zh-TW'] && q.locales?.['en-US']) {
      const zhData = JSON.stringify(q.locales['zh-TW'].dataset);
      const enData = JSON.stringify(q.locales['en-US'].dataset);
      if (zhData === enData) {
        fail(`${q.id}: zh-TW and en-US datasets must be localized independently (found identical datasets)`);
      }
      if (q.locales['zh-TW'].scenario === q.locales['en-US'].scenario) {
        fail(`${q.id}: zh-TW and en-US scenarios must differ`);
      }
    }
  }

  return { totalTestsRun, totalMistakesVerified };
}

function main() {
  console.log('=== FxDrill Bank & Compliance Validator ===');

  runComplianceScan();
  const engine = createDefaultFormulaEngine();
  const meta = validateEngineContract(engine);
  const { totalTestsRun, totalMistakesVerified } = validateQuestionBank(engine);

  if (warnings.length > 0) {
    console.log('\nWarnings:');
    for (const w of warnings) console.log(`  [WARN] ${w}`);
  }

  if (errors.length > 0) {
    console.error('\nValidation FAILED:');
    for (const e of errors) console.error(`  [FAIL] ${e}`);
    process.exit(1);
  }

  console.log(`Engine     : ${meta.name} v${meta.version} (${meta.license}, ${meta.supportedFunctions.length} whitelisted functions)`);
  console.log(`Questions  : ${QUESTION_BANK.length} bilingual seed questions (zh-TW + en-US)`);
  console.log(`Test Cases : ${totalTestsRun} formula evaluations passed`);
  console.log(`Layer 1    : ${totalMistakesVerified} common mistake traps verified`);
  console.log('Compliance : 0 forbidden terms / zero payment walls / MIT verified');
  console.log('\nRESULT: PASS');
}

main();
