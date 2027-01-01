#!/usr/bin/env node
/**
 * Zero-dependency static site builder for Cloudflare Pages (`dist/`).
 * - Copies SPA assets (`index.html`, `src/`, `public/`)
 * - Generates fresh `dist/llms.txt` from SSOT
 * - Generates clean-URL entry pages for `/privacy`, `/terms`, `/support`
 * - Generates Cloudflare Pages `_redirects`, `_headers`, `robots.txt`, and `sitemap.xml`
 * - Optionally injects `FXDRILL_DIAGNOSE_API_URL` into `dist/src/config/appConfig.js`
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { generateLlmsContent } from './generate_llms.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry.endsWith('.d.ts')) continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

/**
 * Validate optional build-time API URL to prevent accidental secret or malformed injection.
 * @param {string} rawUrl
 */
function sanitizeBuildApiUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://127.0.0.1') ||
    trimmed.startsWith('http://localhost') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  throw new Error(`Invalid FXDRILL_DIAGNOSE_API_URL: "${trimmed}". Must start with https://, http://127.0.0.1, http://localhost, or /.`);
}

export function buildDist({ diagnoseApiUrl = process.env.FXDRILL_DIAGNOSE_API_URL || '' } = {}) {
  const cleanApiUrl = sanitizeBuildApiUrl(diagnoseApiUrl);

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // Copy index.html, src/, and public/ contents (including favicon.svg & optional og-image.png) to dist/
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  fs.writeFileSync(path.join(DIST_DIR, 'index.html'), indexHtml, 'utf8');
  copyRecursive(path.join(ROOT_DIR, 'src'), path.join(DIST_DIR, 'src'));
  copyRecursive(path.join(ROOT_DIR, 'public'), DIST_DIR);

  const distFaviconPath = path.join(DIST_DIR, 'favicon.svg');
  if (!fs.existsSync(distFaviconPath)) {
    throw new Error('Missing required asset: public/favicon.svg was not copied to dist/favicon.svg');
  }

  // Always write freshly generated llms.txt into dist/llms.txt
  fs.writeFileSync(path.join(DIST_DIR, 'llms.txt'), generateLlmsContent(), 'utf8');

  // Inject optional build-time DIAGNOSE_API_URL ONLY into dist/src/config/appConfig.js
  if (cleanApiUrl) {
    const distConfigPath = path.join(DIST_DIR, 'src', 'config', 'appConfig.js');
    const configSrc = fs.readFileSync(distConfigPath, 'utf8');
    const updated = configSrc.replace(
      "export const BUILD_DIAGNOSE_API_URL = '';",
      `export const BUILD_DIAGNOSE_API_URL = ${JSON.stringify(cleanApiUrl)};`
    );
    fs.writeFileSync(distConfigPath, updated, 'utf8');
  }

  // Generate clean-URL static route HTML files for Cloudflare Pages SEO & direct loads
  const legalRoutes = [
    { slug: 'privacy', title: '隱私權政策 — FxDrill', canonical: 'https://fxdrill.lowkeylab.app/privacy' },
    { slug: 'terms', title: '使用條款 — FxDrill', canonical: 'https://fxdrill.lowkeylab.app/terms' },
    { slug: 'support', title: '支援與常見問題 — FxDrill', canonical: 'https://fxdrill.lowkeylab.app/support' },
  ];

  for (const route of legalRoutes) {
    const dir = path.join(DIST_DIR, route.slug);
    fs.mkdirSync(dir, { recursive: true });
    const pageHtml = indexHtml
      .replace(/<title>.*?<\/title>/, `<title>${route.title}</title>`)
      .replace(/href="https:\/\/fxdrill\.lowkeylab\.app\/"/, `href="${route.canonical}"`)
      .replace(
        /<meta property="og:url" content="https:\/\/fxdrill\.lowkeylab\.app\/" \/>/,
        `<meta property="og:url" content="${route.canonical}" />`
      )
      .replace(
        /<meta property="og:title" content=".*?" \/>/,
        `<meta property="og:title" content="${route.title}" />`
      )
      .replace(
        /<meta name="twitter:title" content=".*?" \/>/,
        `<meta name="twitter:title" content="${route.title}" />`
      );
    fs.writeFileSync(path.join(dir, 'index.html'), pageHtml, 'utf8');
  }

  // Cloudflare Pages _redirects (clean fallback for allowed routes only)
  fs.writeFileSync(
    path.join(DIST_DIR, '_redirects'),
    '/privacy /privacy/index.html 200\n/terms /terms/index.html 200\n/support /support/index.html 200\n',
    'utf8'
  );

  // Cloudflare Pages _headers (hardened security headers)
  fs.writeFileSync(
    path.join(DIST_DIR, '_headers'),
    [
      '/*',
      '  X-Content-Type-Options: nosniff',
      '  X-Frame-Options: DENY',
      '  Referrer-Policy: strict-origin-when-cross-origin',
      '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
      '',
      '/llms.txt',
      '  Content-Type: text/plain; charset=utf-8',
      '  Cache-Control: public, max-age=3600',
      '',
    ].join('\n'),
    'utf8'
  );

  // robots.txt & sitemap.xml for clean public indexing
  fs.writeFileSync(
    path.join(DIST_DIR, 'robots.txt'),
    'User-agent: *\nAllow: /\nSitemap: https://fxdrill.lowkeylab.app/sitemap.xml\n',
    'utf8'
  );

  fs.writeFileSync(
    path.join(DIST_DIR, 'sitemap.xml'),
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <url><loc>https://fxdrill.lowkeylab.app/</loc></url>',
      '  <url><loc>https://fxdrill.lowkeylab.app/privacy</loc></url>',
      '  <url><loc>https://fxdrill.lowkeylab.app/terms</loc></url>',
      '  <url><loc>https://fxdrill.lowkeylab.app/support</loc></url>',
      '</urlset>',
      '',
    ].join('\n'),
    'utf8'
  );

  console.log(
    `FxDrill static build complete -> dist/${cleanApiUrl ? ` (DIAGNOSE_API_URL=${cleanApiUrl})` : ''}`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  buildDist();
}
