/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryAgent } from '../Agents/memoryAgent.js';
import { explicitlyRequestsMemory } from '../memoryConsent.js';

test('episodic retrieval is scoped to the current user session', async () => {
  const calls = [];
  const pool = { query: async (sql, params) => { calls.push({ sql, params }); return { rows: [] }; } };
  await MemoryAgent.retrieve('remember my project', pool, 'user-session-1');
  assert.match(calls[1].sql, /WHERE session_id = \$1/);
  assert.equal(calls[1].params[0], 'user-session-1');
});

test('explicit remember requests are stored for their owner', async () => {
  let call;
  const pool = { query: async (sql, params) => { call = { sql, params }; return { rows: [] }; } };
  const stored = await MemoryAgent.store('Please remember this: code BLUE-4721', 'Noted.', pool, 'user-session-2');
  assert.equal(stored, true);
  assert.match(call.sql, /INSERT INTO episodic_memory/);
  assert.equal(call.params[0], 'user-session-2');
});

test('long or code-heavy exchanges are not persisted without an explicit memory request', async () => {
  let writes = 0;
  const pool = { query: async () => { writes++; return { rows: [] }; } };
  const stored = await MemoryAgent.store(
    `Please implement this feature: ${'details '.repeat(30)}`,
    `Here is a code sample: ${'```js\nconst x = 1;\n```'.repeat(30)}`,
    pool,
    'user-session-3'
  );
  assert.equal(stored, false);
  assert.equal(writes, 0);
});

test('durable memory requires direct retention language', () => {
  assert.equal(explicitlyRequestsMemory('Remember this: my preferred language is English.'), true);
  assert.equal(explicitlyRequestsMemory('For this test, remember code BLUE-4721'), true);
  assert.equal(explicitlyRequestsMemory('My name is Zeal and I am building a project.'), false);
  assert.equal(explicitlyRequestsMemory(null), false);
});

test('does not store without an owner session', async () => {
  let writes = 0;
  const stored = await MemoryAgent.store('Remember this', 'Okay.', { query: async () => { writes++; } }, '');
  assert.equal(stored, false);
  assert.equal(writes, 0);
});

test('does not fall back to a shared system session when an orchestrator omits its owner', async () => {
  let writes = 0;
  const stored = await MemoryAgent.store(
    'Please remember this: a private preference',
    'Understood.',
    { query: async () => { writes++; return { rows: [] }; } }
  );
  assert.equal(stored, false);
  assert.equal(writes, 0);
});
