/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * The migration runner is the gate between "a SQL file exists" and "the
 * database actually has that shape". These tests run without a database: one
 * fake pool records every statement, so the tests can prove the read-only path
 * really is read-only and that a failing file stops the run instead of being
 * swallowed.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildPlan,
  checksum,
  discoverMigrations,
  inspectMigration,
  runMigrations,
  transactionalBody,
  LEDGER_TABLE,
} from '../migrations.js';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(testDir, '../../services/database/migrations');

function fakePool({ ledgerRows = [], failOn } = {}) {
  const calls = [];
  const client = {
    query: async (sql, params) => {
      calls.push({ sql: String(sql).trim(), params, where: 'client' });
      if (failOn && String(sql).includes(failOn)) throw new Error(`boom on ${failOn}`);
      return { rows: [], rowCount: 0 };
    },
    release() { client.released = true; },
    released: false,
  };
  const pool = {
    calls,
    client,
    query: async (sql, params) => {
      calls.push({ sql: String(sql).trim(), params, where: 'pool' });
      if (failOn && String(sql).includes(failOn)) throw new Error(`boom on ${failOn}`);
      if (/^SELECT name, checksum, mode, applied_at/m.test(String(sql).trim())) {
        return { rows: ledgerRows };
      }
      return { rows: [], rowCount: 1 };
    },
    connect: async () => client,
  };
  return pool;
}

test('every real migration file is discovered in filename order and none is ignored', async () => {
  const { files, ignored } = await discoverMigrations(MIGRATIONS_DIR);
  assert.deepEqual(ignored, [], 'a .sql file that does not match the naming contract is not executed');
  assert.equal(files.length, 14, 'the ten original migrations, device foundation, file intelligence, run-event and run-draft migrations are all visible');
  const names = files.map((file) => file.name);
  assert.deepEqual(names, [...names].sort(), 'plan order is the timestamp prefix, not readdir order');
  assert.ok(!names.some((name) => /^schema(_v\d)?\.sql$/.test(name)),
    'a full schema dump must never sit in the migrations folder');
  for (const file of files) {
    assert.match(file.checksum, /^[0-9a-f]{64}$/, `${file.name} has a sha256`);
    assert.deepEqual(file.nonIdempotent, [], `${file.name} can be re-run safely`);
  }
});

test('the lease migration is the one real file that mutates existing rows, and says which', async () => {
  const { files } = await discoverMigrations(MIGRATIONS_DIR);
  const plan = buildPlan({ files, ledgerRows: [] });
  assert.equal(plan.pending.length, 13, 'all additive files are available without destructive approval');
  assert.equal(plan.blocked.length, 1, 'one file rewrites rows and is held for review');
  const [blocked] = plan.blocked;
  assert.equal(blocked.name, '20261013_003_project_run_leases.sql');
  assert.deepEqual(blocked.reasons.map((reason) => reason.label), ['update']);
  assert.match(blocked.reasons[0].statement, /lease_expires_at/, 'the reported statement names the column it writes');
  const allowed = buildPlan({ files, ledgerRows: [], allowDestructive: true });
  assert.equal(allowed.pending.length, 14, 'the operator can approve the row update explicitly');
  assert.deepEqual(allowed.blocked, []);
});

test('destructive, mutating and additive SQL are told apart', () => {
  assert.deepEqual(inspectMigration('a.sql', 'ALTER TABLE t ADD COLUMN IF NOT EXISTS c TEXT;').additive, true);
  const dropped = inspectMigration('a.sql', 'DROP TABLE conversation_messages;');
  assert.equal(dropped.additive, false);
  assert.deepEqual(dropped.destructive.map((entry) => entry.label), ['drop table']);
  const wiped = inspectMigration('a.sql', 'TRUNCATE knowledge; DELETE FROM knowledge WHERE 1=1;');
  assert.deepEqual(wiped.destructive.map((entry) => entry.label).sort(), ['delete', 'truncate']);
  const updated = inspectMigration('a.sql', 'UPDATE knowledge SET body = 1;');
  assert.deepEqual(updated.destructive, [], 'an UPDATE is mutating, not destructive');
  assert.deepEqual(updated.mutating.map((entry) => entry.label), ['update']);
});

test('prose in comments does not make a migration look destructive', () => {
  const sql = `-- This never deletes or truncates anything; it drops no tables and issues no UPDATE.\n`
    + `/* delete from the old list if you like */\nALTER TABLE t ADD COLUMN IF NOT EXISTS c TEXT;`;
  const inspected = inspectMigration('a.sql', sql);
  assert.deepEqual(inspected.destructive, []);
  assert.deepEqual(inspected.mutating, []);
  assert.equal(inspected.additive, true);
});

test('a statement without IF NOT EXISTS is flagged as unsafe to re-run', () => {
  const inspected = inspectMigration('a.sql', 'CREATE TABLE t (id INT); CREATE INDEX i ON t(id); ALTER TABLE t ADD COLUMN c TEXT;');
  assert.equal(inspected.nonIdempotent.length, 3, `expected three flags, got ${inspected.nonIdempotent.join(' | ')}`);
});

test('plan mode reads the ledger and writes nothing', async () => {
  const pool = fakePool();
  const result = await runMigrations({ pool, dir: MIGRATIONS_DIR, mode: 'plan' });
  assert.equal(result.pending.length, 13);
  const writes = pool.calls.filter((call) => !/^SELECT/i.test(call.sql));
  assert.deepEqual(writes, [], `plan issued ${writes.length} non-SELECT statement(s)`);
});

test('a missing ledger table means everything is pending, but any other read error surfaces', async () => {
  const missing = fakePool();
  missing.query = async (sql, params) => {
    missing.calls.push({ sql: String(sql).trim(), params });
    const error = new Error('relation does not exist');
    error.code = '42P07';
    throw error;
  };
  const result = await runMigrations({ pool: missing, dir: MIGRATIONS_DIR, mode: 'plan' });
  assert.equal(result.pending.length, 13, 'undefined_table is the honest "nothing recorded yet" signal');

  const broken = fakePool();
  broken.query = async () => {
    const error = new Error('connection terminated');
    error.code = '57014';
    throw error;
  };
  await assert.rejects(() => runMigrations({ pool: broken, dir: MIGRATIONS_DIR, mode: 'plan' }),
    /connection terminated/, 'a dead connection must not be reported as an empty schema history');
});

test('apply runs each file in a transaction and records its checksum', async () => {
  const pool = fakePool();
  const log = [];
  const result = await runMigrations({ pool, dir: MIGRATIONS_DIR, mode: 'apply', log: (line) => log.push(line) });
  assert.equal(result.results.length, 13);
  assert.deepEqual(result.results.map((entry) => entry.status), Array(13).fill('applied'));
  const ledgerInsert = pool.calls.find((call) => call.sql.includes(`INSERT INTO ${LEDGER_TABLE}`));
  assert.ok(ledgerInsert, 'the ledger is written');
  assert.equal(ledgerInsert.params[2], 'applied');
  assert.match(ledgerInsert.params[1], /^[0-9a-f]{64}$/);
  const { files } = await discoverMigrations(MIGRATIONS_DIR);
  const firstBody = transactionalBody(files[0].sql);
  const clientCalls = pool.calls.filter((call) => call.where === 'client').map((call) => call.sql);
  assert.deepEqual(clientCalls.slice(0, 3), ['BEGIN', firstBody, 'COMMIT'],
    'the first file runs as BEGIN, its own statements, then COMMIT — one transaction per file');
  assert.equal(new Set(clientCalls.filter((sql) => sql !== 'BEGIN' && sql !== 'COMMIT')).size, 13,
    'each additive file is sent once on the transaction client');
  assert.equal(clientCalls.filter((sql) => sql !== 'BEGIN' && sql !== 'COMMIT').length, 13,
    'no extra statement is executed on the transaction client');
  assert.equal(pool.calls[0].where, 'pool', 'the ledger is created through the pool, not inside a file transaction');
  assert.equal(pool.client.released, true, 'the client is returned to the pool');
});

test('a failing file rolls back and stops the run instead of continuing', async () => {
  const pool = fakePool({ failOn: 'chat_turns' });
  await assert.rejects(
    () => runMigrations({ pool, dir: MIGRATIONS_DIR, mode: 'apply' }),
    /20261006_001_conversation_turn_ledger\.sql failed; migrations after it were not attempted/,
    'the failure must name the file, not the catch block',
  );
  assert.ok(pool.calls.some((call) => call.sql === 'ROLLBACK'), 'the transaction is rolled back');
  assert.ok(!pool.calls.some((call) => call.sql === 'COMMIT'), 'nothing is committed');
  assert.ok(!pool.calls.some((call) => call.sql.includes(`INSERT INTO ${LEDGER_TABLE}`)),
    'a failed file must not be recorded as applied');
});

test('the runner owns the transaction boundary, not the file', async () => {
  const { files } = await discoverMigrations(MIGRATIONS_DIR);
  for (const file of files) {
    const body = transactionalBody(file.sql);
    assert.ok(!/^\s*BEGIN\s*;/i.test(body), `${file.name} still opens its own transaction`);
    assert.ok(!/COMMIT\s*;\s*$/.test(body), `${file.name} still commits its own transaction`);
    assert.match(body, /IF NOT EXISTS/, `${file.name} keeps the DDL it was written for`);
  }
  assert.equal(transactionalBody('-- comment\nBEGIN;\nSELECT 1;\nCOMMIT;\n'), 'SELECT 1;');
});

test('adopt records files as already applied by hand without executing them', async () => {
  const pool = fakePool();
  const result = await runMigrations({ pool, dir: MIGRATIONS_DIR, mode: 'adopt' });
  assert.equal(result.results.length, 13);
  assert.deepEqual(result.results.map((entry) => entry.status), Array(13).fill('adopted'));
  assert.equal(pool.client.released, false, 'no transactional client is needed');
  assert.ok(!pool.calls.some((call) => call.sql === 'BEGIN'), 'adopt must not execute migration SQL');
  assert.ok(pool.calls.some((call) => call.sql.includes('CREATE TABLE IF NOT EXISTS')));
});

test('an applied file whose contents changed later is reported as modified, not re-run', async () => {
  const { files } = await discoverMigrations(MIGRATIONS_DIR);
  const ledgerRows = files.map((file) => ({ name: file.name, checksum: file.checksum, mode: 'applied', applied_at: 'x' }));
  ledgerRows[0].checksum = 'stale';
  ledgerRows.pop();
  const plan = buildPlan({ files, ledgerRows });
  assert.deepEqual(plan.modified.map((entry) => entry.name), ['20261006_001_conversation_turn_ledger.sql']);
  assert.deepEqual(plan.orphans.map((entry) => entry.name), []);
  assert.equal(plan.pending.length, 1, 'the file with no ledger row is the only pending one');
  assert.equal(plan.applied.length, 12);

  const extra = { name: 'gone', checksum: 'x', mode: 'applied', applied_at: 'now' };
  const withOrphan = buildPlan({ files: files.slice(1), ledgerRows: [extra] });
  assert.deepEqual(withOrphan.orphans.map((entry) => entry.name), ['gone'],
    'a recorded migration whose file disappeared is visible');
});

test('the CLI refuses to write without --yes, and refuses production without an explicit env flag', async () => {
  const source = await readFile(path.resolve(testDir, '../migrate.js'), 'utf8');
  assert.match(source, /refusing to \$\{command\} without --yes/);
  assert.match(source, /ZEARN_ALLOW_PROD_MIGRATION !== '1'/,
    'a deploy push is not consent to a schema change in production');
  assert.match(source, /DATABASE_URL is intentionally not displayed/, 'the CLI must not echo the connection string');
  assert.ok(!/process\.exit\(0\)/.test(source), 'the CLI never reports success after a refused write');
});

test('checksum is stable content, not the file name', () => {
  assert.equal(checksum('A;'), checksum('A;'));
  assert.notEqual(checksum('A;'), checksum('B;'));
});
