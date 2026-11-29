/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';
import { adminHeaders, explainFailure, toRows, normalizePhone, thoughtLines, brainSummary } from '../../client/control/lib.js';

test('admin header is only set when a token exists, and is trimmed', () => {
  assert.deepEqual(adminHeaders(''), {});
  assert.deepEqual(adminHeaders('  abc  '), { 'x-admin-token': 'abc' });
});

test('failure messages are specific and do not blame the wrong thing', () => {
  assert.match(explainFailure(0), /waking up/);
  assert.match(explainFailure(403, { admin: true }), /admin token was not accepted/i);
  assert.match(explainFailure(503, { admin: true }), /ADMIN_TOKEN is not set/);
  assert.match(explainFailure(401), /Sign in/);
  assert.match(explainFailure(404), /not have that feature/);
});

test('toRows flattens objects and summarises arrays without throwing on odd input', () => {
  const rows = Object.fromEntries(toRows({ a: 1, b: { c: 'x', d: [1, 2, 3] }, e: null, f: [] }));
  assert.equal(rows.a, '1');
  assert.equal(rows['b.c'], 'x');
  assert.equal(rows['b.d'], '3 items');
  assert.equal(rows.e, '—');
  assert.equal(rows.f, '0 items');
  assert.deepEqual(toRows(null), [['value', '—']]);
  assert.ok(toRows({ big: 'x'.repeat(1000) })[0][1].length <= 201);
  assert.ok(toRows(Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`k${i}`, i]))).length <= 80);
});

test('phone numbers need a country code', () => {
  assert.equal(normalizePhone('+256 700 000 000'), '+256700000000');
  assert.equal(normalizePhone('0700000000'), null);
  assert.equal(normalizePhone(''), null);
  assert.equal(normalizePhone('+12'), null);
});

test('thoughts come out as one clipped line each', () => {
  assert.deepEqual(thoughtLines({ thoughts: [{ thought: 'a' }, 'b', {}, { text: 'c' }] }), ['a', 'b', 'c']);
  assert.deepEqual(thoughtLines(null), []);
});

test('brain summary says plainly that nothing runs by itself and what saves learning', () => {
  const lines = brainSummary({ status: { enabled: true, sandboxConfigured: true, activeRuns: 0, maxConcurrent: 1 }, self: { totalAttempts: 0, summary: 'No verified attempts recorded yet.' }, outcomes: { enabled: false } });
  assert.match(lines.join('\n'), /enabled; sandbox configured; running now 0\/1/);
  assert.match(lines.join('\n'), /ZEARN_NEURAL_LEARNING_ENABLED=true/);
  assert.match(lines.join('\n'), /does not run by itself/);
});

test('control page script parses, never uses innerHTML, and wires every admin route it shows', async () => {
  const html = await readFile(new URL('../../client/control.html', import.meta.url), 'utf8');
  const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(() => new Script(script.replace(/^import .*$/m, '')));
  assert.doesNotMatch(html, /innerHTML/);
  for (const route of ['/api/system/metrics', '/api/analytics/dashboard', '/api/security/summary', '/api/network/topology', '/api/alerts/whatsapp', '/api/brain/status', '/api/brain/self', '/api/brain/outcomes', '/health', '/api/providers', '/api/knowledge/stats', '/api/thoughts', '/api/devices']) {
    assert.ok(html.includes(route), `missing ${route}`);
  }
});

test('every route the Control Center calls exists in the server', async () => {
  const server = await readFile(new URL('../index.js', import.meta.url), 'utf8') + await readFile(new URL('../brainRoutes.js', import.meta.url), 'utf8');
  for (const route of ['/api/system/metrics', '/api/analytics/dashboard', '/api/security/summary', '/api/network/topology', '/api/alerts/whatsapp', '/api/brain/status', '/api/brain/self', '/api/brain/outcomes', '/health', '/api/providers', '/api/knowledge/stats', '/api/thoughts']) {
    assert.ok(server.includes(`'${route}'`), `server has no ${route}`);
  }
});

test('the More menu has one Control Center entry instead of four overlapping ones', async () => {
  const html = await readFile(new URL('../../client/index.html', import.meta.url), 'utf8');
  assert.match(html, /openEmbedded\('\/control\.html'/);
  for (const gone of ['/zearn-home.html', '/zearn-monitor.html', '/command-center.html', 'Setup WhatsApp security alerts']) assert.ok(!html.includes(gone), `${gone} should not be in the menu`);
});
