/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planAcquisition } from '../scripts/acquire-upstream.mjs';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(serverDir, 'scripts/acquire-upstream.mjs');
const manifest = JSON.parse(readFileSync(path.resolve(serverDir, '../docs/research/ZEARN_UPSTREAM_RESEARCH_MANIFEST.json'), 'utf8'));
const candidate = manifest.repositories[0];

test('acquisition plan is pinned, sparse, and confined to the ignored research workspace', () => {
  const plan = planAcquisition(candidate);
  assert.match(plan.target, /\.research[\\/]upstream[\\/]modelcontextprotocol__typescript-sdk$/);
  assert.ok(plan.commands.some(args => args.includes(candidate.commit)));
  assert.ok(plan.commands.some(args => args.includes('sparse-checkout')));
  assert.ok(plan.commands.every(args => !args.some(value => /npm|pnpm|yarn|cargo|python|docker|install/i.test(value))));
});

test('acquisition rejects noncanonical hosts, missing pins and unsafe paths', () => {
  assert.throws(() => planAcquisition({ ...candidate, url: 'https://example.com/owner/repo.git' }), /canonical HTTPS GitHub/);
  assert.throws(() => planAcquisition({ ...candidate, commit: 'main' }), /pinned 40-character commit/);
  assert.throws(() => planAcquisition({ ...candidate, sparsePaths: ['../../outside'] }), /safe sparse checkout paths/);
});

test('dry-run prints a pinned, no-execution acquisition plan', () => {
  const run = spawnSync(process.execPath, [script, '--dry-run', candidate.name.replaceAll('/', '__')], { cwd: serverDir, encoding: 'utf8', shell: false });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /--no-recurse-submodules/);
  assert.match(run.stdout, new RegExp(candidate.commit));
  assert.match(run.stdout, /No commands executed/);
});
