/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { secretConfigKeys, MCP_SERVER_TYPES } from '../mcpGateway.js';

test('every password-typed config field is treated as a secret', () => {
  const keys = secretConfigKeys();
  for (const t of Object.values(MCP_SERVER_TYPES)) {
    for (const f of t.configFields) if (f.type === 'password') assert.ok(keys.includes(f.key), f.key);
  }
});

test('the previously hand-listed secrets are still covered', () => {
  const keys = secretConfigKeys();
  for (const k of ['connectionString', 'apiKey', 'secretKey', 'accessKey', 'authHeader']) assert.ok(keys.includes(k), k);
});

test('a newly added secret field is picked up without editing a denylist', () => {
  const fake = { demo: { configFields: [{ key: 'token', type: 'password' }, { key: 'name', type: 'text' }] } };
  assert.deepEqual(secretConfigKeys(fake), ['token']);
});

test('non-secret fields are not hidden', () => {
  const keys = secretConfigKeys();
  for (const k of ['baseUrl', 'rootPath', 'bucket', 'readOnly', 'provider']) assert.ok(!keys.includes(k), k);
});
