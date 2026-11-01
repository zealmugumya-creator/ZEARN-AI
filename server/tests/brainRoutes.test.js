/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { registerBrainRoutes } from '../brain/routes.js';
import { MemorySandbox } from '../brain/sandbox.js';

async function serve(opts) {
  const app = express();
  app.use(express.json());
  registerBrainRoutes(app, { resolveIdentity: (_q, _s, next) => next(), ...opts });
  const server = await new Promise(r => { const s = app.listen(0, () => r(s)); });
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) };
}
const post = (base, body) => fetch(`${base}/api/brain/runs`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const llmCall = async () => JSON.stringify([{ tool: 'run_command', arguments: { command: 'npm test' } }]);

test('brain route: disabled by default (503) and never builds a sandbox', async () => {
  let built = 0;
  const s = await serve({ env: {}, createSandbox: () => { built++; return new MemorySandbox(); }, llmCall });
  try {
    assert.equal((await post(s.base, { task: 'x' })).status, 503);
    assert.equal(built, 0);
    assert.equal((await (await fetch(`${s.base}/api/brain/status`)).json()).enabled, false);
  } finally { await s.close(); }
});

test('brain route: validates input, streams SSE events, ends with completed', async () => {
  const s = await serve({ env: { ZEARN_BRAIN_ENABLED: 'true' }, createSandbox: () => new MemorySandbox(), llmCall });
  try {
    assert.equal((await post(s.base, { task: '' })).status, 400);
    assert.equal((await post(s.base, { task: 'x'.repeat(5000) })).status, 400);
    assert.equal((await post(s.base, { task: 'x', files: [{ path: '../evil', content: 'a' }] })).status, 400);
    const res = await post(s.base, { task: 'check it' });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/event-stream/);
    const events = (await res.text()).split('\n\n').filter(Boolean).map(l => JSON.parse(l.replace(/^data: /, '')));
    assert.equal(events.at(-1).event, 'completed');
  } finally { await s.close(); }
});

test('brain route: enforces the concurrency limit', async () => {
  let release;
  const gate = new Promise(r => { release = r; });
  const slow = async () => { await gate; return llmCall(); };
  const s = await serve({ env: { ZEARN_BRAIN_ENABLED: 'true' }, createSandbox: () => new MemorySandbox(), llmCall: slow, maxConcurrent: 1 });
  try {
    const first = post(s.base, { task: 'a' });
    await new Promise(r => setTimeout(r, 100));
    assert.equal((await post(s.base, { task: 'b' })).status, 429);
    release();
    assert.equal((await first).status, 200);
  } finally { release(); await s.close(); }
});
