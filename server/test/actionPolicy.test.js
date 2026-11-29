/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { ActionPolicyError, assertActionAllowed, createActionPolicyMiddleware, getGlobalActionPause, setGlobalActionPause } from '../actionPolicy.js';

test('the shared policy allows configured actions and pauses all supported action classes', async () => {
  const query = async () => ({ rows: [{ actions_paused: false }] });
  assert.deepEqual(await assertActionAllowed(query, 'mcp'), { allowed: true, action: 'mcp' });
  for (const action of ['mcp', 'sandbox', 'device']) {
    await assert.rejects(assertActionAllowed(async () => ({ rows: [{ actions_paused: true }] }), action), error => {
      assert.ok(error instanceof ActionPolicyError);
      assert.equal(error.status, 423);
      return error.code === 'actions_paused';
    });
  }
});

test('the policy fails closed when its row or database is unavailable', async () => {
  await assert.rejects(assertActionAllowed(async () => ({ rows: [] }), 'sandbox'), error => error.code === 'policy_unavailable' && error.status === 503);
  await assert.rejects(assertActionAllowed(async () => { throw new Error('database down'); }, 'device'), error => error.code === 'policy_unavailable' && error.status === 503);
});

test('admin pause writes are parameterized, bounded, and can be read back', async () => {
  let write;
  const policy = { policy_key: 'global', actions_paused: true, pause_reason: 'operator-request', updated_by: 'admin' };
  const query = async (sql, params) => {
    if (sql.includes('UPDATE')) { write = { sql, params }; return { rows: [policy] }; }
    return { rows: [policy] };
  };
  assert.equal(await setGlobalActionPause(query, { paused: true, updatedBy: 'admin', reason: 'operator-request' }), policy);
  assert.deepEqual(write.params, [true, 'operator-request', 'admin']);
  assert.match(write.sql, /WHERE policy_key='global'/);
  assert.equal(await getGlobalActionPause(query), policy);
  await assert.rejects(setGlobalActionPause(query, { paused: 'yes', updatedBy: 'admin' }), /boolean/);
});

test('middleware returns a fail-closed response without running the protected handler', async () => {
  let nextCalled = false;
  let response;
  const middleware = createActionPolicyMiddleware(async () => ({ rows: [{ actions_paused: true }] }), 'device');
  await middleware({}, {
    status(code) { response = { status: code }; return this; },
    json(body) { response.body = body; return this; },
  }, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(response.status, 423);
  assert.equal(response.body.code, 'actions_paused');
});
