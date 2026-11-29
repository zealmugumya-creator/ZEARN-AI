/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * The registry is the place where ZEARN is not allowed to guess. Two properties
 * are made mechanical here: a capability cannot be registered with a missing
 * field, and no capability can report itself available without a probe saying
 * so. Both are checked against the real declarations, not a fixture.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BUILTIN_TOOLS,
  CATEGORIES,
  COST_KINDS,
  HEALTH_STATES,
  RISK_LEVELS,
  TOOL_FIELDS,
  buildRegistry,
  defineTool,
  fromMcpTool,
  probeAvailability,
  registryEntry,
  resetProbeCache,
  validateTool,
} from '../toolRegistry.js';

const testDir = path.dirname(fileURLToPath(import.meta.url));

function fixture(overrides = {}) {
  return {
    id: 'demo.thing',
    name: 'Demo thing',
    description: 'Does a demo thing so the contract can be tested.',
    category: 'system',
    inputSchema: { input: 'string' },
    outputSchema: { output: 'string' },
    provider: 'test',
    version: '1',
    requiredPermissions: ['demo.run'],
    riskLevel: 'low',
    cost: { kind: 'none', paid: false, notes: 'Nothing is billed by this tool' },
    platforms: ['any'],
    probe: async () => ({ available: true, health: 'ok', reason: 'fixture says so' }),
    dependencies: [],
    timeoutMs: 5_000,
    cancellation: false,
    audit: { required: false, events: [] },
    can: { writes: false, spends: false, network: false, runsCommands: false, modifiesFiles: false },
    ...overrides,
  };
}

test('the seventeen fields of §4 are the contract and every built-in carries them', () => {
  assert.equal(TOOL_FIELDS.length, 17, `expected 17 fields, found ${TOOL_FIELDS.length}`);
  const ids = BUILTIN_TOOLS.map((tool) => tool.id);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  assert.ok(ids.length >= 7, `only ${ids.length} built-ins registered`);
  for (const tool of BUILTIN_TOOLS) {
    assert.deepEqual(TOOL_FIELDS.filter((field) => tool[field] === undefined), [], `${tool.id} is complete`);
    assert.ok(!('availability' in tool), `${tool.id} must not declare its own availability`);
    assert.equal(typeof tool.probe, 'function', `${tool.id} proves availability by probing`);
    assert.ok(CATEGORIES.includes(tool.category), `${tool.id} category is in the vocabulary`);
    assert.ok(RISK_LEVELS.includes(tool.riskLevel), `${tool.id} risk is in the vocabulary`);
    assert.ok(COST_KINDS.includes(tool.cost.kind), `${tool.id} cost kind is in the vocabulary`);
    assert.ok(tool.cost.notes.length > 10, `${tool.id} explains its cost in words`);
    assert.ok(tool.dependencies.length >= 1, `${tool.id} names the code it depends on`);
    assert.ok(tool.description.length > 30, `${tool.id} is written in the interface's words`);
  }
});

test('a declaration missing any single field is rejected, and says which', () => {
  for (const field of TOOL_FIELDS) {
    const spec = fixture();
    delete spec[field];
    assert.throws(() => validateTool(spec), (error) => {
      assert.match(error.message, /declares no /, `the rejection must list missing fields: ${error.message}`);
      assert.match(error.message, new RegExp(field.slice(0, 5)), `${field} must be named in the message`);
      return true;
    }, `${field} should be required`);
  }
});

test('invented vocabularies and hand-waving are refused', () => {
  assert.throws(() => validateTool(fixture({ riskLevel: 'catastrophic' })), /riskLevel/);
  assert.throws(() => validateTool(fixture({ cost: { kind: 'expensive', notes: 'costs money' } })), /cost\.kind/);
  assert.throws(() => validateTool(fixture({ category: 'magic' })), /category/);
  assert.throws(() => validateTool(fixture({ timeoutMs: 0 })), /timeoutMs/);
  assert.throws(() => validateTool(fixture({ timeoutMs: 'whenever' })), /timeoutMs/);
  assert.throws(() => validateTool(fixture({ cancellation: 'yes' })), /cancellation/);
  assert.throws(() => validateTool(fixture({ platforms: [] })), /platforms/);
  assert.throws(() => validateTool(fixture({ requiredPermissions: [''] })), /requiredPermissions/);
  assert.throws(() => validateTool(fixture({ inputSchema: 'a string' })), /inputSchema/);
  assert.throws(() => validateTool(fixture({ audit: { required: true } })), /events/);
  assert.throws(() => validateTool(fixture({ id: 'Demo_Thing' })), /lowercase/);
  assert.throws(() => validateTool(fixture({ can: { writes: true } })), /can\.spends/);
  assert.throws(() => validateTool(fixture({ can: undefined })), /can\{writes/);
  assert.throws(() => validateTool(fixture({ probe: 'always available' })), /probed, never declared/);
  assert.throws(() => validateTool(fixture({ cost: { kind: 'paid-per-call', notes: 'billed' } })), /must state whether it is paid/);
});

test('availability comes from the probe, and a probe cannot invent a health state', async () => {
  resetProbeCache();
  const calls = [];
  let clock = 1_000;
  const tool = defineTool(fixture({
    probe: async () => { calls.push(clock); return { available: true, health: 'green', reason: 'looks fine' }; },
  }));
  const first = await probeAvailability(tool, { now: () => clock });
  assert.equal(first.available, true);
  assert.equal(first.health, 'unknown', 'an unrecognised health value is reported as unknown');
  assert.match(first.reason, /green/, 'and the rejected value is quoted so the reader can see why');

  const second = await probeAvailability(tool, { now: () => clock });
  assert.deepEqual(second, first, 'within the window the probe is not re-run');
  assert.equal(calls.length, 1);

  clock = 60_000;
  await probeAvailability(tool, { now: () => clock });
  assert.equal(calls.length, 2, 'after the window the probe re-runs instead of freezing health');
});

test('a probe that throws is an unavailable tool, never a silent success', async () => {
  resetProbeCache();
  const boom = defineTool(fixture({
    id: 'demo.boom',
    probe: async () => { throw new Error('socket hung up'); },
  }));
  const result = await probeAvailability(boom);
  assert.equal(result.available, false, 'a thrown probe must not read as working');
  assert.equal(result.health, 'unavailable');
  assert.match(result.reason, /probe failed: socket hung up/);

  const forgetful = defineTool(fixture({ id: 'demo.silent', probe: async () => ({}) }));
  const vague = await probeAvailability(forgetful);
  assert.equal(vague.available, false, 'a probe that returns nothing is not available');
  assert.equal(vague.health, 'unknown', 'and it is unknown, not guessed to be down');
});

test('the registry view is safe to send to the browser', async () => {
  resetProbeCache();
  const registry = await buildRegistry({ mcpTools: [] });
  assert.equal(registry.length, BUILTIN_TOOLS.length);
  const SECRET_KEY = /^(api[_-]?key|apikey|token|password|secret|connectionstring|authorization)$/i;
  const carry = (value, at, out) => {
    for (const [key, nested] of Object.entries(value)) {
      const path = `${at}.${key}`;
      if (SECRET_KEY.test(key) && typeof nested === 'string' && nested.trim()) out.push(path);
      if (nested && typeof nested === 'object') carry(nested, path, out);
    }
    return out;
  };
  for (const entry of registry) {
    assert.ok(!('probe' in entry), `${entry.id}: the probe never leaves the server`);
    assert.equal(typeof entry.availability.available, 'boolean');
    assert.ok(HEALTH_STATES.includes(entry.availability.health), `${entry.id} health is a known state`);
    assert.ok(entry.availability.checkedAt, `${entry.id} says when it was last checked`);
    assert.deepEqual(carry(entry, entry.id, []), [], `${entry.id} carries no credential-valued field`);
    assert.ok(!/postgres(?:ql)?:\/\/[^\s"']*@/i.test(JSON.stringify(entry)),
      `${entry.id} serialised a connection string with an authority in it`);
  }
});

test('MCP tools join the same registry instead of sitting beside it', async () => {
  resetProbeCache();
  const server = { name: 'Local Postgres', type: 'postgres', enabled: true, version: '14' };
  const spec = fromMcpTool({ name: 'query', description: 'Run a SELECT', risk: 'high', destructive_hint: false }, server);
  assert.equal(spec.id, 'mcp.local_postgres.query');
  assert.equal(spec.riskLevel, 'high', 'the risk the server declared is carried through');
  assert.deepEqual(spec.requiredPermissions, ['database.read']);
  assert.equal(spec.can.network, false);
  assert.equal(spec.audit.required, true, 'every MCP invocation is auditable');
  assert.match(spec.outputSchema.note, /do not declare an output schema/);

  resetProbeCache();
  const registry = await buildRegistry({ mcpTools: [{ tool: { name: 'query' }, server }] });
  const entry = registry.find((row) => row.id === 'mcp.local_postgres.query');
  assert.ok(entry, 'the MCP tool is in the registry');
  assert.equal(entry.availability.available, true);
  assert.ok(!('probe' in entry));

  resetProbeCache();
  const off = await buildRegistry({
    mcpTools: [{ tool: { name: 'query' }, server: { ...server, enabled: false } }], now: () => 1_000,
  });
  const disabled = off.find((row) => row.id === 'mcp.local_postgres.query');
  assert.equal(disabled.availability.available, false);
  assert.match(disabled.availability.reason, /disabled/);

  const stillCached = await buildRegistry({
    mcpTools: [{ tool: { name: 'query' }, server }], now: () => 2_000,
  });
  assert.equal(stillCached.find((row) => row.id === 'mcp.local_postgres.query').availability.available, false,
    'inside the window the earlier reading is reused, so toggling a server is not reflected instantly');

  const reProbed = await buildRegistry({
    mcpTools: [{ tool: { name: 'query' }, server }], now: () => 60_000,
  });
  assert.equal(reProbed.find((row) => row.id === 'mcp.local_postgres.query').availability.available, true,
    'after the window it re-probes, so a re-enabled server stops reporting itself disabled');

  const odd = fromMcpTool({ name: 'x' }, { name: 'Odd Server', type: 'command', enabled: true });
  assert.match(odd.description, /did not describe this tool/, 'an undescribed tool says so rather than being hidden');
  assert.equal(odd.can.runsCommands, true);
  assert.equal(odd.riskLevel, 'medium', 'an undeclared risk is assumed medium, not low');

  const camel = fromMcpTool({ name: 'listTables', description: 'List tables', risk: 'low' },
    { name: 'Local Postgres', type: 'postgres', enabled: true });
  assert.equal(camel.id, 'mcp.local_postgres.listtables', 'a camelCase server tool name is canonicalised, not rejected');
  assert.equal(camel.name, 'Local Postgres: listTables', 'the display name keeps the spelling the server chose');

  const both = await buildRegistry({
    mcpTools: [
      { tool: { name: 'query', description: 'Run a SELECT', risk: 'high' }, server },
      { tool: { name: 'listTables', description: 'List tables', risk: 'low' }, server },
    ],
  });
  assert.deepEqual(both.filter((row) => row.id.startsWith('mcp.')).map((row) => row.id).sort(),
    ['mcp.local_postgres.listtables', 'mcp.local_postgres.query'],
    'every advertised tool of an enabled server is registered, none falls into the error path');
  assert.deepEqual(both.filter((row) => row.registryError), []);
});

test('an MCP tool that cannot be described is reported, not dropped', async () => {
  resetProbeCache();
  const registry = await buildRegistry({ mcpTools: [{ tool: { name: 'ghost' }, server: {} }] });
  const failed = registry.find((row) => row.registryError);
  assert.ok(failed, 'a server without a name is surfaced as a registry error');
  assert.match(failed.availability.reason, /incomplete declaration/);
  assert.match(failed.availability.reason, /did not identify itself/);
  assert.equal(failed.available, undefined);

  resetProbeCache();
  const phantom = await buildRegistry({
    mcpTools: [{ tool: { name: 'ok' }, server: { name: '###', type: 'http_api', enabled: true } }],
  });
  assert.ok(phantom.every((row) => !row.id.includes('undefined')),
    'a junk server name never becomes a phantom capability called undefined');
  assert.ok(phantom.some((row) => row.registryError), 'and it is still reported instead of vanishing');
});

test('provider-backed tools are unavailable without a provider and ok with one', async () => {
  const saved = { ...process.env };
  const scrub = () => {
    for (const key of Object.keys(process.env)) {
      if (/^(GROQ|GEMINI|MISTRAL|OPENROUTER|LOCAL_LLM|LOCAL_MODEL)/.test(key)) delete process.env[key];
    }
  };
  try {
    scrub();
    resetProbeCache();
    const registry = await buildRegistry({ mcpTools: [] });
    const reply = registry.find((row) => row.id === 'conversation.reply');
    assert.equal(reply.availability.available, false);
    assert.match(reply.availability.reason, /no AI provider is configured/);

    process.env.GROQ_API_KEY = 'test-value-not-a-secret';
    resetProbeCache();
    const withProvider = (await buildRegistry({ mcpTools: [] })).find((row) => row.id === 'conversation.reply');
    assert.equal(withProvider.availability.available, true);
    assert.equal(withProvider.availability.health, 'ok');
    assert.match(withProvider.availability.reason, /Groq/);
  } finally {
    scrub();
    Object.assign(process.env, saved);
  }
});

test('the execution sandbox is available only when gate, budget and concurrency all exist', async () => {
  const saved = { ...process.env };
  const keys = ['E2B_API_KEY', 'E2B_PROJECT_TEMPLATE', 'DAYTONA_API_KEY', 'DAYTONA_PROJECT_SNAPSHOT',
    'ZEARN_PROJECT_EXECUTION_ENABLED', 'ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD',
    'ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY'];
  try {
    for (const key of keys) delete process.env[key];
    resetProbeCache();
    const none = (await buildRegistry({ mcpTools: [] })).find((row) => row.id === 'project.run');
    assert.equal(none.availability.available, false);
    assert.equal(none.availability.health, 'unavailable');

    process.env.E2B_API_KEY = 'x';
    process.env.E2B_PROJECT_TEMPLATE = 'y';
    resetProbeCache();
    const gated = (await buildRegistry({ mcpTools: [] })).find((row) => row.id === 'project.run');
    assert.equal(gated.availability.available, false);
    assert.equal(gated.availability.health, 'degraded', 'a provider with execution off is degraded, not ok');
    assert.match(gated.availability.reason, /ZEARN_PROJECT_EXECUTION_ENABLED|budget|concurrency/i);

    process.env.ZEARN_PROJECT_EXECUTION_ENABLED = 'true';
    process.env.ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD = '10';
    process.env.ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY = '1';
    resetProbeCache();
    const ready = (await buildRegistry({ mcpTools: [] })).find((row) => row.id === 'project.run');
    assert.equal(ready.availability.available, true);
    assert.equal(ready.availability.health, 'ok');
    assert.equal(ready.cost.paid, true, 'and it still says it costs money');
    assert.match(ready.cost.notes, /billed|minutes/i);
  } finally {
    for (const key of keys) delete process.env[key];
    Object.assign(process.env, saved);
  }
});

test('the route and the Tools screen read the one registry', async () => {
  const index = await readFile(path.resolve(testDir, '../index.js'), 'utf8');
  assert.match(index, /app\.get\('\/api\/tools\/registry'/, 'the registry is reachable over HTTP');
  assert.match(index, /buildRegistry/, 'and it is built by the registry module, not re-listed in the route');
  const client = await readFile(path.resolve(testDir, '../../client/index.html'), 'utf8');
  assert.match(client, /\/api\/tools\/registry/, 'the Tools destination shows registry entries');
  // The route must not re-derive what a server advertises: two enumerations drift apart, and
  // the second one is the one the Tools screen silently stops showing.
  const route = index.slice(index.indexOf("app.get('/api/tools/registry'"), index.indexOf('// SEARCH ROUTES'));
  assert.ok(route.includes('buildRegistry'), 'the route slice was located');
  assert.match(route, /listAvailableTools\(req\.conversationOwnerKey, \{ includeDisabled: true \}\)/,
    'the gateway owns the tool enumeration and the registry asks it for disabled servers too');
  assert.doesNotMatch(route, /MCP_SERVER_TYPES/,
    'the route does not walk the type catalog itself');
  const entry = registryEntry(BUILTIN_TOOLS[0]);
  assert.ok(!('probe' in entry), 'registryEntry is the only shape the server hands out');
});

test('a disabled server is declared unavailable, not dropped from the list', async () => {
  const gateway = await readFile(path.resolve(testDir, '../mcpGateway.js'), 'utf8');
  const fn = gateway.slice(gateway.indexOf('export async function listAvailableTools'),
    gateway.indexOf('export const CREDENTIAL_READ_TOOLS'));
  assert.match(fn, /\{ includeDisabled = false \}/, 'the default keeps every existing caller unchanged');
  assert.match(fn, /includeDisabled \? servers : servers\.filter\(s => s\.enabled\)/,
    'only the opt-in widens the list');
  assert.match(fn, /serverEnabled: Boolean\(server\.enabled\)/, 'the enabled flag travels with the tool');

  const off = { name: 'Local postgres', type: 'postgres', enabled: false };
  const registry = await buildRegistry({ mcpTools: [{ tool: { name: 'query' }, server: off }] });
  const row = registry.find((r) => r.id === 'mcp.local_postgres.query');
  assert.ok(row, 'a disabled server still contributes a declaration');
  assert.equal(row.availability.available, false, 'and it reports itself as not available');
  assert.match(row.availability.reason, /disabled/, 'naming the reason a user can act on');
});
