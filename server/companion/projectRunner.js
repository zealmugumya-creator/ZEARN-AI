/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Runs a ZEARN project on THIS PC (free: no cloud sandbox). Only reached for a task the person approved on screen.
 * The commands are fixed here (npm test / npm start); the project's own scripts are checked with the same
 * never-allowed list as commands, install scripts never run, and everything stays inside an approved folder.
 */
import { mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import { checkCommand } from '../devices/commandPolicy.js';

export const MAX_FILES = 100;
export const MAX_FILE_BYTES = 512 * 1024;
export const MAX_TOTAL_BYTES = 5 * 1024 * 1024;
const LIFECYCLE = ['preinstall', 'install', 'postinstall', 'prepare'];

export function slugify(name) {
  const s = String(name || 'project').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return s || 'project';
}

/** Validates the files the server sent and returns [{rel, content}] that are safe to write under one folder. */
export function safeProjectFiles(files) {
  if (!Array.isArray(files) || files.length === 0) throw new Error('The project had no files.');
  if (files.length > MAX_FILES) throw new Error('The project has too many files.');
  let total = 0; const seen = new Set(); const out = [];
  for (const f of files) {
    const rel = String(f?.path ?? '').replace(/\\/g, '/');
    const content = String(f?.content ?? '');
    if (!rel || rel.startsWith('/') || /^[a-z]:/i.test(rel) || rel.includes('\0')) throw new Error(`Unsafe file path: ${rel.slice(0, 60)}`);
    const parts = rel.split('/');
    if (parts.some((p) => p === '..' || p === '' || p === '.')) throw new Error(`Unsafe file path: ${rel.slice(0, 60)}`);
    if (parts.some((p) => /^(node_modules|\.git)$/i.test(p))) throw new Error(`Not allowed: ${rel.slice(0, 60)}`);
    if (/[<>:"|?*]/.test(rel)) throw new Error(`Unsafe file name: ${rel.slice(0, 60)}`);
    const key = rel.toLowerCase();
    if (seen.has(key)) throw new Error(`Duplicate file: ${rel.slice(0, 60)}`);
    seen.add(key);
    const bytes = Buffer.byteLength(content);
    if (bytes > MAX_FILE_BYTES) throw new Error(`File too large: ${rel.slice(0, 60)}`);
    total += bytes; if (total > MAX_TOTAL_BYTES) throw new Error('The project is too large.');
    out.push({ rel, content });
  }
  return out;
}

/** Scripts the project would run are held to the same never-allowed list as any command. */
export function checkPackageScripts(files, mode) {
  const pkgFile = files.find((f) => f.rel === 'package.json');
  if (!pkgFile) return { ok: false, error: 'The project has no package.json, so ZEARN does not know how to run it.' };
  let pkg; try { pkg = JSON.parse(pkgFile.content); } catch { return { ok: false, error: 'package.json is not valid JSON.' }; }
  const scripts = pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};
  const wanted = mode === 'start' ? ['start'] : ['test'];
  for (const name of wanted) if (typeof scripts[name] !== 'string' || !scripts[name].trim()) return { ok: false, error: `package.json has no "${name}" script.` };
  for (const name of [...wanted, ...LIFECYCLE, 'pretest', 'posttest', 'prestart', 'poststart']) {
    if (typeof scripts[name] !== 'string') continue;
    const verdict = checkCommand(scripts[name]);
    if (verdict.blocked) return { ok: false, error: `Refused: the "${name}" script is not allowed (${verdict.reason})` };
  }
  const deps = Object.keys({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) });
  return { ok: true, needsInstall: deps.length > 0, deps };
}

export function pickPort(start = 4100 + Math.floor(Math.random() * 800)) {
  return new Promise((resolve, reject) => {
    const tryPort = (p, left) => {
      const srv = net.createServer();
      srv.once('error', () => (left > 0 ? tryPort(p + 1, left - 1) : reject(new Error('No free port found.'))));
      srv.listen(p, '127.0.0.1', () => srv.close(() => resolve(p)));
    };
    tryPort(start, 50);
  });
}

export function waitForPort(port, { timeoutMs = 20000, signal } = {}) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve) => {
    const attempt = () => {
      if (signal?.aborted || Date.now() > deadline) return resolve(false);
      const s = net.connect({ port, host: '127.0.0.1' });
      s.once('connect', () => { s.destroy(); resolve(true); });
      s.once('error', () => { s.destroy(); setTimeout(attempt, 400); });
    };
    attempt();
  });
}

/**
 * Writes the project and runs it. `run` is the command runner (injected for tests).
 * Returns { status, url?, folder }.
 */
export async function runProject({ project, files, baseFolder, mode = 'test', run, signal, onOutput, timeoutSeconds, port, probe = waitForPort }) {
  const safe = safeProjectFiles(files);
  const scripts = checkPackageScripts(safe, mode);
  if (!scripts.ok) { onOutput?.({ stream: 'stderr', text: scripts.error }); return { status: 'failed', error: scripts.error }; }
  const folder = path.join(baseFolder, 'zearn-projects', slugify(project?.name || project?.id));
  await rm(folder, { recursive: true, force: true });
  for (const f of safe) {
    const dest = path.join(folder, ...f.rel.split('/'));
    if (path.relative(folder, dest).startsWith('..')) throw new Error('Unsafe path.');
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, f.content, 'utf8');
  }
  onOutput?.({ stream: 'stdout', text: `ZEARN: wrote ${safe.length} files to ${folder}` });
  if (scripts.needsInstall) {
    onOutput?.({ stream: 'stdout', text: 'ZEARN: installing dependencies (install scripts are switched off)…' });
    const inst = await run({ command: 'npm install --ignore-scripts --no-audit --no-fund', cwd: folder, timeoutSeconds: 300, signal, onOutput });
    if (inst.status !== 'completed') return { status: inst.status === 'cancelled' ? 'cancelled' : 'failed', error: 'npm install did not finish.', folder };
  }
  if (mode === 'test') {
    const r = await run({ command: 'npm test', cwd: folder, timeoutSeconds: timeoutSeconds || 180, signal, onOutput });
    return { status: r.status, exitCode: r.exitCode, folder };
  }
  const usePort = port || await pickPort();
  const url = `http://localhost:${usePort}`;
  onOutput?.({ stream: 'stdout', text: `ZEARN: starting the project on ${url} (press Stop in ZEARN to end it)` });
  const job = run({ command: 'npm start', cwd: folder, timeoutSeconds: timeoutSeconds || 600, signal, onOutput, env: { PORT: String(usePort) } });
  const up = await Promise.race([probe(usePort, { signal }), job.then(() => false)]);
  if (up) onOutput?.({ stream: 'stdout', text: `ZEARN: it is running. Open ${url} in your browser on this PC.` });
  const r = await job;
  return { status: r.status, exitCode: r.exitCode, url: up ? url : undefined, folder };
}
