/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const clientRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = resolve(clientRoot, 'dist');
const pages = readdirSync(clientRoot)
  .filter(name => name.endsWith('.html'))
  .map(name => name.slice(0, -'.html'.length));
const requiredStaticFiles = [
  'manifest.json',
  'sw.js',
  '_headers',
  '_redirects',
  'icons/icon-72.png',
  'icons/icon-96.png',
  'icons/icon-128.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/badge-72.png',
];
const toOutputPath = value => resolve(outputRoot, value.split('/').join(sep));
const missingPages = pages.filter(page => !existsSync(toOutputPath(`${page}.html`)));
const missingStaticFiles = requiredStaticFiles.filter(file => !existsSync(toOutputPath(file)));

if (missingPages.length || missingStaticFiles.length) {
  if (missingPages.length) console.error(`Missing HTML entries: ${missingPages.join(', ')}`);
  if (missingStaticFiles.length) console.error(`Missing static assets: ${missingStaticFiles.join(', ')}`);
  process.exitCode = 1;
} else {
  const indexHtml = readFileSync(toOutputPath('index.html'), 'utf8');
  const hasServiceWorker = indexHtml.includes("register('/sw.js')");
  const hasManifest = /rel=["']manifest["']/.test(indexHtml);
  if (!hasServiceWorker || !hasManifest) {
    console.error('The main page no longer references the copied service worker and web app manifest.');
    process.exitCode = 1;
  } else {
    console.log(`Verified ${pages.length} HTML pages and ${requiredStaticFiles.length} PWA/static files.`);
  }
}
