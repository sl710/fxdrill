import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { generateLlmsContent } from '../scripts/generate_llms.mjs';
import { buildDist } from '../scripts/build.mjs';
import {
  resolveDiagnoseApiUrl,
  PRODUCTION_DIAGNOSE_API_URL,
  LOCAL_DIAGNOSE_API_URL,
} from '../src/config/appConfig.js';
import { WHITELISTED_FUNCTIONS } from '../src/engine/index.js';
import { QUESTION_BANK } from '../src/data/questions/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

test('generateLlmsContent stays synced with all 18 functions, seed questions, and clean routes', () => {
  const llms = generateLlmsContent();
  assert.ok(llms.includes('# FxDrill'));
  assert.ok(llms.includes('https://fxdrill.lowkeylab.app'));
  assert.ok(llms.includes('FxDrill-SafeAST v1.3.0'));
  assert.ok(llms.includes('18 Core Whitelisted Excel Functions'));
  assert.ok(llms.includes('/privacy'));
  assert.ok(llms.includes('/terms'));
  assert.ok(llms.includes('/support'));
  assert.ok(!llms.includes('/refund'));
  assert.ok(!/SheetCraft|HyperFormula|LicenseKeyModal/i.test(llms));

  for (const fn of WHITELISTED_FUNCTIONS) {
    assert.ok(llms.includes(`\`${fn}\``), `llms.txt missing whitelisted function ${fn}`);
  }
  for (const q of QUESTION_BANK) {
    assert.ok(llms.includes(`\`${q.id}\``), `llms.txt missing question ${q.id}`);
  }
});

test('resolveDiagnoseApiUrl selects production, local, preview fallback, and explicit override cleanly', () => {
  assert.equal(
    resolveDiagnoseApiUrl({ hostname: 'fxdrill.lowkeylab.app' }),
    PRODUCTION_DIAGNOSE_API_URL
  );
  assert.equal(
    resolveDiagnoseApiUrl({ hostname: '127.0.0.1' }),
    LOCAL_DIAGNOSE_API_URL
  );
  assert.equal(
    resolveDiagnoseApiUrl({ hostname: 'localhost' }),
    LOCAL_DIAGNOSE_API_URL
  );
  // Preview domain without explicit build override -> empty (seamless Layer 3)
  assert.equal(resolveDiagnoseApiUrl({ hostname: 'abc123.fxdrill.pages.dev' }), '');

  // Explicit build URL overrides hostname heuristic
  assert.equal(
    resolveDiagnoseApiUrl({
      hostname: 'abc123.fxdrill.pages.dev',
      buildUrl: 'https://api.fxdrill.lowkeylab.app/api/diagnose',
    }),
    'https://api.fxdrill.lowkeylab.app/api/diagnose'
  );

  // Runtime override takes top priority
  assert.equal(
    resolveDiagnoseApiUrl({
      hostname: 'fxdrill.lowkeylab.app',
      buildUrl: 'https://api.fxdrill.lowkeylab.app/api/diagnose',
      overrideUrl: 'http://127.0.0.1:8787/api/diagnose',
    }),
    'http://127.0.0.1:8787/api/diagnose'
  );
});

test('buildDist outputs clean static files and injects FXDRILL_DIAGNOSE_API_URL only into dist/', () => {
  const customProdUrl = 'https://api.fxdrill.lowkeylab.app/api/diagnose';
  buildDist({ diagnoseApiUrl: customProdUrl });

  const distDir = path.join(ROOT_DIR, 'dist');
  for (const rel of [
    'index.html',
    'favicon.svg',
    'llms.txt',
    'robots.txt',
    'sitemap.xml',
    '_redirects',
    '_headers',
    'privacy/index.html',
    'terms/index.html',
    'support/index.html',
  ]) {
    assert.ok(fs.existsSync(path.join(distDir, rel)), `Missing dist/${rel}`);
  }

  const distIndexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  assert.ok(distIndexHtml.includes('<link rel="canonical" href="https://fxdrill.lowkeylab.app/" />'));
  assert.ok(distIndexHtml.includes('<link rel="icon" type="image/svg+xml" href="/favicon.svg" />'));
  assert.ok(distIndexHtml.includes('property="og:type" content="website"'));
  assert.ok(distIndexHtml.includes('property="og:url" content="https://fxdrill.lowkeylab.app/"'));
  assert.ok(distIndexHtml.includes('property="og:image" content="https://fxdrill.lowkeylab.app/og-image.png"'));
  assert.ok(distIndexHtml.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(distIndexHtml.includes('name="twitter:image" content="https://fxdrill.lowkeylab.app/og-image.png"'));

  // Verify subpages receive their own canonical URLs
  for (const slug of ['privacy', 'terms', 'support']) {
    const subHtml = fs.readFileSync(path.join(distDir, slug, 'index.html'), 'utf8');
    assert.ok(
      subHtml.includes(`<link rel="canonical" href="https://fxdrill.lowkeylab.app/${slug}" />`),
      `Missing canonical URL in dist/${slug}/index.html`
    );
  }

  // Verify robots.txt and sitemap.xml are sourced from public/ and copied to dist/
  assert.equal(
    fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf8'),
    fs.readFileSync(path.join(ROOT_DIR, 'public', 'robots.txt'), 'utf8')
  );
  assert.equal(
    fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8'),
    fs.readFileSync(path.join(ROOT_DIR, 'public', 'sitemap.xml'), 'utf8')
  );

  const distConfig = fs.readFileSync(path.join(distDir, 'src', 'config', 'appConfig.js'), 'utf8');
  assert.ok(distConfig.includes(`export const BUILD_DIAGNOSE_API_URL = "${customProdUrl}";`));

  // Ensure source src/config/appConfig.js remained clean/unmutated
  const srcConfig = fs.readFileSync(path.join(ROOT_DIR, 'src', 'config', 'appConfig.js'), 'utf8');
  assert.ok(srcConfig.includes("export const BUILD_DIAGNOSE_API_URL = '';"));
});
