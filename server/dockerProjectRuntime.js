/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Free, local project-check runtime that uses Docker on the machine running
 * ZEARN (no paid sandbox). The container has no network, no capabilities, a
 * read-only root, limited memory/CPU/processes, and is removed afterwards.
 * Containers share the host kernel, so this is weaker than a VM sandbox: use
 * it on your own machine, not for hostile multi-user code.
 */

import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { validateProjectRuntimeFiles } from './e2bProjectRuntime.js';

const COMMANDS = new Set(['npm test', 'npm run build', 'npm run lint', 'python -m unittest']);
const MAX_RUN_SECONDS = 90;
const MAX_OUTPUT_CHARS = 12_000;
const IMAGE_RE = /^[a-z0-9][a-z0-9._\/-]*(:[A-Za-z0-9._-]+)?(@sha256:[a-f0-9]{64})?$/;
let active = 0;

function defaultRunner(args, { timeoutMs }) {
  return new Promise(resolve => {
    execFile('docker', args, { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
      resolve({
        exitCode: error ? (Number.isInteger(error.code) ? error.code : null) : 0,
        killed: Boolean(error?.killed),
        stdout: String(stdout || ''), stderr: String(stderr || ''),
        spawnError: error && !Number.isInteger(error.code) && !error.killed ? error.message : null,
      });
    });
  });
}

export function createDockerProjectRuntime({ env = process.env, runner = defaultRunner, logger = console } = {}) {
  function config() {
    if (env.ZEARN_PROJECT_EXECUTION_ENABLED !== 'true') throw new Error('Project execution is disabled.');
    if (env.ZEARN_DOCKER_RUNTIME_ENABLED !== 'true') throw new Error('The local Docker runtime is not enabled.');
    const image = String(env.ZEARN_DOCKER_RUNTIME_IMAGE || '').trim();
    if (!IMAGE_RE.test(image)) throw new Error('A valid ZEARN_DOCKER_RUNTIME_IMAGE is required (for example node:22-alpine).');
    const concurrency = Number(env.ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY);
    if (!(concurrency > 0)) throw new Error('A positive concurrency limit is required.');
    return { image, concurrencyLimit: Math.max(1, Math.floor(concurrency)) };
  }

  async function run({ files, command, timeoutSeconds = 60, signal } = {}) {
    const { image, concurrencyLimit } = config();
    const projectFiles = validateProjectRuntimeFiles(files);
    if (!COMMANDS.has(command)) throw new Error('Build command is not in the approved check list.');
    if (!Number.isInteger(timeoutSeconds) || timeoutSeconds < 1 || timeoutSeconds > MAX_RUN_SECONDS) {
      throw new Error(`Execution timeout must be between 1 and ${MAX_RUN_SECONDS} seconds.`);
    }
    if (signal?.aborted) throw new Error('Project execution was cancelled before the container started.');
    if (active >= concurrencyLimit) throw new Error('Configured project execution concurrency limit has been reached.');
    active += 1;
    const name = `zearn-check-${crypto.randomBytes(6).toString('hex')}`;
    let dir;
    try {
      dir = await mkdtemp(path.join(tmpdir(), 'zearn-docker-'));
      for (const file of projectFiles) {
        const target = path.join(dir, ...file.path.split('/'));
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, file.content, 'utf8');
      }
      const args = [
        'run', '--rm', '--name', name,
        '--network', 'none', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
        '--read-only', '--tmpfs', '/tmp:rw,size=64m', '--tmpfs', '/root:rw,size=64m',
        '--memory', '512m', '--cpus', '1', '--pids-limit', '256',
        '-v', `${dir}:/work:rw`, '-w', '/work', '-e', 'HOME=/tmp', '-e', 'CI=true',
        image, 'sh', '-c', command,
      ];
      const onAbort = () => { runner(['rm', '-f', name], { timeoutMs: 10_000 }).catch(() => {}); };
      signal?.addEventListener('abort', onAbort, { once: true });
      const result = await runner(args, { timeoutMs: timeoutSeconds * 1000 });
      signal?.removeEventListener('abort', onAbort);
      if (result.killed) {
        await runner(['rm', '-f', name], { timeoutMs: 10_000 }).catch(() => {});
        throw new Error('The check ran past its time limit and was stopped.');
      }
      if (result.spawnError) throw new Error('Docker could not be started. Is Docker installed and running?');
      if (!Number.isInteger(result.exitCode)) throw new Error('Docker returned an invalid process result.');
      const output = `${result.stdout}${result.stderr ? `\n${result.stderr}` : ''}`;
      return {
        provider: 'docker', exitCode: result.exitCode,
        output: output.slice(0, MAX_OUTPUT_CHARS), outputTruncated: output.length > MAX_OUTPUT_CHARS,
      };
    } finally {
      active -= 1;
      if (dir) await rm(dir, { recursive: true, force: true }).catch(e => logger.error('[DockerRuntime] cleanup failed', e.message));
    }
  }

  return Object.freeze({ run });
}
