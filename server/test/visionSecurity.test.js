/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequireVisionSession, validateVisionPayload } from '../visionSecurity.js';

function responseRecorder() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function imageRequest(overrides = {}) {
  return {
    body: { image: `/9j/${'A'.repeat(120)}`, mime: 'image/jpeg', mode: 'analysis', ...overrides },
  };
}

test('vision payload accepts valid bounded JPEG and sets normalized MIME', () => {
  const req = imageRequest();
  const res = responseRecorder();
  let called = false;
  validateVisionPayload(req, res, () => { called = true; });
  assert.equal(called, true);
  assert.equal(req.visionMime, 'image/jpeg');
});

test('vision payload rejects unsupported image type, malformed data and excessive questions', () => {
  for (const [overrides, status] of [
    [{ mime: 'image/svg+xml' }, 415],
    [{ image: `data:image/jpeg;base64,${'/9j/AAAA'.repeat(20)}` }, 413],
    [{ image: `/9j/${'A'.repeat(5_600_000)}` }, 413],
    [{ question: 'q'.repeat(1001) }, 400],
    [{ mode: 'unknown' }, 400],
  ]) {
    const req = imageRequest(overrides);
    const res = responseRecorder();
    let called = false;
    validateVisionPayload(req, res, () => { called = true; });
    assert.equal(called, false);
    assert.equal(res.statusCode, status);
    assert.ok(res.body?.error);
  }
});

test('vision session middleware rejects absent and expired account sessions', async () => {
  const guard = createRequireVisionSession(async () => null, 'admin-secret');
  for (const req of [{ headers: {} }, { headers: { authorization: 'Bearer expired' } }]) {
    const res = responseRecorder();
    let called = false;
    await guard(req, res, () => { called = true; });
    assert.equal(called, false);
    assert.equal(res.statusCode, 401);
  }
});

test('vision session middleware attaches verified account identity', async () => {
  const guard = createRequireVisionSession(async token => token === 'valid' ? { uid: 'user-1' } : null);
  const req = { headers: { authorization: 'Bearer valid' } };
  const res = responseRecorder();
  let called = false;
  await guard(req, res, () => { called = true; });
  assert.equal(called, true);
  assert.equal(req.userId, 'user-1');
});
