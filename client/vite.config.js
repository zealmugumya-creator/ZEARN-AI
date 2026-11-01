/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { cpSync, copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const clientRoot = dirname(fileURLToPath(import.meta.url));
const pageEntries = Object.fromEntries(
  readdirSync(clientRoot)
    .filter(file => file.endsWith('.html'))
    .map(file => [basename(file, '.html'), resolve(clientRoot, file)]),
);

function copyStaticSiteAssets() {
  return {
    name: 'zearn-copy-static-site-assets',
    writeBundle(output) {
      const outDir = output.dir || resolve(clientRoot, 'dist');
      for (const filename of ['manifest.json', '_headers', '_redirects']) {
        copyFileSync(resolve(clientRoot, filename), resolve(outDir, filename));
      }
      // Stamp the service worker here, in the job that actually publishes the
      // client. The old fix.cjs stamp ran in the server job's checkout, so the
      // client build kept shipping the same cache version and stale shells
      // survived deploys.
      const version = `zearn-v5-${Date.now().toString(36)}`;
      const sw = readFileSync(resolve(clientRoot, 'sw.js'), 'utf8')
        .replace(/zearn-v\d+(?:-[A-Za-z0-9]+)?/g, version)
        .replace(/__BUILD__/g, version.slice('zearn-v5-'.length));
      writeFileSync(resolve(outDir, 'sw.js'), sw);
      cpSync(resolve(clientRoot, 'icons'), resolve(outDir, 'icons'), { recursive: true });
    },
  };
}

export default defineConfig({
  root: clientRoot,
  plugins: [copyStaticSiteAssets()],
  build: {
    rollupOptions: {
      input: pageEntries,
    },
  },
});
