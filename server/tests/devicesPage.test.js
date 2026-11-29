/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const page = readFileSync(path.join(here, '../../client/devices.html'), 'utf8');
const routes = readFileSync(path.join(here, '../devices/deviceRoutes.js'), 'utf8');

test('devices page never injects HTML and keeps the token out of the page', () => {
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/.test(page));
  assert.ok(!/refresh_secret/.test(page));
  assert.match(page, /confirm\('Revoke this device/);
});

test('devices page only calls endpoints the server registers', () => {
  const called = [...page.matchAll(/api\('(GET|POST|PUT)',\s*[`'](\/api\/[^`'?]+)/g)].map(m => [m[1], m[2]]);
  assert.ok(called.length >= 6);
  for (const [method, p] of called) {
    // the page fills ids in with ${...}; the server declares them as :param, and capability is the last segment
    const pattern = p.replace(/\$\{query\}$/, '').replace(/\/permissions\/[\w.]+$/, '/permissions/:capability').replace(/\$\{[^}]+\}/g, ':param').replace(/:param/g, ':\\w+');
    const re = new RegExp(`app\\.${method.toLowerCase()}\\('${pattern.replace(/\//g, '\\/')}'`);
    assert.match(routes, re, `${method} ${p} must be a registered route`);
  }
});

test('devices page is reachable from ZEARN and Ultron', () => {
  assert.match(readFileSync(path.join(here, '../../client/index.html'), 'utf8'), /openEmbedded\('\/devices\.html'/);
  assert.match(readFileSync(path.join(here, '../../client/ultron.html'), 'utf8'), /href="devices\.html"/);
});
