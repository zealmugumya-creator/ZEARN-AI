/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Explicitly requested, short-lived React/Vite previews in isolated E2B
 * microVMs. Dependencies are installed with lifecycle scripts disabled, and
 * sandbox egress is limited to the public npm registry.
 */

import { randomBytes } from 'node:crypto';
import { validateProjectRuntimeFiles } from './e2bProjectRuntime.js';
import { detectProjectStack } from './projectPreviewRouting.js';
import { assertNoSecretsForHosting } from './projectSecretScan.js';

const WORKSPACE = '/home/user/zearn-project';
const PREVIEW_PORT = 4173;
const MAX_TTL_SECONDS = 600;
const INSTALL_TIMEOUT_MS = 100_000;
const BUILD_TIMEOUT_MS = 80_000;
const OUTPUT_LIMIT = 8_000;
const ALL_TRAFFIC = '0.0.0.0/0';
const sessions = new Map();
let activeStarts = 0;

function requireConfig(env) {
  if (env.ZEARN_PROJECT_PREVIEW_ENABLED !== 'true') throw new Error('Interactive project previews are disabled by the operator.');
  if (env.ZEARN_PROJECT_EXECUTION_ENABLED !== 'true') throw new Error('Isolated project execution must be enabled before previews can start.');
  if (!env.E2B_API_KEY || !env.E2B_PROJECT_PREVIEW_TEMPLATE) throw new Error('E2B preview credentials or a separate reviewed, secret-free preview template are not configured.');
  if (!(Number(env.ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD) > 0)
    || !(Number(env.ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY) > 0)) {
    throw new Error('A positive project execution budget declaration and concurrency limit are required.');
  }
  const ttlSeconds = Number(env.ZEARN_PROJECT_PREVIEW_TTL_SECONDS || 600);
  if (!Number.isInteger(ttlSeconds) || ttlSeconds < 60 || ttlSeconds > MAX_TTL_SECONDS) {
    throw new Error(`Interactive preview lifetime must be between 60 and ${MAX_TTL_SECONDS} seconds.`);
  }
  return {
    apiKey: env.E2B_API_KEY,
    template: env.E2B_PROJECT_PREVIEW_TEMPLATE,
    concurrency: Math.max(1, Math.min(3, Math.floor(Number(env.ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY)))),
    ttlMs: ttlSeconds * 1000,
  };
}

function validateViteProject(files) {
  const validated = validateProjectRuntimeFiles(files);
  const packageFile = validated.find(file => file.path === 'package.json');
  if (!packageFile) throw new Error('Interactive preview currently supports projects with a root package.json and Vite.');
  let manifest;
  try { manifest = JSON.parse(packageFile.content); } catch { throw new Error('Project package.json is not valid JSON.'); }
  const dependencies = { ...(manifest.dependencies || {}), ...(manifest.devDependencies || {}) };
  if (!Object.hasOwn(dependencies, 'vite')) {
    const stack = detectProjectStack(validated);
    const detected = stack.kind === 'vite' ? 'a Vite-managed project' : stack.kind === 'unrecognized' ? 'a layout ZEARN could not identify' : stack.label;
    throw new Error(`Interactive preview currently supports Vite projects only; ZEARN detected ${detected}${stack.evidence.length ? ` (${stack.evidence.slice(0, 2).join('; ')})` : ''}.`);
  }
  if (!validated.some(file => file.path === 'index.html')) throw new Error('Vite preview requires a root index.html file.');
  return validated;
}

function commandOutput(result) {
  return `${typeof result?.stdout === 'string' ? result.stdout : ''}${result?.stderr ? `\n${result.stderr}` : ''}`.slice(-OUTPUT_LIMIT);
}

async function stopSession(session) {
  if (!session || session.stopped) return false;
  session.stopped = true;
  clearTimeout(session.expiryTimer);
  sessions.delete(session.id);
  try { await session.sandbox.kill({ requestTimeoutMs: 10_000 }); }
  catch (error) { session.logger.error('[ProjectPreview] E2B cleanup failed; provider TTL remains active.', error?.message); }
  return true;
}

async function waitForReady(url, { fetchImpl, signal, timeoutMs = 25_000 }) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    if (signal?.aborted) throw new Error('Interactive preview startup was cancelled.');
    try {
      const response = await fetchImpl(url, { method: 'GET', signal: AbortSignal.timeout(2500), redirect: 'manual' });
      if (response.ok) return response;
      lastError = new Error(`Preview server returned HTTP ${response.status}.`);
    } catch (error) { lastError = error; }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`Preview server did not become healthy in time${lastError ? ` (${String(lastError.message).slice(0, 160)})` : ''}.`);
}

export function createE2BProjectPreview({
  env = process.env,
  loadSdk = () => import('e2b'),
  fetchImpl = globalThis.fetch,
  readinessTimeoutMs = 25_000,
  logger = console,
} = {}) {
  function inspect() {
    try {
      const config = requireConfig(env);
      return { available: true, ttlSeconds: config.ttlMs / 1000, maxConcurrency: config.concurrency, provider: 'e2b' };
    } catch (error) {
      return { available: false, ttlSeconds: null, maxConcurrency: null, provider: null, reason: String(error.message).slice(0, 300) };
    }
  }

  async function start({ files, ownerKey, projectId, signal } = {}) {
    const config = requireConfig(env);
    if (typeof ownerKey !== 'string' || !ownerKey.trim()) throw new Error('A verified project owner is required.');
    if (typeof projectId !== 'string' || !projectId.trim()) throw new Error('A saved project ID is required.');
    const projectFiles = validateViteProject(files);
    assertNoSecretsForHosting(projectFiles);
    for (const [id, session] of sessions) {
      if (session.expiresAt <= Date.now()) await stopSession(session);
      else if (session.ownerKey === ownerKey && session.projectId === projectId) {
        return { id, projectId, url: session.url, expiresAt: new Date(session.expiresAt).toISOString(), provider: 'e2b' };
      }
    }
    if (sessions.size >= 12) throw new Error('Interactive preview capacity is full. Stop another preview and retry.');
    if (sessions.size + activeStarts >= config.concurrency) throw new Error('Interactive preview concurrency limit has been reached. Stop another preview and retry.');
    if (signal?.aborted) throw new Error('Interactive preview was cancelled before sandbox creation.');
    activeStarts += 1;
    let sandbox;
    try {
      const sdk = await loadSdk();
      if (typeof sdk?.Sandbox?.create !== 'function') throw new Error('The installed E2B SDK does not expose Sandbox.create.');
      sandbox = await sdk.Sandbox.create(config.template, {
        apiKey: config.apiKey,
        timeoutMs: config.ttlMs,
        allowInternetAccess: false,
        network: {
          allowOut: ['registry.npmjs.org'],
          denyOut: [ALL_TRAFFIC, '::/0'],
          allowPublicTraffic: true,
        },
        metadata: { service: 'zearn-project-preview', project: projectId.slice(0, 64) },
        signal,
      });
      if (!sandbox || typeof sandbox.sandboxId !== 'string' || !sandbox.sandboxId
        || typeof sandbox.kill !== 'function' || typeof sandbox.files?.write !== 'function'
        || typeof sandbox.commands?.run !== 'function' || typeof sandbox.getHost !== 'function') {
        throw new Error('E2B returned an incomplete project-preview sandbox.');
      }
      for (const file of projectFiles) await sandbox.files.write(`${WORKSPACE}/${file.path}`, file.content, { signal });

      const install = await sandbox.commands.run(
        'npm install --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org',
        { cwd: WORKSPACE, timeoutMs: INSTALL_TIMEOUT_MS, signal },
      );
      if (install?.exitCode !== 0) throw new Error(`Dependency installation failed: ${commandOutput(install) || `exit ${install?.exitCode}`}`);
      const build = await sandbox.commands.run('./node_modules/.bin/vite build --base=/', {
        cwd: WORKSPACE, timeoutMs: BUILD_TIMEOUT_MS, signal,
      });
      if (build?.exitCode !== 0) throw new Error(`Vite production build failed: ${commandOutput(build) || `exit ${build?.exitCode}`}`);

      await sandbox.commands.run(`./node_modules/.bin/vite preview --host 0.0.0.0 --port ${PREVIEW_PORT} --strictPort`, {
        cwd: WORKSPACE, background: true, timeoutMs: config.ttlMs, signal,
      });
      const url = sandbox.getHost(PREVIEW_PORT);
      let parsedUrl;
      try { parsedUrl = new URL(url); } catch { throw new Error('E2B returned an invalid preview URL.'); }
      if (parsedUrl.protocol !== 'https:' || !parsedUrl.hostname.endsWith('.e2b.app')) {
        throw new Error('E2B returned an unexpected preview host; refusing to publish it.');
      }
      await waitForReady(url, { fetchImpl, signal, timeoutMs: readinessTimeoutMs });
      const id = `eprev_${randomBytes(20).toString('hex')}`;
      const session = {
        id, ownerKey, projectId, sandbox, url, logger,
        createdAt: Date.now(), expiresAt: Date.now() + config.ttlMs, stopped: false,
      };
      session.expiryTimer = setTimeout(() => { void stopSession(session); }, config.ttlMs);
      session.expiryTimer.unref?.();
      sessions.set(id, session);
      return { id, projectId, url, expiresAt: new Date(session.expiresAt).toISOString(), provider: 'e2b' };
    } catch (error) {
      if (sandbox?.sandboxId) {
        try { await sandbox.kill({ requestTimeoutMs: 10_000 }); }
        catch (cleanupError) { logger.error('[ProjectPreview] failed-start cleanup failed; provider TTL remains active.', cleanupError?.message); }
      }
      throw error;
    } finally {
      activeStarts -= 1;
    }
  }

  async function stop({ id, ownerKey } = {}) {
    const session = sessions.get(id);
    if (!session || session.ownerKey !== ownerKey) return false;
    return stopSession(session);
  }

  return Object.freeze({ start, stop, inspect });
}

export function clearE2BProjectPreviewsForTest() {
  for (const session of sessions.values()) clearTimeout(session.expiryTimer);
  sessions.clear();
  activeStarts = 0;
}
