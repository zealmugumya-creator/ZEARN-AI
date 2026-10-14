/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Opt-in, bounded E2B adapter for running generated project checks. Network
 * access is disabled at sandbox creation, and each sandbox is explicitly
 * killed after use (with a short provider-side TTL as a backstop).
 */

import path from 'node:path';

const WORKSPACE = '/home/user/zearn-project';
const MAX_FILES = 100;
const MAX_FILE_BYTES = 256 * 1024;
const MAX_TOTAL_BYTES = 1024 * 1024;
const MAX_OUTPUT_CHARS = 12_000;
const MAX_RUN_SECONDS = 90;
const SANDBOX_TTL_MS = 120_000;
const COMMANDS = new Set(['npm test', 'npm run build', 'npm run lint', 'python -m unittest']);
const SECRET_PATH = /(^|\/)(\.env(?:\..*)?|id_(?:rsa|ed25519)|[^/]*(?:credential|secret|private[-_]?key)[^/]*)$/i;
const SECRET_CONTENT = /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|["']?(?:api[_-]?key|access[_-]?token|client[_-]?secret|password)["']?\s*[:=]\s*["']?[^\s"']{8,})/i;
let activeExecutions = 0;

export function validateProjectRuntimeFiles(files) {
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

function commandResult(error) {
  if (!Number.isInteger(error?.exitCode)) return null;
  const stdout = typeof error.stdout === 'string' ? error.stdout : '';
  const stderr = typeof error.stderr === 'string' ? error.stderr : '';
  return { exitCode: error.exitCode, output: `${stdout}${stderr ? `\n${stderr}` : ''}` };
}

export function createE2BProjectRuntime({
  env = process.env,
  loadSdk = () => import('e2b'),
  logger = console,
} = {}) {
  if (typeof loadSdk !== 'function') throw new TypeError('An E2B SDK loader is required.');

  function config() {
    if (env.ZEARN_PROJECT_EXECUTION_ENABLED !== 'true') throw new Error('Project execution is disabled.');
    if (!env.E2B_API_KEY) throw new Error('E2B is not configured.');
    if (!env.E2B_PROJECT_TEMPLATE) throw new Error('A reviewed E2B project template is required.');
    const budget = Number(env.ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD);
    const concurrency = Number(env.ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY);
    if (!(budget > 0) || !(concurrency > 0)) throw new Error('Positive execution budget and concurrency limits are required.');
    return {
      apiKey: env.E2B_API_KEY,
      template: env.E2B_PROJECT_TEMPLATE,
      concurrencyLimit: Math.max(1, Math.floor(concurrency)),
    };
  }

  async function run({ files, command, cwd = WORKSPACE, timeoutSeconds = 60, signal } = {}) {
    const settings = config();
    const projectFiles = validateProjectRuntimeFiles(files);
    if (!COMMANDS.has(command)) throw new Error('Build command is not in the approved check list.');
    if (cwd !== WORKSPACE) throw new Error('Build working directory must be the isolated project workspace.');
    if (!Number.isInteger(timeoutSeconds) || timeoutSeconds < 1 || timeoutSeconds > MAX_RUN_SECONDS) {
      throw new Error(`Execution timeout must be between 1 and ${MAX_RUN_SECONDS} seconds.`);
    }
    if (signal?.aborted) throw new Error('Project execution was cancelled before sandbox creation.');
    if (activeExecutions >= settings.concurrencyLimit) throw new Error('Configured project execution concurrency limit has been reached.');
    activeExecutions += 1;

    const deadline = AbortSignal.timeout(SANDBOX_TTL_MS);
    const abortSignal = signal ? AbortSignal.any([deadline, signal]) : deadline;
    let sandbox;
    let primaryError;
    try {
      const sdk = await loadSdk();
      if (typeof sdk?.Sandbox?.create !== 'function') throw new Error('The installed E2B SDK does not expose Sandbox.create.');
      sandbox = await sdk.Sandbox.create(settings.template, {
        apiKey: settings.apiKey,
        timeoutMs: SANDBOX_TTL_MS,
        allowInternetAccess: false,
        network: { allowOut: [], denyOut: ['0.0.0.0/0', '::/0'], allowPublicTraffic: false },
        metadata: { service: 'zearn-project-check' },
        signal: abortSignal,
      });
      if (!sandbox || typeof sandbox.sandboxId !== 'string' || !sandbox.sandboxId
        || typeof sandbox.kill !== 'function' || typeof sandbox.files?.write !== 'function'
        || typeof sandbox.commands?.run !== 'function') {
        throw new Error('E2B returned an incomplete sandbox interface.');
      }

      for (const file of projectFiles) {
        await sandbox.files.write(`${WORKSPACE}/${file.path}`, file.content, { signal: abortSignal });
      }

      let result;
      try {
        result = await sandbox.commands.run(command, {
          cwd: WORKSPACE,
          timeoutMs: timeoutSeconds * 1000,
          signal: abortSignal,
        });
      } catch (error) {
        result = commandResult(error);
        if (!result) throw error;
      }
      if (!Number.isInteger(result?.exitCode)) {
        throw new Error('E2B returned an invalid process result.');
      }
      const output = typeof result.output === 'string'
        ? result.output
        : `${typeof result.stdout === 'string' ? result.stdout : ''}${result.stderr ? `\n${result.stderr}` : ''}`;
      return {
        provider: 'e2b',
        exitCode: result.exitCode,
        output: output.slice(0, MAX_OUTPUT_CHARS),
        outputTruncated: output.length > MAX_OUTPUT_CHARS,
        sandboxId: sandbox.sandboxId,
      };
    } catch (error) {
      primaryError = error;
      throw error;
    } finally {
      try {
        if (sandbox?.sandboxId) {
          try {
            await sandbox.kill({ signal: AbortSignal.timeout(10_000) });
          } catch (cleanupError) {
            logger.error('[ProjectRuntime] E2B cleanup failed; provider TTL remains active.', cleanupError.message);
            if (!primaryError) throw new Error('E2B sandbox could not be confirmed deleted; TTL cleanup is the fallback.');
          }
        }
      } finally {
        activeExecutions -= 1;
      }
    }
  }

  return Object.freeze({ run });
}
