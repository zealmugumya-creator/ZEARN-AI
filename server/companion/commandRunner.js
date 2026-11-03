/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Runs ONE already-approved command inside an approved folder, with a timeout,
 * redacted/throttled output streaming, a scrubbed environment and a process-tree kill.
 * No shell is opened on the network: this only ever runs when the runner hands it a task.
 */
import { spawn } from 'node:child_process';
import { redact } from './redact.js';

const SECRET_ENV = /(TOKEN|SECRET|PASSWORD|PASSWD|API[_-]?KEY|PRIVATE|CREDENTIAL|SESSION)/i;
export const MAX_OUTPUT_BYTES = 200 * 1024;
const CHUNK_CHARS = 4000;
const FLUSH_MS = 800;

export function scrubEnv(env = process.env) {
  const out = {};
  for (const [k, v] of Object.entries(env)) {
    if (SECRET_ENV.test(k) || k.startsWith('ZEARN_')) continue;
    out[k] = v;
  }
  return out;
}

export function shellFor(platform, command) {
  if (platform === 'win32') {
    return { file: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned', '-Command', command] };
  }
  return { file: '/bin/sh', args: ['-c', command] };
}

function killTree(child, platform, spawnFn) {
  if (!child.pid) return;
  try {
    if (platform === 'win32') spawnFn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    else process.kill(-child.pid, 'SIGKILL');
  } catch { try { child.kill('SIGKILL'); } catch { /* already gone */ } }
}

/**
 * @returns {Promise<{status:'completed'|'failed'|'cancelled'|'timeout', exitCode:number|null, durationMs:number, truncated:boolean}>}
 */
export function runCommand({ command, cwd, timeoutSeconds = 120, signal, onOutput, platform = process.platform, spawnFn = spawn, env = scrubEnv() }) {
  const timeoutMs = Math.min(Math.max(Number(timeoutSeconds) || 120, 1), 600) * 1000;
  const { file, args } = shellFor(platform, command);
  const started = Date.now();
  return new Promise((resolve) => {
    let child;
    try {
      child = spawnFn(file, args, { cwd, env, windowsHide: true, detached: platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      resolve({ status: 'failed', exitCode: null, durationMs: 0, truncated: false, error: error.message });
      return;
    }
    let status = null; let sent = 0; let truncated = false; let settled = false;
    const buffers = { stdout: '', stderr: '' };

    const emit = (stream, text) => {
      if (!text) return;
      const clean = redact(text);
      if (sent >= MAX_OUTPUT_BYTES) {
        if (!truncated) { truncated = true; onOutput?.({ stream: 'stderr', text: '[output limit reached; the rest is not shown]' }); }
        return;
      }
      sent += clean.length;
      for (let i = 0; i < clean.length; i += CHUNK_CHARS) onOutput?.({ stream, text: clean.slice(i, i + CHUNK_CHARS) });
    };
    // Only whole lines go out while running, so a secret is never split across two chunks and missed by redaction.
    const flush = (final = false) => {
      for (const stream of ['stdout', 'stderr']) {
        const buf = buffers[stream];
        if (!buf) continue;
        const cut = final ? buf.length : buf.lastIndexOf('\n') + 1;
        if (cut <= 0 && buf.length < CHUNK_CHARS) continue;
        const take = cut > 0 ? cut : buf.length;
        buffers[stream] = buf.slice(take);
        emit(stream, buf.slice(0, take).replace(/\r?\n$/, ''));
      }
    };
    const timer = setInterval(() => flush(false), FLUSH_MS);
    const deadline = setTimeout(() => { status = 'timeout'; killTree(child, platform, spawnFn); }, timeoutMs);
    const onAbort = () => { status = status || 'cancelled'; killTree(child, platform, spawnFn); };
    if (signal?.aborted) onAbort(); else signal?.addEventListener('abort', onAbort, { once: true });

    child.stdout?.on('data', (d) => { buffers.stdout += d.toString('utf8'); });
    child.stderr?.on('data', (d) => { buffers.stderr += d.toString('utf8'); });
    const finish = (code, error) => {
      if (settled) return; settled = true;
      clearInterval(timer); clearTimeout(deadline); signal?.removeEventListener?.('abort', onAbort);
      flush(true);
      const exitCode = typeof code === 'number' ? code : null;
      resolve({
        status: status || (error ? 'failed' : exitCode === 0 ? 'completed' : 'failed'),
        exitCode, durationMs: Date.now() - started, truncated, ...(error ? { error: error.message } : {}),
      });
    };
    child.on('error', (error) => finish(null, error));
    child.on('close', (code) => finish(code));
  });
}
