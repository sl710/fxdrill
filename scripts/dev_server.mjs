#!/usr/bin/env node
/**
 * Zero-dependency local dev server for FxDrill SPA.
 * Supports clean URLs ('/', '/privacy', '/terms', '/support') and serves '/llms.txt' from public/.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const CLEAN_SPA_ROUTES = new Set(['/', '/privacy', '/terms', '/support']);

function safeJoin(base, reqPath) {
  const normalized = path.normalize(reqPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const full = path.join(base, normalized);
  return full.startsWith(base) ? full : null;
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const pathname = urlObj.pathname.replace(/\/+$/, '') || '/';

  // Serve public/ assets (e.g. /llms.txt, /favicon.svg, /og-image.png) from public/
  if (pathname !== '/') {
    const publicCandidate = safeJoin(path.join(ROOT_DIR, 'public'), pathname);
    if (publicCandidate && fs.existsSync(publicCandidate) && fs.statSync(publicCandidate).isFile()) {
      const ext = path.extname(publicCandidate).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(publicCandidate).pipe(res);
      return;
    }
  }

  // Clean SPA routes return index.html
  if (CLEAN_SPA_ROUTES.has(pathname)) {
    const indexPath = path.join(ROOT_DIR, 'index.html');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(indexPath).pipe(res);
    return;
  }

  // Static files under project root (src/, public/)
  const candidate = safeJoin(ROOT_DIR, pathname);
  if (candidate && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    const ext = path.extname(candidate).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(candidate).pipe(res);
    return;
  }

  // Unknown route -> serve SPA index with 404 status so client renders clean 404 page
  const indexPath = path.join(ROOT_DIR, 'index.html');
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(indexPath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`FxDrill dev server running at http://${HOST}:${PORT}`);
});
