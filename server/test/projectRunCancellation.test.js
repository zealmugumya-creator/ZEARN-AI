/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { monitorProjectRunCancellation } from '../projectRunCancellation.js';

test('run cancellation monitor aborts only after the matching persisted owner-scoped run is cancelled', async () => {
  let status = 'running';
  const calls = [];
  const controller = new AbortController();
  const stop = monitorProjectRunCancellation({
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [{ status }] };
    },
    ownerKey: 'user:one', projectId: 'project-1', runId: 'run-1', controller, intervalMs: 250,
  });
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.equal(controller.signal.aborted, false);
  status = 'cancelled';
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Cancellation was not observed')), 1000);
    controller.signal.addEventListener('abort', () => { clearTimeout(timeout); resolve(); }, { once: true });
  });
  assert.equal(controller.signal.reason.name, 'AbortError');
  assert.deepEqual(calls[0].params, ['run-1', 'user:one', 'project-1']);
  assert.match(calls[0].sql, /id=\$1 AND owner_key=\$2 AND project_id=\$3/);
  stop();
});

test('run cancellation monitor aborts if its durable record disappears', async () => {
  const controller = new AbortController();
  const stop = monitorProjectRunCancellation({
    query: async () => ({ rows: [] }),
    ownerKey: 'user:one', projectId: 'project-1', runId: 'run-1', controller,
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(controller.signal.aborted, true);
  assert.match(controller.signal.reason.message, /record no longer exists/);
  stop();
});

test('run monitor interrupts the active provider request when a persisted pause is observed', async () => {
  const controller = new AbortController();
  const stop = monitorProjectRunCancellation({
    query: async sql => sql.startsWith('UPDATE') ? { rows: [] } : { rows: [{ status: 'paused' }] },
    ownerKey: 'user:one', projectId: 'project-1', runId: 'run-pause', controller,
  });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Pause was not observed')), 1000);
    controller.signal.addEventListener('abort', () => { clearTimeout(timeout); resolve(); }, { once: true });
  });
  assert.equal(controller.signal.reason.name, 'AbortError');
  assert.match(controller.signal.reason.message, /paused/);
  stop();
});
