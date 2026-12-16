import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeGateway } from '../gatewayStats.js';

const traces = [
  { requestId: 'a', recordedAt: '2026-12-16T01:00:00Z', taskType: 'coding', outcome: 'completed', finalProvider: 'Groq', attempts: [
    { provider: 'Gemini', outcome: 'started' },
    { provider: 'Gemini', outcome: 'failed', category: 'rate limited (HTTP 429)', latencyMs: 300 },
    { provider: 'Groq', outcome: 'succeeded', latencyMs: 900 }] },
  { requestId: 'b', recordedAt: '2026-12-16T01:05:00Z', taskType: 'general', outcome: 'completed', finalProvider: 'Groq', attempts: [
    { provider: 'Groq', outcome: 'succeeded', latencyMs: 500 }] },
  { requestId: 'c', recordedAt: '2026-12-16T01:09:00Z', taskType: 'general', outcome: 'error', attempts: [
    { provider: 'Groq', outcome: 'failed', category: 'timed out' }] },
];

test('gateway summary counts providers, success rate and median latency', () => {
  const g = summarizeGateway(traces, { gemini: 120 });
  assert.equal(g.requests, 3); assert.equal(g.answered, 2); assert.equal(g.failedRequests, 1);
  const groq = g.providers.find(p => p.provider === 'Groq');
  assert.deepEqual([groq.attempts, groq.succeeded, groq.failed, groq.successRate, groq.medianLatencyMs], [3, 2, 1, 67, 700]);
  assert.equal(g.providers.find(p => p.provider === 'Gemini').cooldownSeconds, 120);
  assert.deepEqual(g.cooldowns, { gemini: 120 });
});

test('every fallback is explained and the newest comes first', () => {
  const g = summarizeGateway(traces);
  assert.equal(g.fallbacks.length, 2);
  assert.equal(g.fallbacks[0].requestId, 'c');
  assert.equal(g.fallbacks[0].result, 'no provider answered');
  assert.deepEqual(g.fallbacks[1].failedBefore, [{ provider: 'Gemini', category: 'rate limited (HTTP 429)' }]);
  assert.equal(g.fallbacks[1].result, 'answered by Groq');
});

test('empty or malformed input gives an honest empty summary', () => {
  for (const input of [undefined, null, [], 'x']) {
    const g = summarizeGateway(input, {});
    assert.equal(g.requests, 0); assert.deepEqual(g.providers, []); assert.deepEqual(g.fallbacks, []);
  }
  assert.ok(/not recorded/.test(summarizeGateway([]).note));
});

import { readFile } from 'node:fs/promises';
test('admin page shows the gateway summary using text nodes only', async () => {
  const admin = await readFile(new URL('../../client/admin.html', import.meta.url), 'utf8');
  assert.ok(admin.includes('function renderGateway(g)') && admin.includes('renderGateway(data.gateway)') && admin.includes('id="ai-gateway"'));
  const fn = admin.slice(admin.indexOf('function renderGateway'), admin.indexOf('async function loadAIDiagnostics'));
  assert.ok(!/innerHTML/.test(fn));
});
