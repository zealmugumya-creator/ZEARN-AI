/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Read-only project inspection. Never reads file contents except package.json,
 * never runs a shell. git is called with a fixed argument list.
 */
import { execFile } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { redact, isSensitiveName } from './redact.js';
import { resolveApproved } from './scope.js';

const MAX_ENTRIES = 200;
const MAX_OUT = 8000;

function defaultGit(args, cwd, signal) {
  return new Promise((resolve) => {
    execFile('git', args, { cwd, timeout: 10_000, maxBuffer: 256 * 1024, windowsHide: true, signal }, (err, stdout) => {
      resolve(err ? { ok: false, out: '' } : { ok: true, out: String(stdout) });
    });
  });
}

export async function inspectProject(targetPath, { approvedFolders, signal, git = defaultGit } = {}) {
  const dir = await resolveApproved(targetPath, approvedFolders);
  if (!(await stat(dir)).isDirectory()) throw new Error('That path is not a folder.');
  const lines = [`Folder: ${dir}`];

  const entries = (await readdir(dir, { withFileTypes: true })).filter((e) => e.name !== 'node_modules' && e.name !== '.git');
  const shown = entries.slice(0, MAX_ENTRIES).map((e) => `${e.isDirectory() ? 'dir ' : 'file'} ${e.name}${isSensitiveName(e.name) ? '  (sensitive, contents not read)' : ''}`);
  lines.push(`Items (${entries.length}${entries.length > MAX_ENTRIES ? `, first ${MAX_ENTRIES}` : ''}):`, ...shown.map((s) => `  ${s}`));

  try {
    const pkg = JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf8'));
    lines.push(`package.json: ${pkg.name || '(unnamed)'} ${pkg.version || ''}`.trim());
    const scripts = Object.keys(pkg.scripts || {}).slice(0, 40);
    if (scripts.length) lines.push(`  scripts: ${scripts.join(', ')}`);
  } catch { /* no package.json */ }

  const inside = await git(['rev-parse', '--is-inside-work-tree'], dir, signal);
  if (inside.ok && inside.out.trim() === 'true') {
    const branch = await git(['branch', '--show-current'], dir, signal); // works before the first commit
    const status = await git(['status', '--short'], dir, signal);
    const changed = status.out.split('\n').filter(Boolean);
    lines.push(`git branch: ${branch.out.trim() || '(detached or no commits yet)'}`, `git changes: ${changed.length}`, ...changed.slice(0, 40).map((l) => `  ${l}`));
  } else lines.push('git: not a repository (or git is not installed)');

  return redact(lines.join('\n')).slice(0, MAX_OUT);
}
