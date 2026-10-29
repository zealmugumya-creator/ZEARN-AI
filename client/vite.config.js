/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { cpSync, copyFileSync, readdirSync } from 'node:fs';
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
      for (const filename of ['manifest.json', 'sw.js', '_headers', '_redirects']) {
        copyFileSync(resolve(clientRoot, filename), resolve(outDir, filename));
      }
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
