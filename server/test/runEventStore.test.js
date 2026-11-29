/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { appendRunEvent, listRunEvents, redactRunMetadata } from '../runEventStore.js';

test('event metadata keeps only bounded operational tokens and drops prompt-like values', () => {
  assert.deepEqual(redactRunMetadata({
    surface: 'chat', tool: 'calendar.list', provider: 'openrouter/model-1', reasonCode: 'timeout',
    prompt: 'private prompt', input: 'secret', output: 'model answer',
    surfaceId: 'bad value with spaces',
  }), {
    surface: 'chat', tool: 'calendar.list', provider: 'openrouter/model-1', reasonCode: 'timeout',
  });
});

test('append writes a redacted owner-scoped event and returns the ordered row', async () => {
  let call;
  const row = { event_sequence: '12', task_id: 'task-1', event_type: 'run.started' };
  const result = await appendRunEvent({
    query: async (...args) => { call = args; return { rows: [row] }; },
    taskId: 'task-1', ownerKey: 'user:one', scopeType: 'conversation', scopeId: 'conv-1',
    type: 'run.started', actor: 'executive', status: 'running',
    metadata: { surface: 'chat', prompt: 'must not persist' },
  });
  assert.equal(result, row);
  assert.match(call[0], /INSERT INTO run_events/);
  assert.deepEqual(call[1], ['task-1', 'user:one', 'conversation', 'conv-1', 'run.started', 'executive', 'running', '{"surface":"chat"}']);
});

test('event reads are owner filtered, task filtered, ordered, and bounded', async () => {
  let call;
  const rows = [{ event_sequence: '1' }];
  assert.deepEqual(await listRunEvents({
    query: async (...args) => { call = args; return { rows }; },
    ownerKey: 'user:one', taskId: 'task-1', limit: 999,
  }), rows);
  assert.match(call[0], /WHERE owner_key=\$1 AND task_id=\$2 ORDER BY event_sequence ASC LIMIT \$3/);
  assert.deepEqual(call[1], ['user:one', 'task-1', 250]);
});

test('administrative event pages can read the newest rows first', async () => {
  let sql;
  await listRunEvents({ query: async statement => { sql = statement; return { rows: [] }; }, ownerKey: 'system:admin', newestFirst: true });
  assert.match(sql, /ORDER BY event_sequence DESC/);
});

test('events reject invalid event fields before touching the database', async () => {
  let calls = 0;
  const query = async () => { calls++; return { rows: [] }; };
  await assert.rejects(appendRunEvent({ query, taskId: 'x', ownerKey: 'user:a', scopeId: 'x', type: 'run.started', actor: 'intruder', status: 'running' }), /actor/);
  await assert.rejects(appendRunEvent({ query, taskId: 'x', ownerKey: 'user:a', scopeId: 'x', type: 'unknown', actor: 'system', status: 'running' }), /event type/);
  assert.equal(calls, 0);
});
