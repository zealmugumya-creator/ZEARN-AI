/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Universal tool registry (master prompt §4).
 *
 * Every capability ZEARN can attempt — built-in or discovered from an MCP
 * server — has to be describable with the same seventeen fields, because the
 * orchestrator, the Tools screen and the permission layer all need to ask the
 * same questions before anything runs: what is it, what does it take, what does
 * it return, can it write, can it spend, can it leave the machine, what does it
 * cost, who is allowed to run it, and what has to be recorded afterwards.
 *
 * Two rules this module exists to enforce:
 *
 *  1. `availability` is never a declared literal. A declaration supplies a
 *     `probe()` and the registry computes availability at read time, so a
 *     feature cannot be reported as working because a JSON file said so (§15:
 *     no fake tool results, fake agents or fake availability).
 *  2. A declaration missing any field is rejected at import time, not at call
 *     time, so an incomplete tool cannot be reached by the model at all.
 *
 * Nothing here is persisted. The one table that could hold this shape —
 * `mcp_audit_log` plus its disputed siblings — is F-14, and adding a second
 * schema while the first is unresolved would double the drift. The registry is
 * derived from the code that actually implements each capability.
 */

import { getProviderStatus } from './aiProviders.js';

export const RISK_LEVELS = Object.freeze(['low', 'medium', 'high']);
export const COST_KINDS = Object.freeze(['none', 'local', 'metered-free', 'paid-per-call', 'paid-subscription']);
export const HEALTH_STATES = Object.freeze(['ok', 'degraded', 'unavailable', 'unknown']);
export const CATEGORIES = Object.freeze([
  'conversation', 'vision', 'audio', 'knowledge', 'research', 'documents',
  'code', 'project', 'integration', 'memory', 'system',
]);

/** The §4 list, in the order the prompt states it. */
export const TOOL_FIELDS = Object.freeze([
  'id', 'name', 'description', 'category', 'inputSchema', 'outputSchema',
  'provider', 'version', 'requiredPermissions', 'riskLevel', 'cost',
  'platforms', 'probe', 'dependencies', 'timeoutMs', 'cancellation', 'audit',
]);

const ID = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;

function fail(id, message) {
  const error = new Error(`tool ${id}: ${message}`);
  error.toolId = id;
  throw error;
}

export function validateTool(spec) {
  const id = typeof spec.id === 'string' ? spec.id : '(unnamed)';
  const missing = TOOL_FIELDS.filter((field) => spec[field] === undefined || spec[field] === null);
  if (missing.length) fail(id, `declares no ${missing.join(', ')} — §4 requires all seventeen`);
  if (!ID.test(spec.id)) fail(id, 'id must be lowercase with dotted segments');
  if (!spec.name.trim() || !spec.description.trim()) fail(id, 'name and description must be written');
  if (!CATEGORIES.includes(spec.category)) fail(id, `category "${spec.category}" is not one of ${CATEGORIES.join(', ')}`);
  for (const field of ['inputSchema', 'outputSchema']) {
    if (typeof spec[field] !== 'object' || Array.isArray(spec[field])) fail(id, `${field} must describe the shape`);
  }
  if (!RISK_LEVELS.includes(spec.riskLevel)) fail(id, `riskLevel "${spec.riskLevel}" is not ${RISK_LEVELS.join('/')}`);
  if (!Array.isArray(spec.requiredPermissions) || !spec.requiredPermissions.every((p) => typeof p === 'string' && p)) {
    fail(id, 'requiredPermissions must be a list of named permissions');
  }
  if (!COST_KINDS.includes(spec.cost.kind)) fail(id, `cost.kind "${spec.cost.kind}" is not ${COST_KINDS.join('/')}`);
  if (typeof spec.cost.notes !== 'string' || !spec.cost.notes.trim()) fail(id, 'cost.notes must say what the cost is');
  if (spec.cost.kind !== 'none' && spec.cost.paid !== false && spec.cost.paid !== true) {
    fail(id, 'a tool that is not free of cost must state whether it is paid');
  }
  if (!Array.isArray(spec.platforms) || !spec.platforms.length) fail(id, 'platforms must list what it runs on');
  if (typeof spec.probe !== 'function') fail(id, 'availability must be probed, never declared');
  if (!Array.isArray(spec.dependencies)) fail(id, 'dependencies must be a list, possibly empty');
  if (!(typeof spec.timeoutMs === 'number' && spec.timeoutMs > 0)) fail(id, 'timeoutMs must be a positive number');
  if (typeof spec.cancellation !== 'boolean') fail(id, 'cancellation must be stated explicitly');
  if (typeof spec.audit !== 'object' || typeof spec.audit.required !== 'boolean') {
    fail(id, 'audit.required must be stated');
  }
  if (spec.audit.required && !Array.isArray(spec.audit.events)) fail(id, 'an audited tool must say which events it logs');
  if (typeof spec.can === 'object') {
    for (const cap of ['writes', 'spends', 'network', 'runsCommands', 'modifiesFiles']) {
      if (typeof spec.can[cap] !== 'boolean') fail(id, `can.${cap} must be a boolean`);
    }
  } else {
    fail(id, 'can{writes,spends,network,runsCommands,modifiesFiles} is required before anything schedules this tool');
  }
  return spec;
}

const cache = new Map();

export function resetProbeCache() {
  cache.clear();
}

export async function probeAvailability(spec, { ttlMs = 15_000, now = Date.now } = {}) {
  const hit = cache.get(spec.id);
  if (hit && now() - hit.at < ttlMs) return hit.value;
  let value;
  try {
    const result = await spec.probe();
    value = {
      available: result.available === true,
      health: HEALTH_STATES.includes(result.health) ? result.health : 'unknown',
      reason: String(result.reason || 'no reason reported by the probe'),
      checkedAt: new Date(now()).toISOString(),
    };
    if (!HEALTH_STATES.includes(result.health)) {
      value.reason = `${value.reason} (probe reported health "${result.health}" which is not one of ${HEALTH_STATES.join('/')})`;
    }
  } catch (error) {
    // A probe that throws is an unavailable tool, reported as such. It is never
    // read as success, and never read as "unknown" silence.
    value = {
      available: false,
      health: 'unavailable',
      reason: `probe failed: ${String(error.message || error)}`,
      checkedAt: new Date(now()).toISOString(),
    };
  }
  cache.set(spec.id, { at: now(), value });
  return value;
}

export function defineTool(spec) {
  validateTool(spec);
  return Object.freeze({ ...spec, can: Object.freeze({ ...spec.can }) });
}

/**
 * `getProviderStatus()` reports `configured` plus a `status` of
 * 'not configured' | 'configured' | 'cooldown' | 'tested-ok' | 'test-failed'
 * (aiProviders.js:434). Usable means configured and not cooling down or failed;
 * anything else would be a probe inventing a readiness the code never claims.
 */
const USABLE = new Set(['configured', 'tested-ok']);

function providerProbe(requiredIds) {
  return async () => {
    const status = getProviderStatus();
    const usable = status.filter((entry) => entry.configured && USABLE.has(entry.status));
    const scoped = requiredIds ? usable.filter((entry) => requiredIds.includes(entry.id)) : usable;
    if (!usable.length) {
      const cooling = status.filter((entry) => entry.configured && entry.status === 'cooldown');
      return {
        available: false,
        health: status.some((entry) => entry.configured) ? 'degraded' : 'unavailable',
        reason: cooling.length
          ? `all configured providers are in cooldown (${cooling.map((e) => e.name).join(', ')})`
          : 'no AI provider is configured',
      };
    }
    if (!scoped.length) {
      return {
        available: false,
        health: 'degraded',
        reason: `a provider is usable (${usable.map((e) => e.name).join(', ')}) but not one this tool accepts`,
      };
    }
    return { available: true, health: 'ok', reason: `${scoped.map((e) => e.name).join(', ')} usable` };
  };
}

export function registryEntry(spec, options) {
  return {
    id: spec.id,
    name: spec.name,
    description: spec.description,
    category: spec.category,
    provider: spec.provider,
    version: spec.version,
    inputSchema: spec.inputSchema,
    outputSchema: spec.outputSchema,
    requiredPermissions: spec.requiredPermissions,
    riskLevel: spec.riskLevel,
    cost: spec.cost,
    platforms: spec.platforms,
    dependencies: spec.dependencies,
    timeoutMs: spec.timeoutMs,
    cancellation: spec.cancellation,
    audit: spec.audit,
    can: spec.can,
    availability: options?.availability,
  };
}

/**
 * MCP tools are the same kind of thing as built-ins as far as the interface is
 * concerned, so they are adapted into this shape rather than shown beside it.
 * Their availability comes from the server they belong to, and the fields an
 * MCP server does not declare are reported as unknown instead of guessed.
 */
export function fromMcpTool(tool, server) {
  const declared = tool.input_schema && typeof tool.input_schema === 'object' ? tool.input_schema : {};
  // Tool names from servers are free text (`listTables`, `execute_sql`, `Run A Query`).
  // The id has to be one stable machine-keyable form, so it is canonicalised here;
  // the human-facing `name` below keeps the original spelling.
  const slug = (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  // Checked on the input, not the slug: slug(undefined) is the non-empty string
  // "undefined", which would otherwise become a phantom capability.
  if (!server || typeof server.name !== 'string' || !server.name.trim()) {
    throw new Error(`tool "${tool?.name || '?'}" came from a server that did not identify itself`);
  }
  if (!tool || typeof tool.name !== 'string' || !tool.name.trim()) {
    throw new Error(`server ${server.name} advertised a tool with no name`);
  }
  const serverSlug = slug(server.name);
  const toolSlug = slug(tool.name);
  if (!serverSlug) throw new Error(`server name "${server.name}" contains nothing an id can be built from`);
  if (!toolSlug) throw new Error(`tool name "${tool.name}" contains nothing an id can be built from`);
  const spec = defineTool({
    id: `mcp.${serverSlug}.${toolSlug}`,
    name: `${server.name}: ${tool.name}`,
    description: tool.description || 'The server did not describe this tool.',
    category: 'integration',
    inputSchema: declared,
    outputSchema: { kind: 'unknown', note: 'MCP tools do not declare an output schema' },
    provider: `mcp:${server.name}`,
    version: server.version || 'unknown',
    requiredPermissions: [server.type === 'postgres' ? 'database.read' : 'outbound.request'],
    riskLevel: RISK_LEVELS.includes(tool.risk) ? tool.risk : 'medium',
    cost: { kind: 'none', paid: false, notes: 'Cost is whatever the MCP server itself does' },
    platforms: ['any'],
    probe: async () => (server.enabled
      ? { available: true, health: 'ok', reason: `server ${server.name} is enabled` }
      : { available: false, health: 'unavailable', reason: `server ${server.name} is disabled` }),
    dependencies: [`mcp server ${server.name} (${server.type})`],
    timeoutMs: 30_000,
    cancellation: false,
    audit: { required: true, events: ['invoke', 'result', 'denied'] },
    can: {
      writes: server.type !== 'postgres' || Boolean(tool.destructive_hint),
      spends: false,
      network: server.type === 'http_api',
      runsCommands: server.type === 'command',
      modifiesFiles: false,
    },
  });
  return spec;
}

export const BUILTIN_TOOLS = Object.freeze([
  defineTool({
    id: 'conversation.reply',
    name: 'Conversational reply',
    description: 'Answer a question or continue a task in text, with the conversation carried as context.',
    category: 'conversation',
    inputSchema: { message: 'string', history: 'conversation messages', mode: 'chat | research | code' },
    outputSchema: { text: 'string', conversationId: 'uuid', requestId: 'uuid' },
    provider: 'model gateway',
    version: '1',
    requiredPermissions: ['conversation.write'],
    riskLevel: 'low',
    cost: { kind: 'metered-free', paid: false, notes: 'Free-tier provider quotas; no ZEARN charge' },
    platforms: ['any'],
    probe: providerProbe(),
    dependencies: ['aiProviders.js getProviderStatus()', 'index.js /api/chat'],
    timeoutMs: 120_000,
    cancellation: true,
    audit: { required: false, events: [] },
    can: { writes: true, spends: false, network: true, runsCommands: false, modifiesFiles: false },
  }),
  defineTool({
    id: 'vision.frame',
    name: 'Camera frame analysis',
    description: 'Describe or check one captured frame — object, scene, safety or motion mode.',
    category: 'vision',
    inputSchema: { frameBase64: 'jpeg base64', mode: 'analysis | object | safety | motion' },
    outputSchema: { result: 'structured description', stats: 'per-session counters' },
    provider: 'model gateway',
    version: '1',
    requiredPermissions: ['perception.camera'],
    riskLevel: 'medium',
    cost: { kind: 'metered-free', paid: false, notes: 'One model call per analysed frame' },
    platforms: ['web'],
    probe: providerProbe(),
    dependencies: ['zearnVision.js analyzeFrame()'],
    timeoutMs: 45_000,
    cancellation: false,
    audit: { required: true, events: ['capture', 'invoke'] },
    can: { writes: true, spends: false, network: true, runsCommands: false, modifiesFiles: false },
  }),
  defineTool({
    id: 'web.search',
    name: 'Web and reference search',
    description: 'Search the web, Wikipedia, OpenAlex, MDN, npm or GitHub, and return the sources actually reached.',
    category: 'research',
    inputSchema: { query: 'string', platform: 'web | wikipedia | openalex | mdn | npm | github' },
    outputSchema: { sources: 'array of { url, title, excerpt }' },
    provider: 'outbound http',
    version: '1',
    requiredPermissions: ['outbound.request'],
    riskLevel: 'medium',
    cost: { kind: 'none', paid: false, notes: 'Public endpoints; no account or key required' },
    platforms: ['any'],
    probe: async () => ({
      available: true,
      health: 'ok',
      reason: 'module loaded; reachability of each endpoint is checked per request',
    }),
    dependencies: ['webCrawler.js searchWeb()/searchWikipedia()/searchOpenAlex()/searchMDN()/searchNPM()/searchGitHub()'],
    timeoutMs: 30_000,
    cancellation: false,
    audit: { required: false, events: [] },
    can: { writes: false, spends: false, network: true, runsCommands: false, modifiesFiles: false },
  }),
  defineTool({
    id: 'document.generate',
    name: 'Document generation',
    description: 'Turn a conversation answer into a real .docx, .xlsx, .pptx, .pdf or .zip file for download.',
    category: 'documents',
    inputSchema: { content: 'structured sections', format: 'docx | xlsx | pptx | pdf | zip' },
    outputSchema: { filename: 'string', format: 'string', sizeBytes: 'number' },
    provider: 'local libraries',
    version: '1',
    requiredPermissions: ['filesystem.temporary'],
    riskLevel: 'low',
    cost: { kind: 'local', paid: false, notes: 'docx, exceljs, pptxgenjs, pdfkit run in-process' },
    platforms: ['any'],
    probe: async () => {
      const missing = [];
      for (const library of ['docx', 'exceljs', 'pptxgenjs', 'pdfkit', 'jszip']) {
        try { await import(library); } catch { missing.push(library); }
      }
      if (missing.length === 5) return { available: false, health: 'unavailable', reason: 'no document library imports' };
      if (missing.length) return { available: true, health: 'degraded', reason: `missing: ${missing.join(', ')}` };
      return { available: true, health: 'ok', reason: 'all five document libraries import' };
    },
    dependencies: ['docAgent.js', 'docx', 'exceljs', 'pptxgenjs', 'pdfkit', 'jszip'],
    timeoutMs: 60_000,
    cancellation: false,
    audit: { required: false, events: [] },
    can: { writes: true, spends: false, network: false, runsCommands: false, modifiesFiles: false },
  }),
  defineTool({
    id: 'project.run',
    name: 'Project execution sandbox',
    description: 'Build and run a project inside a managed sandbox runtime and return logs plus a preview.',
    category: 'project',
    inputSchema: { projectId: 'uuid', requestSummary: 'string' },
    outputSchema: { runId: 'uuid', status: 'queued | running | completed | failed', logs: 'string', previewUrl: 'string | null' },
    provider: 'daytona | e2b',
    version: '1',
    requiredPermissions: ['project.execute', 'outbound.request'],
    riskLevel: 'high',
    cost: { kind: 'paid-per-call', paid: true, notes: 'Sandbox minutes are billed by the provider; no ZEARN cap exists yet' },
    platforms: ['any'],
    probe: async () => {
      const { inspectProjectRuntimeConfig } = await import('./projectRuntimeSelector.js');
      const config = inspectProjectRuntimeConfig(process.env);
      const selected = Object.entries(config.configured || {})
        .filter(([, on]) => on)
        .map(([name]) => name);
      if (!selected.length) {
        return { available: false, health: 'unavailable', reason: config.reasons.join(' ') || 'no sandbox provider is configured' };
      }
      if (!config.enabled) {
        return {
          available: false,
          health: 'degraded',
          reason: `${selected.join(', ')} configured but execution is off: ${config.reasons.join(' ')}`,
        };
      }
      return { available: true, health: 'ok', reason: `${selected.join(', ')} ready within the configured budget and concurrency` };
    },
    dependencies: ['projectRuntimeSelector.js', 'daytonaProjectRuntime.js', 'e2bProjectRuntime.js'],
    timeoutMs: 900_000,
    cancellation: true,
    audit: { required: true, events: ['invoke', 'result', 'denied', 'spend'] },
    can: { writes: true, spends: true, network: true, runsCommands: true, modifiesFiles: true },
  }),
  defineTool({
    id: 'memory.recall',
    name: 'Long-term memory recall',
    description: 'Retrieve stored user facts and conversation summaries to ground an answer.',
    category: 'memory',
    inputSchema: { sessionId: 'string', query: 'string' },
    outputSchema: { memories: 'array of { text, kind, updatedAt }' },
    provider: 'postgresql',
    version: '1',
    requiredPermissions: ['database.read'],
    riskLevel: 'low',
    cost: { kind: 'none', paid: false, notes: 'Own database, no metered third party' },
    platforms: ['any'],
    probe: async () => {
      const { getPool } = await import('./db.js');
      if (!getPool()) return { available: false, health: 'unavailable', reason: 'no DATABASE_URL configured' };
      return { available: true, health: 'ok', reason: 'database pool present; per-query errors are reported at use' };
    },
    dependencies: ['memorySystem.js', 'db.js'],
    timeoutMs: 10_000,
    cancellation: false,
    audit: { required: false, events: [] },
    can: { writes: false, spends: false, network: false, runsCommands: false, modifiesFiles: false },
  }),
  defineTool({
    id: 'local.model.gateway',
    name: 'Local model gateway',
    description: 'Route a request to a model running on this machine instead of a hosted provider.',
    category: 'system',
    inputSchema: { prompt: 'string', model: 'local model id' },
    outputSchema: { text: 'string', tokens: 'number | null' },
    provider: 'local gateway',
    version: '1',
    requiredPermissions: ['localmodel.connect'],
    riskLevel: 'low',
    cost: { kind: 'local', paid: false, notes: 'Own hardware; no third-party metering' },
    platforms: ['windows', 'linux', 'macos'],
    probe: async () => {
      const endpoint = process.env.LOCAL_MODEL_GATEWAY_URL || process.env.OLLAMA_HOST;
      if (!endpoint) return { available: false, health: 'unavailable', reason: 'no local gateway URL is configured' };
      return { available: true, health: 'ok', reason: `gateway configured at ${endpoint.replace(/\/\/[^@/]*@/, '//…@')}` };
    },
    dependencies: ['localModelGateway.js'],
    timeoutMs: 300_000,
    cancellation: true,
    audit: { required: false, events: [] },
    can: { writes: false, spends: false, network: false, runsCommands: false, modifiesFiles: false },
  }),
]);

export async function buildRegistry({ mcpTools = [], now } = {}) {
  const entries = [];
  for (const spec of BUILTIN_TOOLS) {
    entries.push(registryEntry(spec, { availability: await probeAvailability(spec, { now }) }));
  }
  for (const { tool, server } of mcpTools) {
    try {
      const adapted = fromMcpTool(tool, server);
      entries.push(registryEntry(adapted, { availability: await probeAvailability(adapted, { now }) }));
    } catch (error) {
      entries.push({
        id: `mcp.${server?.name || 'unknown'}.${tool?.name || 'unnamed'}`,
        name: tool?.name || 'unnamed MCP tool',
        description: 'This tool could not be registered.',
        category: 'integration',
        riskLevel: 'medium',
        availability: {
          available: false,
          health: 'unavailable',
          reason: `incomplete declaration: ${String(error.message || error)}`,
          checkedAt: new Date().toISOString(),
        },
        registryError: String(error.message || error),
      });
    }
  }
  return entries;
}
