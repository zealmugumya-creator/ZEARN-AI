/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Minimal, fail-closed Daytona adapter for bounded project checks. This module
 * is not invoked by the web process unless an execution worker explicitly
 * calls it; it never forwards ZEARN credentials or arbitrary shell commands.
 */

import { randomUUID } from 'node:crypto';
import path from 'node:path';

const API_BASE = 'https://app.daytona.io/api';
const DEFAULT_TOOLBOX_BASE = 'https://proxy.app.daytona.io/toolbox';
const WORKSPACE = '/home/daytona/workspace';
const MAX_FILES = 100;
const MAX_FILE_BYTES = 256 * 1024;
const MAX_TOTAL_BYTES = 1024 * 1024;
const MAX_OUTPUT_CHARS = 12_000;
const MAX_RUN_SECONDS = 90;
const COMMANDS = new Set(['npm test', 'npm run build', 'npm run lint', 'python -m unittest']);
const SECRET_PATH = /(^|\/)(\.env(?:\..*)?|id_(?:rsa|ed25519)|[^/]*(?:credential|secret|private[-_]?key)[^/]*)$/i;
const SECRET_CONTENT = /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|["']?(?:api[_-]?key|access[_-]?token|client[_-]?secret|password)["']?\s*[:=]\s*["']?[^\s"']{8,})/i;
let activeExecutions = 0;

function validateFiles(files) {
  if (!Array.isArray(files) || files.length < 1 || files.length > MAX_FILES) {
    throw new Error(`Project must contain between 1 and ${MAX_FILES} files.`);
  }
  let totalBytes = 0;
  const normalized = files.map(file => {
    if (!file || typeof file !== 'object' || typeof file.path !== 'string' || typeof file.content !== 'string') {
      throw new Error('Only explicitly supplied UTF-8 text project files are supported.');
    }
    const filePath = file.path.replaceAll('\\', '/');
    const normalizedPath = path.posix.normalize(filePath);
    if (!filePath || filePath.startsWith('/') || normalizedPath === '..' || normalizedPath.startsWith('../')
      || normalizedPath !== filePath || filePath.split('/').some(part => part.startsWith('.git'))) {
      throw new Error('Project contains an unsafe file path.');
    }
    if (SECRET_PATH.test(filePath) || SECRET_CONTENT.test(file.content)) {
      throw new Error('Project files appear to contain credentials; remove them before a hosted build.');
    }
    const bytes = Buffer.byteLength(file.content, 'utf8');
    if (bytes > MAX_FILE_BYTES) throw new Error(`Project file exceeds ${MAX_FILE_BYTES} bytes.`);
    totalBytes += bytes;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error(`Project exceeds ${MAX_TOTAL_BYTES} total bytes.`);
    return { path: normalizedPath, content: file.content };
  });
  if (new Set(normalized.map(file => file.path)).size !== normalized.length) {
    throw new Error('Project contains duplicate file paths.');
  }
  return normalized;
}

function toolboxBase(sandbox, env) {
  const candidate = sandbox.toolboxProxyUrl || DEFAULT_TOOLBOX_BASE;
  let url;
  try { url = new URL(candidate); } catch { throw new Error('Daytona returned an invalid Toolbox URL.'); }
  const allowedHost = env.DAYTONA_TOOLBOX_HOST || 'proxy.app.daytona.io';
  if (url.protocol !== 'https:' || url.hostname !== allowedHost || url.username || url.password || url.search || url.hash) {
    throw new Error('Daytona Toolbox URL is outside the configured trusted host.');
  }
  return `${url.origin}${url.pathname.replace(/\/$/, '')}/${encodeURIComponent(sandbox.id)}`;
}

async function request(fetchImpl, url, options = {}, timeoutMs = 12_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const signal = options.signal ? AbortSignal.any([controller.signal, options.signal]) : controller.signal;
    const { signal: _callerSignal, ...requestOptions } = options;
    const response = await fetchImpl(url, { ...requestOptions, signal });
    if (!response.ok) throw new Error(`Daytona request failed (${response.status}).`);
    return response.status === 204 ? null : response.json();
  } finally {
    clearTimeout(timer);
  }
}

export function createDaytonaProjectRuntime({ env = process.env, fetchImpl = globalThis.fetch, logger = console } = {}) {
  if (typeof fetchImpl !== 'function') throw new TypeError('A fetch implementation is required.');

  function config() {
    if (env.ZEARN_PROJECT_EXECUTION_ENABLED !== 'true') throw new Error('Project execution is disabled.');
    if (!env.DAYTONA_API_KEY) throw new Error('Daytona is not configured.');
    if (!env.DAYTONA_PROJECT_SNAPSHOT) throw new Error('A reviewed Daytona Linux VM snapshot is required.');
    const budget = Number(env.ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD);
    const concurrency = Number(env.ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY);
    if (!(budget > 0) || !(concurrency > 0)) throw new Error('Positive execution budget and concurrency limits are required.');
    const apiBase = env.DAYTONA_API_URL || API_BASE;
    let parsed;
    try { parsed = new URL(apiBase); } catch { throw new Error('Daytona API URL is invalid.'); }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'app.daytona.io' || parsed.username || parsed.password) {
      throw new Error('Daytona API URL must use the official HTTPS endpoint.');
    }
    return {
      apiBase: parsed.origin + parsed.pathname.replace(/\/$/, ''),
      apiKey: env.DAYTONA_API_KEY,
      concurrencyLimit: Math.max(1, Math.floor(concurrency)),
    };
  }

  async function run({ files, command, cwd = WORKSPACE, timeoutSeconds = 60, signal } = {}) {
    const settings = config();
    const projectFiles = validateFiles(files);
    if (!COMMANDS.has(command)) throw new Error('Build command is not in the approved check list.');
    if (cwd !== WORKSPACE) throw new Error('Build working directory must be the isolated project workspace.');
    if (!Number.isInteger(timeoutSeconds) || timeoutSeconds < 1 || timeoutSeconds > MAX_RUN_SECONDS) {
      throw new Error(`Execution timeout must be between 1 and ${MAX_RUN_SECONDS} seconds.`);
    }
    if (activeExecutions >= settings.concurrencyLimit) {
      throw new Error('Configured project execution concurrency limit has been reached.');
    }
    activeExecutions += 1;

    const runDeadline = AbortSignal.timeout(120_000);
    const abortSignal = signal ? AbortSignal.any([runDeadline, signal]) : runDeadline;
    const headers = { authorization: `Bearer ${settings.apiKey}`, 'content-type': 'application/json' };
    let sandbox;
    let primaryError;
    try {
      sandbox = await request(fetchImpl, `${settings.apiBase}/sandbox`, {
        method: 'POST', headers,
        body: JSON.stringify({
          name: `zearn-${randomUUID()}`,
          snapshot: env.DAYTONA_PROJECT_SNAPSHOT,
          sandboxClass: 'linux-vm',
          cpu: 1,
          memory: 2,
          disk: 5,
          public: false,
          networkBlockAll: true,
          autoDeleteInterval: 1,
          ttlMinutes: 30,
          queueTimeout: 2,
        }),
        signal: abortSignal,
      }, 30_000);
      if (!sandbox || typeof sandbox.id !== 'string' || !sandbox.id || sandbox.public === true) {
        throw new Error('Daytona did not return a private sandbox identifier.');
      }
      const base = toolboxBase(sandbox, env);
      for (const file of projectFiles) {
        const url = new URL(`${base}/files/upload-v2`);
        url.searchParams.set('path', `${WORKSPACE}/${file.path}`);
        await request(fetchImpl, url, {
          method: 'POST',
          headers: { 'content-type': 'application/octet-stream' },
          body: Buffer.from(file.content, 'utf8'),
          signal: abortSignal,
        });
      }
      const result = await request(fetchImpl, `${base}/process/execute`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ command, cwd, timeout: timeoutSeconds }),
        signal: abortSignal,
      }, (timeoutSeconds + 5) * 1000);
      if (!result || !Number.isInteger(result.exitCode) || typeof result.result !== 'string') {
        throw new Error('Daytona returned an invalid process result.');
      }
      return {
        provider: 'daytona',
        exitCode: result.exitCode,
        output: result.result.slice(0, MAX_OUTPUT_CHARS),
        outputTruncated: result.result.length > MAX_OUTPUT_CHARS,
        sandboxId: sandbox.id,
      };
    } catch (error) {
      primaryError = error;
      throw error;
    } finally {
      try {
        if (sandbox?.id) {
          try {
            await request(fetchImpl, `${settings.apiBase}/sandbox/${encodeURIComponent(sandbox.id)}`, {
              method: 'DELETE', headers,
            }, 12_000);
          } catch (cleanupError) {
            logger.error('[ProjectRuntime] Daytona cleanup failed; provider TTL remains active.', cleanupError.message);
            if (!primaryError) throw new Error('Daytona sandbox could not be confirmed deleted; TTL cleanup is the fallback.');
          }
        }
      } finally {
        activeExecutions -= 1;
      }
    }
  }

  return Object.freeze({ run });
}
