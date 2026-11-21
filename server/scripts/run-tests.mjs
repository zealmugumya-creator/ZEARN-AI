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
  const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...files], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
