/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '../..');
const manifestPath = path.join(repoRoot, 'docs/research/ZEARN_UPSTREAM_RESEARCH_MANIFEST.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

function candidateName(repository) { return repository.name.replaceAll('/', '__'); }

export function planAcquisition(repository, workspaceRoot = path.join(repoRoot, '.research/upstream')) {
  if (!repository || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository.name || '')) throw new Error('Invalid manifest repository name.');
  if (!/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\.git$/.test(repository.url || '')) throw new Error('Only canonical HTTPS GitHub repositories are allowed.');
  if (!/^[a-f0-9]{40}$/.test(repository.commit || '')) throw new Error('A pinned 40-character commit is required.');
  if (!Array.isArray(repository.sparsePaths) || !repository.sparsePaths.length || repository.sparsePaths.some(item => typeof item !== 'string' || item.startsWith('/') || item.includes('..'))) throw new Error('Manifest must contain safe sparse checkout paths.');
  const root = path.resolve(workspaceRoot);
  const target = path.resolve(root, candidateName(repository));
  if (path.dirname(target) !== root) throw new Error('Repository destination escapes the staging workspace.');
  const commands = [
    ['clone', '--filter=blob:none', '--no-checkout', '--depth=1', '--no-recurse-submodules', repository.url, target],
    ['-C', target, 'fetch', '--depth=1', 'origin', repository.commit],
    ['-C', target, 'sparse-checkout', 'init', '--cone'],
    ['-C', target, 'sparse-checkout', 'set', ...repository.sparsePaths],
    ['-C', target, 'checkout', '--detach', repository.commit],
  ];
  return { target, commands };
}

function runGit(args) {
  const result = spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8', shell: false, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error((result.stderr || result.stdout || `git exited ${result.status}`).trim());
  return result.stdout.trim();
}

function main(args) {
  const byName = new Map(manifest.repositories.map(repository => [candidateName(repository), repository]));
  if (args[0] === '--list') {
    for (const repository of manifest.repositories) process.stdout.write(`${candidateName(repository)}\t${repository.commit}\n`);
    return;
  }
  const dryRun = args[0] === '--dry-run';
  const selected = dryRun ? args[1] : args[0];
  const repository = byName.get(selected);
  if (!repository) throw new Error(`Choose a candidate from --list; unknown candidate: ${selected || '(missing)'}`);
  const { target, commands } = planAcquisition(repository);
  if (dryRun) {
    for (const command of commands) process.stdout.write(`git ${command.map(value => JSON.stringify(value)).join(' ')}\n`);
    process.stdout.write('No commands executed.\n');
    return;
  }
  if (existsSync(target)) {
    const head = runGit(['-C', target, 'rev-parse', 'HEAD']);
    if (head === repository.commit) {
      process.stdout.write(`${selected} is already staged at ${head}; no files changed.\n`);
      return;
    }
    throw new Error(`Refusing to overwrite existing staging path with HEAD ${head}: ${target}`);
  }
  for (const command of commands) runGit(command);
  process.stdout.write(`Staged ${selected} at pinned commit ${repository.commit} in ${target}. Source was not installed or executed.\n`);
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); }
  catch (error) { process.stderr.write(`Acquisition refused/failed: ${error.message}\n`); process.exitCode = 1; }
}
