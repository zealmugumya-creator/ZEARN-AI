/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Safe, provider-neutral runtime discovery and selection. This module never
 * makes network calls or exposes credentials; execution adapters are separate.
 */

const PROVIDERS = Object.freeze(['daytona', 'e2b', 'local', 'docker']);
const LOCAL_ISOLATION = new Set(['vm', 'microvm', 'firecracker']);

function isPrivateRuntimeHost(hostname) {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === 'localhost' || host === '::1' || host.endsWith('.internal') || host.endsWith('.local')) return true;
  const octets = host.split('.').map(Number);
  if (octets.length === 4 && octets.every(part => Number.isInteger(part) && part >= 0 && part <= 255)) {
    const [a, b] = octets;
    return a === 10 || a === 192 && b === 168 || a === 172 && b >= 16 && b <= 31;
  }
  return host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:');
}

function nonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function validLocalRuntimeUrl(value, env) {
  if (!nonEmpty(value)) return false;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash) return false;
    if (!isPrivateRuntimeHost(url.hostname)) return false;
    if (url.protocol === 'https:') return true;
    const localHost = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname);
    return localHost && env.NODE_ENV !== 'production' && url.protocol === 'http:';
  } catch {
    return false;
  }
}

function positiveNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function inspectProjectRuntimeConfig(env = process.env) {
  const isolation = String(env.ZEARN_LOCAL_RUNTIME_ISOLATION || '').trim().toLowerCase();
  const localOs = String(env.ZEARN_LOCAL_RUNTIME_OS || '').trim().toLowerCase();
  const localSupportsDocker = env.ZEARN_LOCAL_RUNTIME_SUPPORTS_DOCKER === 'true';
  const localConfigured = env.ZEARN_LOCAL_RUNTIME_ENABLED === 'true'
    && validLocalRuntimeUrl(env.ZEARN_LOCAL_RUNTIME_URL, env)
    && nonEmpty(env.ZEARN_LOCAL_RUNTIME_TOKEN)
    && LOCAL_ISOLATION.has(isolation)
    && ['linux', 'windows'].includes(localOs);
  const daytonaKeyPresent = nonEmpty(env.DAYTONA_API_KEY);
  const daytonaSnapshotPresent = nonEmpty(env.DAYTONA_PROJECT_SNAPSHOT);
  const e2bKeyPresent = nonEmpty(env.E2B_API_KEY);
  const e2bTemplatePresent = nonEmpty(env.E2B_PROJECT_TEMPLATE);
  const providers = {
    daytona: daytonaKeyPresent && daytonaSnapshotPresent,
    e2b: e2bKeyPresent && e2bTemplatePresent,
    local: localConfigured,
    docker: env.ZEARN_DOCKER_RUNTIME_ENABLED === 'true' && /^[a-z0-9][a-z0-9._\/-]*(:[A-Za-z0-9._-]+)?$/.test(String(env.ZEARN_DOCKER_RUNTIME_IMAGE || '').trim()),
  };
  const budgetUsd = positiveNumber(env.ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD);
  const concurrency = positiveNumber(env.ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY);
  const enabled = env.ZEARN_PROJECT_EXECUTION_ENABLED === 'true';
  const ready = enabled && budgetUsd !== null && concurrency !== null;
  const reasons = [];
  if (!enabled) reasons.push('Project-code execution is disabled by ZEARN_PROJECT_EXECUTION_ENABLED.');
  if (budgetUsd === null) reasons.push('A positive monthly execution budget is not configured.');
  if (concurrency === null) reasons.push('A positive project-execution concurrency limit is not configured.');
  if (daytonaKeyPresent && !daytonaSnapshotPresent) reasons.push('Daytona requires a reviewed DAYTONA_PROJECT_SNAPSHOT before it can be selected.');
  if (e2bKeyPresent && !e2bTemplatePresent) reasons.push('E2B requires a reviewed E2B_PROJECT_TEMPLATE before it can be selected.');
  if (providers.local === false && (env.ZEARN_LOCAL_RUNTIME_ENABLED === 'true' || nonEmpty(env.ZEARN_LOCAL_RUNTIME_URL))) {
    reasons.push('The local runner needs a private HTTPS URL, token, explicit enable flag, declared VM/microVM isolation, and an explicit OS capability.');
  }

  return {
    enabled: ready,
    configured: providers,
    limits: { monthlyBudgetUsd: budgetUsd, maxConcurrency: concurrency },
    localIsolation: providers.local ? isolation : null,
    localCapabilities: providers.local ? { os: localOs, supportsDocker: localSupportsDocker } : null,
    reasons,
  };
}

/**
 * Choose one compatible configured runtime. Explicit requests fail closed;
 * auto mode prefers E2B for ordinary untrusted Linux builds, Daytona when
 * Windows or nested Docker is required, and local only for local-only data.
 * No provider is contacted here.
 */
export function selectProjectRuntime({
  requestedProvider = 'auto', requirements = {}, env = process.env,
} = {}) {
  const status = inspectProjectRuntimeConfig(env);
  if (!['auto', ...PROVIDERS].includes(requestedProvider)) {
    return { ok: false, provider: null, reason: 'Unsupported project runtime provider.' };
  }
  if (!status.enabled) {
    return { ok: false, provider: null, reason: status.reasons.join(' ') || 'Project execution is disabled.' };
  }

  const os = String(requirements.os || 'linux').toLowerCase();
  const dataPolicy = String(requirements.dataPolicy || 'standard').toLowerCase();
  const needsDocker = requirements.needsDocker === true;
  if (!['linux', 'windows'].includes(os) || !['standard', 'local-only'].includes(dataPolicy)) {
    return { ok: false, provider: null, reason: 'Unsupported project runtime requirements.' };
  }
  if (dataPolicy === 'local-only' && requestedProvider !== 'auto' && requestedProvider !== 'local') {
    return { ok: false, provider: null, reason: 'Local-only data policy forbids managed runtimes.' };
  }

  const order = requestedProvider !== 'auto'
    ? [requestedProvider]
    : dataPolicy === 'local-only'
      ? ['local']
      : os === 'windows' || needsDocker
        ? ['daytona', 'e2b', 'local']
        : ['e2b', 'daytona', 'docker', 'local'];
  const compatible = order.filter(provider => status.configured[provider]
    && (provider !== 'e2b' || (os === 'linux' && !needsDocker))
    && (provider !== 'docker' || (os === 'linux' && !needsDocker && dataPolicy === 'standard'))
    && (provider !== 'local' || (status.localIsolation
      && status.localCapabilities?.os === os
      && (!needsDocker || status.localCapabilities.supportsDocker))));
  if (!compatible.length) {
    return {
      ok: false, provider: null,
      reason: 'No configured runtime satisfies this run. No fallback to the ZEARN web process is allowed.',
    };
  }
  return { ok: true, provider: compatible[0], reason: null };
}
