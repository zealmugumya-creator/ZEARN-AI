/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * The MCP table setup used to swallow its own DDL failure and then log
 * `✅ MCP tables ready`, and every audit INSERT died inside an empty catch. On a
 * server with no reachable database that printed a healthy line and reported an
 * audit trail it had never written. Both paths run here against a null pool
 * (no DATABASE_URL), which is the state the old catches hid.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = await readFile(path.resolve(here, '../mcpGateway.js'), 'utf8');

delete process.env.DATABASE_URL;
const { setupMCPTables, mcpAuditStatus } = await import('../mcpGateway.js');

test('nothing has claimed readiness before the DDL has run', () => {
  assert.deepEqual(Object.keys(mcpAuditStatus().schema).sort(), ['error', 'status']);
  assert.equal(mcpAuditStatus().schema.status, 'unknown',
    'a process that never ran setup cannot report its tables ready');
});

test('the readiness flag follows the DDL instead of printing ahead of it', async () => {
  let outcome = 'resolved';
  try {
    await setupMCPTables();
  } catch {
    outcome = 'rejected';
  }
  const schema = mcpAuditStatus().schema;
  assert.equal(schema.status, outcome === 'resolved' ? 'ready' : 'failed',
    `setup ${outcome}, so the status must say ${outcome === 'resolved' ? 'ready' : 'failed'}, not the other way`);
  if (outcome === 'rejected') {
    assert.ok(String(schema.error).trim(), 'a rejected setup carries the reason out for the Tools screen');
  }
});

test('every attempted audit write is accounted for as landed or lost', () => {
  const writer = mcpAuditStatus().writer;
  assert.deepEqual(Object.keys(writer).sort(), ['attempted', 'failed', 'lastError', 'written']);
  assert.equal(writer.attempted, writer.written + writer.failed,
    'a write that neither landed nor was counted as lost is an unreported gap');
});

test('a lost audit write is named, not swallowed', () => {
  const start = source.indexOf('async function logAudit');
  const body = source.slice(start, source.indexOf('export async function getAuditLog'));
  assert.ok(start !== -1 && body.length > 80, 'logAudit sits between the two markers this guard reads');
  assert.doesNotMatch(body, /catch\s*\{\s*\}/, 'an empty catch is how the audit trail went silent');
  assert.match(body, /auditWriter\.failed\+\+/, 'a lost write is counted');
  assert.match(body, /auditWriter\.lastError = e\.message/, 'the first lost reason is kept for the screen');
  assert.match(body, /console\.error\(`\[MCP\] audit write FAILED/, 'a lost write is named in the server log');
});

test('the success line cannot run before the DDL resolves', () => {
  const setup = source.slice(source.indexOf('export async function setupMCPTables'),
    source.indexOf('// ── Built-in tool catalog'));
  const guardAt = setup.indexOf('} catch');
  assert.ok(guardAt > -1, 'the setup catches, so where the ready line sits is the whole question');
  assert.doesNotMatch(setup, /`\s*\)\s*\.catch\(/,
    'closing the DDL string straight into a catch is what let the ready line lie');
  assert.match(setup.slice(0, guardAt), /schemaState\.status = 'ready';[\s\S]*console\.log\('✅ MCP tables ready'\)/,
    'the ready line sits with a resolved setup, never after the failure path');
  assert.match(setup.slice(guardAt), /schemaState\.status = 'failed'/,
    'a rejected setup is recorded as failed for the Tools screen to read');
  assert.match(setup.slice(guardAt), /throw e/,
    'the failure still reaches the startup handler that logs rejections');
});
