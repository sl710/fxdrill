#!/usr/bin/env node
/**
 * Zero-dependency static site builder for Cloudflare Pages (`dist/`).
 * Generates clean-URL entry pages for /privacy, /terms, /support and copies public/llms.txt.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

function build() {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // Copy index.html, src/, and public/ contents to dist/
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  fs.writeFileSync(path.join(DIST_DIR, 'index.html'), indexHtml, 'utf8');
  copyRecursive(path.join(ROOT_DIR, 'src'), path.join(DIST_DIR, 'src'));
  copyRecursive(path.join(ROOT_DIR, 'public'), DIST_DIR);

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
      .replace(/href="https:\/\/fxdrill\.lowkeylab\.app\/"/, `href="${route.canonical}"`);
    fs.writeFileSync(path.join(dir, 'index.html'), pageHtml, 'utf8');
  }

  // Cloudflare Pages _redirects (clean fallback, no /refund route)
  fs.writeFileSync(
    path.join(DIST_DIR, '_redirects'),
    '/privacy /privacy/index.html 200\n/terms /terms/index.html 200\n/support /support/index.html 200\n',
    'utf8'
  );

  console.log('FxDrill static build complete -> dist/');
}

build();
