/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Five startup functions used to catch their own DDL failure, print the reason
 * into the log, and then print `✅ … tables ready` on the next line regardless.
 * With no DATABASE_URL the shared pool is null, so every one of them failed and
 * every one of them still claimed readiness. These tests run the real functions
 * in exactly that state and fail if any success line survives the failure.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(here, '..');

delete process.env.DATABASE_URL;

const SETUPS = [
  ['analyticsEngine.js', 'setupAnalyticsTables', '✅ Analytics tables ready'],
  ['auth.js', 'setupAuthTables', '✅ Auth tables ready'],
  ['networkMonitor.js', 'setupNetworkTables', '✅ Network monitor tables ready'],
  ['securitySystem.js', 'setupSecurityTables', '✅ Security tables ready'],
  ['mcpGateway.js', 'setupMCPTables', '✅ MCP tables ready'],
];

test('a setup that cannot reach the database rejects instead of claiming readiness', async () => {
  for (const [file, name, readyLine] of SETUPS) {
    const mod = await import(pathToFileURL(path.join(serverDir, file)).href);
    assert.equal(typeof mod[name], 'function', `${file} still exports ${name}`);
    const logs = [];
    const original = console.log;
    console.log = (...args) => { logs.push(args.join(' ')); };
    let outcome = 'resolved';
    let reason = '';
    try {
      await mod[name]();
    } catch (error) {
      outcome = 'rejected';
      reason = String(error && error.message || error);
    } finally {
      console.log = original;
    }
    assert.equal(outcome, 'rejected',
      `${name} succeeded with no database at all, which the next assertion cannot audit`);
    assert.ok(!logs.some((line) => line.includes(readyLine)),
      `${name} printed "${readyLine}" while rejecting`);
    assert.ok(reason.trim(), `${name} rejected without saying why`);
  }
});

test('no module prints a success line on the next line after swallowing its error', async () => {
  const dirs = ['.', 'brain', 'cognition', 'neural', 'scripts', 'test', 'tests'];
  const offenders = [];
  let scanned = 0;
  for (const dir of dirs) {
    let entries = [];
    try {
      entries = readdirSync(path.join(serverDir, dir), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries.filter((e) => e.isFile())) {
      if (!/\.(js|mjs|cjs)$/.test(entry.name)) continue;
      const full = path.join(serverDir, dir, entry.name);
      const lines = (await readFile(full, 'utf8')).split('\n');
      scanned++;
      for (let i = 0; i + 1 < lines.length; i++) {
        // The old shape was `).catch(e => console.error(...));` followed by the
        // green line: the catch meant the function resolved, so the log lied.
        if (/\)\.catch\(.*console\.error/.test(lines[i]) && /console\.log\('.*✅/.test(lines[i + 1])) {
          offenders.push(`${dir}/${entry.name}:${i + 2}`);
        }
      }
    }
  }
  assert.ok(scanned > 40, `the scan found only ${scanned} files, so an empty offender list proves nothing`);
  assert.deepEqual(offenders, [], 'a swallowed failure reported as success is the F-43 class');
});

test('the four sibling setups rethrow so the startup handler still logs them', async () => {
  for (const [file, name] of SETUPS.slice(0, 4)) {
    const src = await readFile(path.join(serverDir, file), 'utf8');
    const at = src.indexOf(`async function ${name}`);
    assert.ok(at > -1, `${name} is still in ${file}`);
    const body = src.slice(at, at + 4000);
    assert.match(body, /throw e/, `${name} must not keep the failure to itself`);
    assert.doesNotMatch(body, /`\s*\)\s*\.catch\(/, `${name} must not close its DDL string into a catch`);
  }
});
