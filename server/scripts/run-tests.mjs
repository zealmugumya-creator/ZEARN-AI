/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

// Portable test runner: expands directories to *.test.js files itself, so it behaves the same on
// Node 20/22, Linux/macOS/Windows (cmd does not expand globs; Node <21 has no --test glob support).
// Usage: node scripts/run-tests.mjs <dir-or-file> [...]
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

export function expandTestTargets(targets, fs = { readdirSync, statSync, existsSync }) {
  const files = [];
  const seen = new Set();
  const add = file => {
    const normalized = String(file).replace(/\\/g, '/');
    if (!seen.has(normalized)) { seen.add(normalized); files.push(normalized); }
  };
  for (const target of targets) {
    if (!fs.existsSync(target)) throw new Error(`Test target not found: ${target}`);
    if (fs.statSync(target).isDirectory()) {
      for (const name of fs.readdirSync(target).sort()) {
        if (/\.test\.(js|mjs|cjs)$/.test(name)) add(join(target, name));
      }
    } else add(target);
  }
  return files;
}

if (import.meta.url === new URL(process.argv[1], 'file:').href || process.argv[1]?.endsWith('run-tests.mjs')) {
  const targets = process.argv.slice(2);
  if (!targets.length) { console.error('Usage: node scripts/run-tests.mjs <dir-or-file> [...]'); process.exit(2); }
  let files;
  try { files = expandTestTargets(targets); } catch (e) { console.error(e.message); process.exit(2); }
  if (!files.length) { console.error('No test files found.'); process.exit(2); }
  const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...files], {
    encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['inherit', 'pipe', 'inherit'],
  });
  process.stdout.write(r.stdout || '');
  // End with the names of failing tests so a flaky CI run is diagnosable without digging through the log.
  const failed = (r.stdout || '').split('\n').filter(line => /^\s*not ok \d+ - /.test(line));
  if ((r.status ?? 1) !== 0) {
    console.error('\n===== FAILED TESTS =====');
    for (const line of failed) console.error(line.trim());
    if (!failed.length) console.error('(no "not ok" line found; the runner itself exited non-zero, e.g. a crash or timeout)');
    console.error('========================');
  }
  process.exit(r.status ?? 1);
}
