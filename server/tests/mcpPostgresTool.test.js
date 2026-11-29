/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * The postgres tool executor once called `new Pool(...)` without importing it,
 * so every call died with a ReferenceError that the caller converted into an
 * ordinary error string. This exercises the real path against a closed loopback
 * port: the failure must be a connection refusal, never a missing symbol.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execPostgres } from '../mcpGateway.js';

const UNREACHABLE = 'postgresql://zearn-nope@127.0.0.1:1/zearn-nope';

test('postgres tools reach the connection stage instead of dying on an undefined symbol', async () => {
  await assert.rejects(
    () => execPostgres({ connectionString: UNREACHABLE, readOnly: true }, 'listTables', {}),
    (error) => {
      const message = String((error && error.message) || error);
      assert.ok(!/is not defined/.test(message),
        `a symbol in the executor is missing, which node --check cannot see: ${message}`);
      assert.ok(!/is not a constructor/.test(message),
        `a imported constructor is not what the executor expects: ${message}`);
      return true;
    },
    'an unreachable database must fail as a connection error',
  );
});

test('read-only mode refuses writes before touching the network', async () => {
  await assert.rejects(
    () => execPostgres({ connectionString: 'postgresql://x@8.8.8.8:1/x', readOnly: true }, 'query', { sql: 'DELETE FROM knowledge' }),
    /only SELECT\/WITH queries allowed/,
    'a write must be rejected by the guard, not attempted against the database',
  );
});
