/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAPABILITIES, EVENT_EFFECTS, TASK_KINDS, canTransition, computeActionHash, decide, decideSensorObservation,
  displayStatus, isDeviceOnline, isUuid, validateTaskRequest,
} from '../devices/devicePolicy.js';
import {
  generatePairingCode, normalizePairingCode, signDeviceAccessToken, sha256Hex,
  validateDeviceSecretConfig, verifyDeviceAccessToken, verifyRefreshSecret,
  newRefreshSecret, formatPairingCode,
} from '../devices/deviceCrypto.js';

const granted = (auto = 1) => ({ enabled: true, auto_max_level: auto });

test('level 3 never runs automatically, whatever the permission row says', () => {
  assert.equal(decide({ permission: granted(2), level: 3 }).decision, 'needs_approval');
  assert.equal(decide({ permission: granted(1), level: 3 }).decision, 'needs_approval');
});

test('a capability that was not granted is denied, even at low risk', () => {
  assert.equal(decide({ permission: null, level: 1 }).decision, 'deny');
  assert.equal(decide({ permission: { enabled: false, auto_max_level: 2 }, level: 1 }).decision, 'deny');
});

test('level 1 and 2 run only within the granted automatic level', () => {
  assert.equal(decide({ permission: granted(1), level: 1 }).decision, 'allow');
  assert.equal(decide({ permission: granted(1), level: 2 }).decision, 'needs_approval');
  assert.equal(decide({ permission: granted(2), level: 2 }).decision, 'allow');
});

test('only an implicit level-1 kind skips the permission lookup', () => {
  assert.equal(decide({ permission: null, level: 1, implicit: true }).decision, 'allow');
  assert.equal(decide({ permission: null, level: 3, implicit: true }).decision, 'deny');
  assert.equal(decide({ permission: granted(2), level: 9 }).decision, 'deny');
});

test('sensor permission requires fresh per-session consent, visible local processing, and forbids media upload', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');
  const base = {
    capability: 'camera.observe', permission: granted(1), sessionConsent: true,
    activeIndicator: true, localProcessing: true, mediaUpload: false,
    expiresAt: now + 30_000, now,
  };
  assert.ok(CAPABILITIES.includes('camera.observe'));
  assert.ok(CAPABILITIES.includes('microphone.observe'));
  assert.equal(decideSensorObservation(base).decision, 'allow');
  assert.equal(decideSensorObservation({ ...base, sessionConsent: false }).reason, 'session_consent_required');
  assert.equal(decideSensorObservation({ ...base, activeIndicator: false }).reason, 'visible_indicator_required');
  assert.equal(decideSensorObservation({ ...base, localProcessing: false }).reason, 'local_processing_required');
  assert.equal(decideSensorObservation({ ...base, mediaUpload: true }).reason, 'media_upload_forbidden');
  assert.equal(decideSensorObservation({ ...base, expiresAt: now }).reason, 'session_consent_expired');
  assert.equal(decideSensorObservation({ ...base, permission: null }).reason, 'capability_not_granted');
  assert.equal(decideSensorObservation({ ...base, capability: 'screen.observe' }).reason, 'not_a_sensor_capability');
});

test('the server owns task risk: a shell command is level 3 and a ping is level 1', () => {
  assert.equal(TASK_KINDS.command.level, 3);
  assert.equal(TASK_KINDS.command.retrySafe, false);
  assert.equal(TASK_KINDS.ping.level, 1);
  assert.equal(TASK_KINDS['project.inspect'].retrySafe, true);
});

test('task requests are validated by kind, shape and size', () => {
  assert.equal(validateTaskRequest('rm-everything', {}).error, 'unknown_task_kind');
  assert.equal(validateTaskRequest('project.inspect', {}).error, 'payload_path_invalid');
  assert.equal(validateTaskRequest('project.inspect', { path: '' }).error, 'payload_path_invalid');
  assert.equal(validateTaskRequest('project.inspect', []).error, 'payload_must_be_object');
  assert.equal(validateTaskRequest('ping', { blob: 'x'.repeat(20000) }).error, 'payload_too_large');
  assert.equal(validateTaskRequest('ping', null).ok, true);
  assert.equal(validateTaskRequest('command', { command: 'git status' }).ok, true);
});

test('status transitions follow the lifecycle and terminal states are final', () => {
  assert.ok(canTransition('pending', 'claimed'));
  assert.ok(canTransition('claimed', 'running'));
  assert.ok(canTransition('running', 'succeeded'));
  assert.ok(canTransition('awaiting_approval', 'pending'));
  assert.ok(!canTransition('awaiting_approval', 'claimed'), 'an unapproved task cannot be claimed');
  assert.ok(!canTransition('awaiting_approval', 'running'));
  for (const done of ['succeeded', 'failed', 'cancelled']) {
    for (const next of ['pending', 'claimed', 'running', 'succeeded', 'failed']) {
      assert.ok(!canTransition(done, next), `${done} -> ${next} must be refused`);
    }
  }
});

test('no device event can move a task out of awaiting_approval or into pending', () => {
  for (const effect of Object.values(EVENT_EFFECTS)) {
    assert.ok(!effect.from.includes('awaiting_approval'));
    assert.ok(!effect.from.includes('pending'));
    assert.notEqual(effect.to, 'pending');
  }
});

test('action hash is stable across key order and changes with any part of the action', () => {
  const a = computeActionHash({ deviceId: 'd1', kind: 'command', payload: { command: 'ls', cwd: 'C:/x' } });
  const b = computeActionHash({ deviceId: 'd1', kind: 'command', payload: { cwd: 'C:/x', command: 'ls' } });
  assert.equal(a, b);
  assert.notEqual(a, computeActionHash({ deviceId: 'd2', kind: 'command', payload: { command: 'ls', cwd: 'C:/x' } }));
  assert.notEqual(a, computeActionHash({ deviceId: 'd1', kind: 'command', payload: { command: 'ls -la', cwd: 'C:/x' } }));
  assert.notEqual(a, computeActionHash({ deviceId: 'd1', kind: 'ping', payload: { command: 'ls', cwd: 'C:/x' } }));
});

test('a pending task for an offline device is shown as waiting, never as done', () => {
  const now = Date.parse('2026-11-01T12:00:00Z');
  const online = { status: 'active', last_seen_at: '2026-11-01T11:59:30Z' };
  const stale = { status: 'active', last_seen_at: '2026-11-01T11:50:00Z' };
  assert.ok(isDeviceOnline(online, now));
  assert.ok(!isDeviceOnline(stale, now));
  assert.ok(!isDeviceOnline({ status: 'revoked', last_seen_at: '2026-11-01T11:59:59Z' }, now));
  assert.equal(displayStatus({ status: 'pending' }, stale, now), 'waiting_for_device');
  assert.equal(displayStatus({ status: 'pending' }, online, now), 'pending');
  assert.equal(displayStatus({ status: 'succeeded' }, stale, now), 'succeeded');
});

test('uuid check rejects anything Postgres would choke on', () => {
  assert.ok(isUuid('3f2b8d2e-9c1a-4f3b-8a6d-1c2b3d4e5f60'));
  for (const bad of ['', 'abc', "1' OR '1'='1", null, undefined, 42]) assert.ok(!isUuid(bad));
});

// ── credentials ──

test('pairing codes are 8 unambiguous characters and normalise forgivingly', () => {
  for (let i = 0; i < 200; i += 1) {
    const code = generatePairingCode();
    assert.match(code, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
  }
  assert.equal(normalizePairingCode(' abcd-efgh '), 'ABCDEFGH');
  assert.equal(normalizePairingCode(formatPairingCode('ABCDEFGH')), 'ABCDEFGH');
  assert.equal(normalizePairingCode('ABCD-EFG0'), null, 'zero is not in the alphabet');
  assert.equal(normalizePairingCode('ABCDEFG'), null);
  assert.equal(normalizePairingCode(null), null);
});

test('refresh secrets verify by hash and reject near-misses', () => {
  const secret = newRefreshSecret();
  const hash = sha256Hex(secret);
  assert.ok(verifyRefreshSecret(secret, hash));
  assert.ok(!verifyRefreshSecret(`${secret}x`, hash));
  assert.ok(!verifyRefreshSecret(secret, 'not-hex'));
  assert.ok(!verifyRefreshSecret(undefined, hash));
});

test('the device secret must be present, long, and different from every other secret', () => {
  const good = 'd'.repeat(40);
  assert.equal(validateDeviceSecretConfig({}).ok, false);
  assert.equal(validateDeviceSecretConfig({ ZEARN_DEVICE_TOKEN_SECRET: 'short' }).ok, false);
  assert.equal(validateDeviceSecretConfig({ ZEARN_DEVICE_TOKEN_SECRET: good, JWT_SECRET: good }).ok, false);
  assert.equal(validateDeviceSecretConfig({ ZEARN_DEVICE_TOKEN_SECRET: good, ADMIN_TOKEN: good }).ok, false);
  assert.equal(validateDeviceSecretConfig({ ZEARN_DEVICE_TOKEN_SECRET: good, ADMIN_KEY: good }).ok, false);
  assert.equal(validateDeviceSecretConfig({ ZEARN_DEVICE_TOKEN_SECRET: good, JWT_SECRET: 'other' }).ok, true);
});

test('device tokens round-trip and are not interchangeable with other tokens', async () => {
  const secret = 's'.repeat(40);
  const token = signDeviceAccessToken({ deviceId: 'dev-1', ownerKey: 'user:42' }, secret);
  assert.deepEqual(verifyDeviceAccessToken(token, secret), { deviceId: 'dev-1', ownerKey: 'user:42' });
  assert.equal(verifyDeviceAccessToken(token, 'x'.repeat(40)), null, 'wrong secret');
  assert.equal(verifyDeviceAccessToken('garbage', secret), null);
  const jwt = (await import('jsonwebtoken')).default;
  const userStyle = jwt.sign({ uid: '42' }, secret, { algorithm: 'HS256' });
  assert.equal(verifyDeviceAccessToken(userStyle, secret), null, 'a user-shaped token is not a device token');
  const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from('{"typ":"device","sub":"d","own":"user:1"}').toString('base64url')}.`;
  assert.equal(verifyDeviceAccessToken(none, secret), null, 'alg=none is refused');
  const expired = jwt.sign({ typ: 'device', sub: 'd', own: 'user:1' }, secret, { algorithm: 'HS256', expiresIn: -10 });
  assert.equal(verifyDeviceAccessToken(expired, secret), null);
});
