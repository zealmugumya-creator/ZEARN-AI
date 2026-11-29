/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { deviceFeatureStatus, isDeviceCompanionPath, registerDeviceRoutes } from '../devices/deviceRoutes.js';
import { signDeviceAccessToken } from '../devices/deviceCrypto.js';
import { getConversationOwnerKey } from '../authUtils.js';

const SECRET = 'k'.repeat(40);
const ADMIN = 'admin-token-value';
const DEVICE_ID = '3f2b8d2e-9c1a-4f3b-8a6d-1c2b3d4e5f60';

function build({ query = async () => ({ rows: [] }), sessions = {}, actionsPaused = false } = {}) {
  const routes = new Map();
  const add = method => (path, ...handlers) => routes.set(`${method} ${path}`, handlers);
  const app = { get: add('GET'), post: add('POST'), put: add('PUT'), delete: add('DELETE') };
  const calls = [];
  registerDeviceRoutes(app, {
    query: async (sql, params) => {
      calls.push({ sql, params });
      if (String(sql).includes('zearn_action_policy')) return { rows: [{ actions_paused: actionsPaused }], rowCount: 1 };
      return query(sql, params);
    },
    validateSession: async token => sessions[token] || null,
    getOwnerKey: getConversationOwnerKey,
    adminToken: ADMIN,
    deviceTokenSecret: SECRET,
    logger: { error() {} },
  });
  return { routes, calls };
}

function res() {
  return {
    code: 200, body: null,
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

async function run(routes, key, req) {
  const handlers = routes.get(key);
  assert.ok(handlers, `route ${key} should be registered`);
  const out = res();
  let index = 0;
  const next = async () => { const h = handlers[index++]; if (h) await h(req, out, next); };
  await next();
  return out;
}

test('feature flag: off by default, and refuses a weak or reused secret', () => {
  assert.equal(deviceFeatureStatus({}).enabled, false);
  assert.equal(deviceFeatureStatus({ ZEARN_DEVICES_ENABLED: 'true' }).enabled, false);
  assert.equal(deviceFeatureStatus({ ZEARN_DEVICES_ENABLED: 'true', ZEARN_DEVICE_TOKEN_SECRET: 'short' }).enabled, false);
  assert.equal(deviceFeatureStatus({ ZEARN_DEVICES_ENABLED: 'true', ZEARN_DEVICE_TOKEN_SECRET: SECRET, JWT_SECRET: SECRET }).enabled, false);
  assert.equal(deviceFeatureStatus({ ZEARN_DEVICES_ENABLED: 'true', ZEARN_DEVICE_TOKEN_SECRET: SECRET }).enabled, true);
  assert.equal(deviceFeatureStatus({ ZEARN_DEVICES_ENABLED: 'yes', ZEARN_DEVICE_TOKEN_SECRET: SECRET }).enabled, false);
});

test('only the companion prefix bypasses user login, not the account prefix', () => {
  assert.ok(isDeviceCompanionPath('/api/device/pair'));
  assert.ok(isDeviceCompanionPath('/api/device/tasks/next'));
  assert.ok(!isDeviceCompanionPath('/api/devices'));
  assert.ok(!isDeviceCompanionPath('/api/devices/abc/tasks'));
  assert.ok(!isDeviceCompanionPath('/api/device-tasks/abc'));
  assert.ok(!isDeviceCompanionPath('/api/projects'));
  assert.ok(!isDeviceCompanionPath('/api/devicex/pair'));
});

test('registration refuses missing dependencies and a short secret', () => {
  const app = { get() {}, post() {}, put() {} };
  assert.throws(() => registerDeviceRoutes(app, {}), TypeError);
  assert.throws(() => registerDeviceRoutes(app, {
    query: async () => ({ rows: [] }), validateSession: async () => null, getOwnerKey: () => null, deviceTokenSecret: 'short',
  }), TypeError);
});

test('account routes reject anonymous callers, guests and the bare admin token', async () => {
  const { routes, calls } = build({ sessions: { 'alice-token': { uid: 'alice' } } });
  const accountRoutes = [...routes.keys()].filter(k => /\/api\/devices|\/api\/device-tasks/.test(k));
  assert.ok(accountRoutes.length >= 8);
  for (const key of accountRoutes) {
    if (key.endsWith('/approve')) continue;
    const anonymous = await run(routes, key, { headers: {}, params: {}, query: {}, body: {} });
    assert.equal(anonymous.code, 401, `${key} anonymous`);
    const guest = await run(routes, key, { headers: { 'x-session-id': `g_${'a'.repeat(48)}` }, params: {}, query: {}, body: {} });
    assert.equal(guest.code, 401, `${key} guest session`);
    const admin = await run(routes, key, { headers: { authorization: `Bearer ${ADMIN}` }, params: {}, query: {}, body: {}, isAdmin: true });
    assert.equal(admin.code, 401, `${key} admin token without an account`);
  }
  assert.equal(calls.length, 0, 'no database access happens before authentication');
});

test('global action pause blocks new device pairing while leaving device reads and revocation policy separate', async () => {
  const { routes } = build({ sessions: { 'alice-token': { uid: 'alice' } }, actionsPaused: true });
  const out = await run(routes, 'POST /api/devices/pairing-codes', {
    headers: { authorization: 'Bearer alice-token' }, params: {}, query: {}, body: {},
  });
  assert.equal(out.code, 423);
  assert.equal(out.body.code, 'actions_paused');
});

test('an unknown or expired account session is refused', async () => {
  const { routes } = build({ sessions: {} });
  const out = await run(routes, 'GET /api/devices', { headers: { authorization: 'Bearer nobody' }, params: {}, query: {} });
  assert.equal(out.code, 401);
});

test('a signed-in account is scoped to its own owner key', async () => {
  const { routes, calls } = build({ sessions: { 'alice-token': { uid: 'alice' } } });
  const out = await run(routes, 'GET /api/devices', { headers: { authorization: 'Bearer alice-token' }, params: {}, query: {} });
  assert.equal(out.code, 200);
  assert.deepEqual(calls[0].params, ['user:alice']);
});

test('device listings never expose the owner key or the refresh hash', async () => {
  const row = {
    id: DEVICE_ID, owner_key: 'user:alice', refresh_hash: 'secret-hash', name: 'HP', platform: 'windows',
    status: 'active', last_seen_at: new Date().toISOString(), capabilities: [],
  };
  const { routes } = build({ query: async () => ({ rows: [row] }), sessions: { t: { uid: 'alice' } } });
  const out = await run(routes, 'GET /api/devices', { headers: { authorization: 'Bearer t' }, params: {}, query: {} });
  assert.equal(JSON.stringify(out.body).includes('secret-hash'), false);
  assert.equal(JSON.stringify(out.body).includes('user:alice'), false);
  assert.equal(out.body.devices[0].online, true);
});

test('approve and reject need an account login, and approval needs the action hash', async () => {
  const { routes, calls } = build({ sessions: { t: { uid: 'alice' } } });
  for (const key of ['POST /api/device-tasks/:taskId/approve', 'POST /api/device-tasks/:taskId/reject']) {
    const out = await run(routes, key, { headers: {}, params: { taskId: DEVICE_ID }, body: {} });
    assert.equal(out.code, 401, key);
  }
  assert.equal(calls.length, 0);
  const none = await run(routes, 'POST /api/device-tasks/:taskId/approve', { headers: { authorization: 'Bearer t' }, params: { taskId: 'not-a-uuid' }, body: { action_hash: 'x' } });
  assert.equal(none.code, 404);
});

test('companion routes require a valid device token and reject user-style credentials', async () => {
  const { routes, calls } = build({ sessions: { 'alice-token': { uid: 'alice' } } });
  for (const key of ['POST /api/device/heartbeat', 'GET /api/device/tasks/next', 'POST /api/device/tasks/:taskId/events']) {
    for (const headers of [{}, { authorization: 'Bearer alice-token' }, { authorization: `Bearer ${ADMIN}` }, { authorization: 'Bearer junk' }]) {
      const out = await run(routes, key, { headers, params: { taskId: DEVICE_ID }, query: {}, body: {} });
      assert.equal(out.code, 401, `${key} with ${JSON.stringify(headers)}`);
    }
  }
  assert.equal(calls.length, 0);
});

test('a valid token for a revoked or missing device is refused, and revocation is distinguishable', async () => {
  const token = signDeviceAccessToken({ deviceId: DEVICE_ID, ownerKey: 'user:alice' }, SECRET);
  const revoked = build({ query: async () => ({ rows: [{ id: DEVICE_ID, owner_key: 'user:alice', status: 'revoked' }] }) });
  const a = await run(revoked.routes, 'POST /api/device/heartbeat', { headers: { authorization: `Bearer ${token}` }, params: {}, body: {} });
  assert.equal(a.code, 403);
  assert.equal(a.body.error, 'device_revoked');

  const missing = build({ query: async () => ({ rows: [] }) });
  const b = await run(missing.routes, 'POST /api/device/heartbeat', { headers: { authorization: `Bearer ${token}` }, params: {}, body: {} });
  assert.equal(b.code, 401);

  const wrongOwner = build({ query: async () => ({ rows: [{ id: DEVICE_ID, owner_key: 'user:mallory', status: 'active' }] }) });
  const c = await run(wrongOwner.routes, 'POST /api/device/heartbeat', { headers: { authorization: `Bearer ${token}` }, params: {}, body: {} });
  assert.equal(c.code, 401, 'a token whose owner no longer matches the device row is rejected');
});

test('pairing and token exchange fail closed without leaking which part was wrong', async () => {
  const { routes } = build({ query: async () => ({ rows: [] }) });
  const pair = await run(routes, 'POST /api/device/pair', { body: { code: 'ABCD-EFGH', name: 'PC', platform: 'windows' }, headers: {} });
  assert.equal(pair.code, 400);
  assert.equal(pair.body.error, 'invalid_or_expired_code');
  const badCode = await run(routes, 'POST /api/device/pair', { body: { code: 'nope', name: 'PC', platform: 'windows' }, headers: {} });
  assert.equal(badCode.body.error, 'invalid_or_expired_code');
  const token = await run(routes, 'POST /api/device/token', { body: { device_id: DEVICE_ID, refresh_secret: 'zdr_wrong' }, headers: {} });
  assert.equal(token.code, 401);
});
