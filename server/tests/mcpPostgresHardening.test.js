/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * The MCP PostgreSQL tool connects to a host chosen by the account holder. It must only reach public
 * addresses, verify TLS, run one statement per call, and keep read tools read-only at the database.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePostgresTarget, assertSingleStatement, execPostgres } from '../mcpGateway.js';

const lookupTo = (address) => async () => [{ address }];

test('private, loopback, link-local and internal database hosts are refused', async () => {
  for (const url of ['postgres://u:p@localhost/db', 'postgres://u:p@127.0.0.1/db', 'postgres://u:p@10.0.0.5/db',
    'postgres://u:p@169.254.169.254/db', 'postgres://u:p@[::1]/db', 'postgres://u:p@db.internal/db', 'postgres://u:p@x.local/db']) {
    await assert.rejects(() => resolvePostgresTarget(url, lookupTo('8.8.8.8')), /not allowed/, url);
  }
  // a public-looking name that resolves to a private address (DNS rebinding style) is refused too
  await assert.rejects(() => resolvePostgresTarget('postgres://u:p@db.example.com/db', lookupTo('192.168.1.10')), /not allowed/);
  await assert.rejects(() => resolvePostgresTarget('postgres://u:p@db.example.com/db', async () => [{ address: '8.8.8.8' }, { address: '10.1.1.1' }]), /not allowed/);
});

test('other schemes and junk are refused; a public host yields a pinned address with the real name for TLS', async () => {
  await assert.rejects(() => resolvePostgresTarget('http://example.com/db', lookupTo('8.8.8.8')), /postgresql/);
  await assert.rejects(() => resolvePostgresTarget('not a url'), /Invalid/);
  const t = await resolvePostgresTarget('postgresql://us%40er:p%3Ass@db.example.com:6543/mydb?sslmode=require', lookupTo('8.8.4.4'));
  assert.deepEqual(t, { host: '8.8.4.4', servername: 'db.example.com', port: 6543, user: 'us@er', password: 'p:ss', database: 'mydb' });
});

test('exactly one statement is allowed, and semicolons inside strings and comments do not count', () => {
  for (const ok of ['SELECT 1', 'SELECT 1;', 'SELECT 1;  \n', "SELECT 'a;b'", 'SELECT "a;b" FROM t', 'SELECT 1 -- ; drop\n',
    'SELECT /* ; */ 1', 'SELECT $$ ; $$', "SELECT 'it''s; fine'"]) assert.doesNotThrow(() => assertSingleStatement(ok), ok);
  for (const bad of ['SELECT 1; DROP TABLE t', 'SELECT 1;SELECT 2', "SELECT 'x'; DELETE FROM t", 'SELECT 1; -- c\nDROP TABLE t']) {
    assert.throws(() => assertSingleStatement(bad), /one SQL statement/, bad);
  }
});

function fakePool(log) {
  return () => ({
    connect: async () => ({ query: async (sql) => { log.push(String(sql).trim().split(/\s+/).slice(0, 2).join(' ')); return { rows: [{ a: 1 }], rowCount: 1, fields: [{ name: 'a' }] }; }, release() {} }),
    end: async () => {},
  });
}
const deps = (log) => ({ lookupHost: lookupTo('8.8.8.8'), createPool: fakePool(log) });

test('reads run inside a database-enforced read-only transaction', async () => {
  const log = [];
  const out = await execPostgres({ connectionString: 'postgres://u:p@db.example.com/db', readOnly: true }, 'query', { sql: 'SELECT 1' }, deps(log));
  assert.equal(out.rowCount, 1);
  assert.deepEqual(log, ['BEGIN READ', 'SELECT 1', 'COMMIT']);
});

test('query stays read-only even on a writable server; execute writes only there and in a normal transaction', async () => {
  const cfg = { connectionString: 'postgres://u:p@db.example.com/db', readOnly: false };
  const log = [];
  await assert.rejects(() => execPostgres(cfg, 'query', { sql: 'DELETE FROM t' }, deps(log)), /Read-only/);
  await execPostgres(cfg, 'query', { sql: 'SELECT 1' }, deps(log));
  assert.equal(log[0], 'BEGIN READ');
  const log2 = [];
  await execPostgres(cfg, 'execute', { sql: 'DELETE FROM t' }, deps(log2));
  assert.deepEqual(log2, ['BEGIN', 'DELETE FROM', 'COMMIT']);
  await assert.rejects(() => execPostgres({ ...cfg, readOnly: true }, 'execute', { sql: 'DELETE FROM t' }, deps([])), /read-only/);
});

test('multiple statements and private hosts are rejected before any connection is made', async () => {
  const log = [];
  await assert.rejects(() => execPostgres({ connectionString: 'postgres://u:p@db.example.com/db' }, 'query', { sql: 'SELECT 1; SELECT 2' }, deps(log)), /one SQL statement/);
  await assert.rejects(() => execPostgres({ connectionString: 'postgres://u:p@127.0.0.1/db' }, 'listTables', {}, deps(log)), /not allowed/);
  assert.ok(!log.includes('BEGIN READ'));
});
