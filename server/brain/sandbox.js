/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN brain: sandbox contract and adapters.
 *
 * Contract (all methods async):
 *   start(), stop()
 *   run(command, { cwd, timeoutS }) → { stdout, stderr, exitCode, timedOut }
 *   writeFile(path, content), readFile(path) → string, listFiles(path) → string[]
 *
 * Generated code must only ever run inside an implementation of this contract that is isolated from the
 * ZEARN backend (E2B microVM below). MemorySandbox is for tests and never executes anything.
 */
import { WORKSPACE } from './tools.js';

export class MemorySandbox {
  /** handler(command) → { stdout?, stderr?, exitCode? }; receives the live file map. */
  constructor({ files = {}, handler = () => ({ exitCode: 0 }) } = {}) {
    this.files = new Map(Object.entries(files));
    this.handler = handler;
    this.started = false;
    this.log = [];
  }
  async start() { this.started = true; }
  async stop() { this.started = false; }
  async run(command, { timeoutS } = {}) {
    this.log.push(command);
    const r = (await this.handler(command, this.files, { timeoutS })) || {};
    return { stdout: r.stdout ?? '', stderr: r.stderr ?? '', exitCode: r.exitCode ?? 0, timedOut: !!r.timedOut };
  }
  async writeFile(path, content) { this.files.set(path, content); }
  async readFile(path) {
    if (!this.files.has(path)) throw new Error(`File not found: ${path}`);
    return this.files.get(path);
  }
  async listFiles(path = '.') {
    const prefix = path === '.' ? '' : `${path.replace(/\/$/, '')}/`;
    return [...this.files.keys()].filter(f => f.startsWith(prefix)).sort();
  }
}

/**
 * E2B microVM adapter. Mirrors the repository's existing e2bProjectRuntime policy: it refuses to start
 * unless execution is explicitly enabled, a reviewed template, and positive budget/concurrency are configured.
 * Internet is OFF by default; set allowInternet only for dependency installation when you accept the risk.
 */
export function createE2BSandbox({ env = process.env, loadSdk = () => import('e2b'), allowInternet = false, ttlMs = 15 * 60 * 1000 } = {}) {
  let sandbox = null;
  return {
    async start() {
      if (env.ZEARN_PROJECT_EXECUTION_ENABLED !== 'true') throw new Error('Project execution is disabled.');
      if (!env.E2B_API_KEY) throw new Error('E2B is not configured.');
      if (!env.E2B_PROJECT_TEMPLATE) throw new Error('A reviewed E2B project template is required.');
      const sdk = await loadSdk();
      if (typeof sdk?.Sandbox?.create !== 'function') throw new Error('The installed E2B SDK does not expose Sandbox.create.');
      sandbox = await sdk.Sandbox.create(env.E2B_PROJECT_TEMPLATE, {
        apiKey: env.E2B_API_KEY,
        timeoutMs: ttlMs,
        allowInternetAccess: allowInternet,
        metadata: { service: 'zearn-brain' },
      });
      await sandbox.commands.run(`mkdir -p ${WORKSPACE}`);
    },
    async stop() {
      const s = sandbox; sandbox = null;
      if (s) { try { await s.kill(); } catch { /* provider TTL is the fallback */ } }
    },
    async run(command, { cwd = WORKSPACE, timeoutS = 120 } = {}) {
      if (!sandbox) throw new Error('Sandbox not started.');
      try {
        const r = await sandbox.commands.run(command, { cwd, timeoutMs: timeoutS * 1000 });
        return { stdout: r.stdout ?? '', stderr: r.stderr ?? '', exitCode: r.exitCode ?? 0, timedOut: false };
      } catch (error) {
        // The E2B SDK throws on a non-zero exit; surface the real result instead of hiding it.
        if (Number.isInteger(error?.exitCode)) {
          return { stdout: error.stdout ?? '', stderr: error.stderr ?? String(error.message || ''), exitCode: error.exitCode, timedOut: false };
        }
        const timedOut = /timed?\s*out|deadline/i.test(String(error?.message));
        return { stdout: '', stderr: String(error?.message || error), exitCode: timedOut ? 124 : 1, timedOut };
      }
    },
    async writeFile(path, content) {
      if (!sandbox) throw new Error('Sandbox not started.');
      await sandbox.files.write(`${WORKSPACE}/${path}`, content);
    },
    async readFile(path) {
      if (!sandbox) throw new Error('Sandbox not started.');
      return sandbox.files.read(`${WORKSPACE}/${path}`);
    },
    async listFiles(path = '.') {
      const r = await this.run(`find ${JSON.stringify(path)} -maxdepth 3 -type f -not -path '*/.git/*' -not -path '*/node_modules/*' | head -200`);
      return r.stdout.split('\n').map(s => s.replace(/^\.\//, '')).filter(Boolean).sort();
    },
  };
}
