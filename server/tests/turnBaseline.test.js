/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createBaseline, percentile } from '../turnBaseline.js';

test('percentile uses nearest-rank and handles empty input', () => {
  assert.equal(percentile([], 50), null);
  assert.equal(percentile([10, 20, 30, 40], 50), 20);
  assert.equal(percentile([10, 20, 30, 40], 95), 40);
});

test('summarizes latency, stages, providers and failures', () => {
  const b = createBaseline();
  for (let i = 1; i <= 10; i++) {
    b.record({ totalMs: i * 100, provider: i % 2 ? 'a' : 'b', failures: i === 10 ? [{ name: 'x', error: 'e' }] : [], steps: [{ name: 'retrieve', ms: i * 10 }, { name: 'compose', ms: 0, tokens: 1000 + i }] });
  }
  const s = b.summary();
  assert.equal(s.turns, 10);
  assert.equal(s.totalMs.p50, 500);
  assert.equal(s.totalMs.p95, 1000);
  assert.equal(s.stages.retrieve.p50, 50);
  assert.deepEqual(s.providers, { a: 5, b: 5 });
  assert.equal(s.failureRate, 0.1);
  assert.equal(s.promptTokens.p50, 1005);
});

test('keeps only the newest maxTurns and ignores junk', () => {
  const b = createBaseline({ maxTurns: 3 });
  for (let i = 1; i <= 5; i++) b.record({ totalMs: i, provider: 'a', steps: [] });
  b.record(null); b.record('x');
  assert.equal(b.summary().turns, 3);
  assert.equal(b.summary().totalMs.p50, 4);
  assert.equal(createBaseline().summary().failureRate, null);
});

test('regression guard: baseline is admin-only and fed by both trace exits', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(src, /app\.get\('\/api\/admin\/baseline', requireAdmin/);
  assert.equal((src.match(/turnBaseline\.record\(/g) || []).length, 2);
});
