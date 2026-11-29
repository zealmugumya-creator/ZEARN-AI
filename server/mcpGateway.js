/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ═══════════════════════════════════════════════════════════════
 * ZEARN AI — MCP (Model Context Protocol) Gateway
 * Connects ZEARN to external MCP servers: databases, file systems,
 * calendars, cloud storage, and custom tools.
 * Permission-gated execution. Creator: Mugumya Zeal, Uganda 🇺🇬
 * ═══════════════════════════════════════════════════════════════
 */

import { getPool } from './db.js';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { isPublicIp } from './urlSafety.js';
import { protectConfig, revealConfig, hasPlaintextSecrets } from './secretBox.js';
import { appendRunEvent } from './runEventStore.js';
import { assertActionAllowed } from './actionPolicy.js';

// Shared pool (fixes connection exhaustion — see db.js header).
// 'pool' kept as the local name so every pool.query(...) call
// below this line works unchanged.
const pool = getPool();

// ── Setup MCP tables ──────────────────────────────────────────
// 'unknown' until a setup attempt resolves. index.js runs every setup through
// Promise.allSettled and logs rejections, so this one has to reject too: a
// swallowed DDL error left the ✅ below claiming a readiness the database never
// granted, and every later audit write then died in an empty catch.
const schemaState = { status: 'unknown', error: '' };
const auditWriter = { attempted: 0, written: 0, failed: 0, lastError: '' };

export function mcpAuditStatus() {
  return { schema: { ...schemaState }, writer: { ...auditWriter } };
}

export async function setupMCPTables() {
  try {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS mcp_servers (
      id SERIAL PRIMARY KEY,
      session_id TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,           -- database, filesystem, calendar, cloud, custom
      config JSONB NOT NULL,        -- connection details (encrypted-ready)
      enabled BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(session_id, name)
    );

    CREATE TABLE IF NOT EXISTS mcp_permissions (
      id SERIAL PRIMARY KEY,
      session_id TEXT NOT NULL,
      server_name TEXT NOT NULL,
      tool_name TEXT NOT NULL,
      risk_level TEXT DEFAULT 'low',  -- low, medium, high
      auto_approve BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(session_id, server_name, tool_name)
    );

    CREATE TABLE IF NOT EXISTS mcp_audit_log (
      id SERIAL PRIMARY KEY,
      session_id TEXT NOT NULL,
      server_name TEXT,
      tool_name TEXT,
      input JSONB,
      output_summary TEXT,
      status TEXT,              -- success, denied, error, pending_approval
      risk_level TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS mcp_pending_approvals (
      id SERIAL PRIMARY KEY,
      session_id TEXT NOT NULL,
      server_name TEXT,
      tool_name TEXT,
      input JSONB,
      risk_level TEXT,
      status TEXT DEFAULT 'pending',  -- pending, approved, denied, expired
      created_at TIMESTAMPTZ DEFAULT NOW(),
      resolved_at TIMESTAMPTZ
    );

    CREATE INDEX IF NOT EXISTS idx_mcp_servers_session ON mcp_servers(session_id);
    CREATE INDEX IF NOT EXISTS idx_mcp_audit_session ON mcp_audit_log(session_id);
    CREATE INDEX IF NOT EXISTS idx_mcp_pending_session ON mcp_pending_approvals(session_id, status);
  `);
    schemaState.status = 'ready';
    schemaState.error = '';
    console.log('✅ MCP tables ready');
  } catch (e) {
    schemaState.status = 'failed';
    schemaState.error = e.message;
    console.error('[MCP] Table setup failed — MCP servers, permissions and the audit log are unusable until this clears:', e.message);
    throw e;
  }
}

// ── Built-in tool catalog ──────────────────────────────────────
// Each "server type" has a set of tools with JSON schemas
export const MCP_SERVER_TYPES = {

  postgres: {
    name: 'PostgreSQL Database',
    icon: '🗄',
    description: 'Connect to any PostgreSQL database to query and manage data',
    configFields: [
      { key: 'connectionString', label: 'Connection String', type: 'password', required: true,
        placeholder: 'postgresql://user:pass@host:5432/dbname' },
      { key: 'readOnly', label: 'Read-only mode', type: 'boolean', default: true },
    ],
    tools: {
      query: {
        description: 'Run a SQL SELECT query (read-only by default)',
        risk: 'low',
        schema: { sql: 'string', params: 'array (optional)' },
      },
      listTables: {
        description: 'List all tables in the database',
        risk: 'low',
        schema: {},
      },
      describeTable: {
        description: 'Get column info for a table',
        risk: 'low',
        schema: { table: 'string' },
      },
      execute: {
        description: 'Run INSERT/UPDATE/DELETE (requires approval, only if readOnly=false)',
        risk: 'high',
        schema: { sql: 'string', params: 'array (optional)' },
      },
    },
  },

  filesystem: {
    name: 'File System',
    icon: '📁',
    description: 'Read, list, and manage files in a directory you allow',
    configFields: [
      { key: 'rootPath', label: 'Allowed Root Path', type: 'text', required: true,
        placeholder: '/home/user/zearn-files' },
      { key: 'allowWrite', label: 'Allow write/delete', type: 'boolean', default: false },
    ],
    tools: {
      listFiles: {
        description: 'List files and folders in a directory',
        risk: 'medium',
        schema: { path: 'string' },
      },
      readFile: {
        description: 'Read the contents of a file',
        risk: 'medium',
        schema: { path: 'string' },
      },
      writeFile: {
        description: 'Write or overwrite a file (requires approval)',
        risk: 'high',
        schema: { path: 'string', content: 'string' },
      },
      deleteFile: {
        description: 'Delete a file (requires approval)',
        risk: 'high',
        schema: { path: 'string' },
      },
      searchFiles: {
        description: 'Search for files by name or content',
        risk: 'medium',
        schema: { query: 'string', path: 'string (optional)' },
      },
    },
  },

  calendar: {
    name: 'Calendar (Google/CalDAV)',
    icon: '📅',
    description: 'Read and manage calendar events',
    configFields: [
      { key: 'provider', label: 'Provider', type: 'select', options: ['google', 'caldav'], required: true },
      { key: 'apiKey', label: 'API Key / Token', type: 'password', required: true },
      { key: 'calendarId', label: 'Calendar ID', type: 'text', default: 'primary' },
    ],
    tools: {
      listEvents: {
        description: 'List upcoming calendar events',
        risk: 'low',
        schema: { startDate: 'string (optional)', endDate: 'string (optional)' },
      },
      createEvent: {
        description: 'Create a new calendar event (requires approval)',
        risk: 'medium',
        schema: { title: 'string', start: 'string', end: 'string', description: 'string (optional)' },
      },
      deleteEvent: {
        description: 'Delete a calendar event (requires approval)',
        risk: 'high',
        schema: { eventId: 'string' },
      },
    },
  },

  cloud_storage: {
    name: 'Cloud Storage (S3/GDrive)',
    icon: '☁',
    description: 'Access files stored in cloud storage',
    configFields: [
      { key: 'provider', label: 'Provider', type: 'select', options: ['s3', 'gdrive', 'supabase'], required: true },
      { key: 'bucket', label: 'Bucket / Folder ID', type: 'text', required: true },
      { key: 'accessKey', label: 'Access Key', type: 'password', required: true },
      { key: 'secretKey', label: 'Secret Key', type: 'password', required: true },
    ],
    tools: {
      listObjects: {
        description: 'List files in cloud storage',
        risk: 'low',
        schema: { prefix: 'string (optional)' },
      },
      getObject: {
        description: 'Download/read a file from cloud storage',
        risk: 'low',
        schema: { key: 'string' },
      },
      putObject: {
        description: 'Upload a file to cloud storage (requires approval)',
        risk: 'medium',
        schema: { key: 'string', content: 'string' },
      },
      deleteObject: {
        description: 'Delete a file from cloud storage (requires approval)',
        risk: 'high',
        schema: { key: 'string' },
      },
    },
  },

  http_api: {
    name: 'Custom HTTP API',
    icon: '🌐',
    description: 'Connect to any REST API with custom endpoints',
    configFields: [
      { key: 'baseUrl', label: 'Base URL', type: 'text', required: true, placeholder: 'https://api.example.com' },
      { key: 'authHeader', label: 'Auth Header (e.g. "Bearer xxx")', type: 'password', required: false },
    ],
    tools: {
      get: {
        // Sends the stored auth header, so a model-chosen path can reach
        // anything on the configured host. Never low-risk.
        description: 'Make a GET request to the API (requires approval)',
        risk: 'medium',
        schema: { path: 'string', params: 'object (optional)' },
      },
      post: {
        description: 'Make a POST request to the API (requires approval)',
        risk: 'medium',
        schema: { path: 'string', body: 'object' },
      },
    },
  },
};

// ── Server management ────────────────────────────────────────
/**
 * The File System tool lets the account holder name any folder on THIS server as its root, and its read
 * tools need no approval. On a hosted backend that reaches files the user must never see (including the
 * process environment). It is therefore off unless the operator deliberately sets
 * ZEARN_MCP_FILESYSTEM_ENABLED=true (for a private, single-user machine).
 */
export function filesystemToolEnabled(env = process.env) {
  return String(env.ZEARN_MCP_FILESYSTEM_ENABLED || '').trim().toLowerCase() === 'true';
}
export const FILESYSTEM_DISABLED_MESSAGE =
  'The File System tool is turned off on this server because it could reach files outside your workspace.';

export async function registerServer(sessionId, name, type, config) {
  if (!MCP_SERVER_TYPES[type]) throw new Error(`Unknown server type: ${type}`);
  if (type === 'filesystem' && !filesystemToolEnabled()) throw new Error(FILESYSTEM_DISABLED_MESSAGE);

  // Validate required config fields
  const required = MCP_SERVER_TYPES[type].configFields.filter(f => f.required);
  for (const field of required) {
    if (!config[field.key]) throw new Error(`Missing required field: ${field.label}`);
  }

  const r = await pool.query(
    `INSERT INTO mcp_servers (session_id, name, type, config)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (session_id, name) DO UPDATE SET config = $4, type = $3, enabled = TRUE
     RETURNING id`,
    [sessionId, name, type, JSON.stringify(protectConfig(config, secretConfigKeys(), process.env.ZEARN_SECRET_KEY))]
  );
  return r.rows[0];
}

/**
 * Config keys that must never leave the server. Derived from the registry
 * (every field declared type:'password'), so a newly added secret field is
 * hidden automatically instead of relying on a hand-kept denylist.
 */
export function secretConfigKeys(types = MCP_SERVER_TYPES) {
  const keys = new Set();
  for (const t of Object.values(types)) {
    for (const f of t.configFields || []) if (f.type === 'password') keys.add(f.key);
  }
  return [...keys];
}

export async function listServers(sessionId) {
  const r = await pool.query(
    `SELECT id, name, type, enabled, created_at,
            (config - $2::text[]) as config
     FROM mcp_servers WHERE session_id = $1 ORDER BY created_at DESC`,
    [sessionId, secretConfigKeys()]
  );
  return r.rows.map(row => ({
    ...row,
    typeInfo: { name: MCP_SERVER_TYPES[row.type]?.name, icon: MCP_SERVER_TYPES[row.type]?.icon },
  }));
}

export async function removeServer(sessionId, name) {
  await pool.query('DELETE FROM mcp_servers WHERE session_id=$1 AND name=$2', [sessionId, name]);
  await pool.query('DELETE FROM mcp_permissions WHERE session_id=$1 AND server_name=$2', [sessionId, name]);
}

export async function toggleServer(sessionId, name, enabled) {
  await pool.query('UPDATE mcp_servers SET enabled=$3 WHERE session_id=$1 AND name=$2', [sessionId, name, enabled]);
}

async function getServer(sessionId, name) {
  const r = await pool.query(
    'SELECT * FROM mcp_servers WHERE session_id=$1 AND name=$2 AND enabled=TRUE',
    [sessionId, name]
  );
  const row = r.rows[0];
  if (!row) return row;
  const keys = secretConfigKeys();
  const secret = process.env.ZEARN_SECRET_KEY;
  // Upgrade a legacy plaintext row in place once a key is configured.
  if (secret && hasPlaintextSecrets(row.config, keys)) {
    pool.query('UPDATE mcp_servers SET config = $3 WHERE session_id=$1 AND name=$2',
      [sessionId, name, JSON.stringify(protectConfig(row.config, keys, secret))])
      .catch(e => console.warn('[MCP] credential upgrade failed:', e.message));
  }
  return { ...row, config: revealConfig(row.config, keys, secret) };
}

// ── Permission management ────────────────────────────────────
export async function setPermission(sessionId, serverName, toolName, autoApprove) {
  const server = await getServer(sessionId, serverName);
  if (!server) throw new Error('Server not found');
  const tool = MCP_SERVER_TYPES[server.type]?.tools[toolName];
  if (!tool) throw new Error('Tool not found');

  await pool.query(
    `INSERT INTO mcp_permissions (session_id, server_name, tool_name, risk_level, auto_approve)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (session_id, server_name, tool_name) DO UPDATE SET auto_approve=$5`,
    [sessionId, serverName, toolName, tool.risk, autoApprove]
  );
}

async function isAutoApproved(sessionId, serverName, toolName, riskLevel) {
  if (riskLevel === 'low') return true; // low-risk always auto-approved
  const r = await pool.query(
    'SELECT auto_approve FROM mcp_permissions WHERE session_id=$1 AND server_name=$2 AND tool_name=$3',
    [sessionId, serverName, toolName]
  );
  return r.rows[0]?.auto_approve === true;
}

// ── Pending approvals ─────────────────────────────────────────
export async function getPendingApprovals(sessionId) {
  const r = await pool.query(
    `SELECT * FROM mcp_pending_approvals WHERE session_id=$1 AND status='pending' ORDER BY created_at DESC`,
    [sessionId]
  );
  return r.rows;
}

export async function resolveApproval(sessionId, approvalId, approved) {
  const r = await pool.query(
    `UPDATE mcp_pending_approvals SET status=$3, resolved_at=NOW()
     WHERE id=$2 AND session_id=$1 AND status='pending' RETURNING *`,
    [sessionId, approvalId, approved ? 'approved' : 'denied']
  );
  const approval = r.rows[0];
  if (!approval) return { error: 'Approval not found or already resolved' };

  if (approved) {
    // Execute the tool now that it's approved
    const result = await executeTool(
      sessionId, approval.server_name, approval.tool_name, approval.input, true
    );
    return { resolved: 'approved', result };
  }
  return { resolved: 'denied' };
}

// ── Tool execution ────────────────────────────────────────────
// includeDisabled keeps a disabled server's tools visible: the registry has to be able to
// say "declared but unavailable", which is impossible if they disappear from the list.
export async function listAvailableTools(sessionId, { includeDisabled = false } = {}) {
  const servers = await listServers(sessionId);
  const tools = [];
  for (const server of (includeDisabled ? servers : servers.filter(s => s.enabled))) {
    const typeInfo = MCP_SERVER_TYPES[server.type];
    if (!typeInfo) continue;
    if (server.type === 'filesystem' && !filesystemToolEnabled()) continue;
    for (const [toolName, tool] of Object.entries(typeInfo.tools)) {
      tools.push({
        server: server.name,
        serverType: server.type,
        serverIcon: typeInfo.icon,
        serverEnabled: Boolean(server.enabled),
        tool: toolName,
        description: tool.description,
        risk: tool.risk,
        schema: tool.schema,
      });
    }
  }
  return tools;
}

// Tools that carry a stored credential or read private data from it. When the
// same turn consumed untrusted web text, a prompt injection could drive them,
// so they require approval even if otherwise auto-approved.
export const CREDENTIAL_READ_TOOLS = new Set([
  'http_api.get', 'http_api.post',
  'postgres.query', 'postgres.listTables', 'postgres.describeTable',
]);

export async function executeTool(sessionId, serverName, toolName, input, skipApprovalCheck = false, options = {}) {
  const server = await getServer(sessionId, serverName);
  if (!server) {
    await logAudit(sessionId, serverName, toolName, input, 'error', 'Server not found', 'unknown');
    return { error: 'Server not found or disabled' };
  }

  if (server.type === 'filesystem' && !filesystemToolEnabled()) {
    await logAudit(sessionId, serverName, toolName, input, 'denied', FILESYSTEM_DISABLED_MESSAGE, 'high');
    return { error: FILESYSTEM_DISABLED_MESSAGE };
  }

  const typeInfo = MCP_SERVER_TYPES[server.type];
  const tool = typeInfo?.tools[toolName];
  if (!tool) {
    await logAudit(sessionId, serverName, toolName, input, 'error', 'Tool not found', 'unknown');
    return { error: `Tool '${toolName}' not available on ${server.type}` };
  }

  const escalated = options.untrustedTurn === true
    && CREDENTIAL_READ_TOOLS.has(`${server.type}.${toolName}`);
  const effectiveRisk = escalated ? 'high' : tool.risk;
  const taskId = randomUUID();

  try {
    await assertActionAllowed((sql, params) => pool.query(sql, params), 'mcp');
  } catch (error) {
    await Promise.all([
      logAudit(sessionId, serverName, toolName, input, 'denied', error.message, effectiveRisk),
      appendRunEvent({
        query: (sql, params) => pool.query(sql, params), taskId, ownerKey: sessionId,
        scopeType: 'mcp', scopeId: sessionId,
        type: 'tool.denied', actor: 'mcp', status: 'denied',
        metadata: { surface: 'mcp', tool: `${server.type}.${toolName}`, reasonCode: error.code || 'policy_unavailable' },
      }).catch(eventError => console.error(`[MCP] denied run event write failed for ${server.type}.${toolName}:`, eventError.message)),
    ]);
    return { error: error.message || 'Tool execution is paused by ZEARN action controls.' };
  }

  // Check approval requirement
  if (!skipApprovalCheck && effectiveRisk !== 'low') {
    const approved = await isAutoApproved(sessionId, serverName, toolName, effectiveRisk);
    if (!approved) {
      const r = await pool.query(
        `INSERT INTO mcp_pending_approvals (session_id, server_name, tool_name, input, risk_level)
         VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [sessionId, serverName, toolName, JSON.stringify(input), effectiveRisk]
      );
      await logAudit(sessionId, serverName, toolName, input, 'pending_approval', 'Awaiting user approval', effectiveRisk);
      return {
        pendingApproval: true,
        approvalId: r.rows[0].id,
        message: `This action (${toolName} on ${serverName}) requires your approval because it's ${effectiveRisk}-risk`
          + (escalated ? ' (this turn included untrusted web content)' : '') + '. Check the MCP panel to approve or deny.',
      };
    }
  }

  try {
    await appendRunEvent({
      query: (sql, params) => pool.query(sql, params), taskId, ownerKey: sessionId,
      scopeType: 'mcp', scopeId: sessionId,
      type: 'tool.started', actor: 'mcp', status: 'running',
      metadata: { surface: 'mcp', tool: `${server.type}.${toolName}` },
    });
  } catch (error) {
    console.error(`[MCP] run event write failed for ${server.type}.${toolName}; execution blocked:`, error.message);
    await logAudit(sessionId, serverName, toolName, input, 'denied', 'Run event storage unavailable', effectiveRisk);
    return { error: 'Tool execution is unavailable because secure run recording is offline.' };
  }

  // Execute based on server type
  try {
    let result;
    switch (server.type) {
      case 'postgres':   result = await execPostgres(server.config, toolName, input); break;
      case 'filesystem': result = await execFilesystem(server.config, toolName, input); break;
      case 'calendar':   result = await execCalendar(server.config, toolName, input); break;
      case 'cloud_storage': result = await execCloudStorage(server.config, toolName, input); break;
      case 'http_api':   result = await execHttpApi(server.config, toolName, input); break;
      default: result = { error: 'Unsupported server type' };
    }

    await logAudit(sessionId, serverName, toolName, input, 'success',
      JSON.stringify(result).slice(0, 200), effectiveRisk);
    await appendRunEvent({
      query: (sql, params) => pool.query(sql, params), taskId, ownerKey: sessionId,
      scopeType: 'mcp', scopeId: sessionId,
      type: result?.error ? 'tool.failed' : 'tool.completed', actor: 'mcp',
      status: result?.error ? 'failed' : 'succeeded', metadata: { surface: 'mcp', tool: `${server.type}.${toolName}` },
    }).catch(error => console.error(`[MCP] terminal run event write failed for ${server.type}.${toolName}:`, error.message));
    return result;

  } catch (e) {
    await logAudit(sessionId, serverName, toolName, input, 'error', e.message, effectiveRisk);
    await appendRunEvent({
      query: (sql, params) => pool.query(sql, params), taskId, ownerKey: sessionId,
      scopeType: 'mcp', scopeId: sessionId,
      type: 'tool.failed', actor: 'mcp', status: 'failed', metadata: { surface: 'mcp', tool: `${server.type}.${toolName}` },
    }).catch(error => console.error(`[MCP] failure run event write failed for ${server.type}.${toolName}:`, error.message));
    return { error: e.message };
  }
}

async function logAudit(sessionId, serverName, toolName, input, status, outputSummary, riskLevel) {
  auditWriter.attempted++;
  try {
    await pool.query(
      `INSERT INTO mcp_audit_log (session_id, server_name, tool_name, input, output_summary, status, risk_level)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [sessionId, serverName, toolName, JSON.stringify(input), outputSummary, status, riskLevel]
    );
    auditWriter.written++;
  } catch (e) {
    // The tool already ran. A silent catch would leave an unrecorded action
    // looking audited, so the loss is named in the log and counted for the
    // Tools screen to read.
    auditWriter.failed++;
    auditWriter.lastError = e.message;
    console.error(`[MCP] audit write FAILED for ${serverName}.${toolName} — this call left no record:`, e.message);
  }
}

export async function getAuditLog(sessionId, limit = 50) {
  const r = await pool.query(
    `SELECT * FROM mcp_audit_log WHERE session_id=$1 ORDER BY created_at DESC LIMIT $2`,
    [sessionId, limit]
  );
  return r.rows;
}

// ── Server type executors ──────────────────────────────────────

// PostgreSQL
/**
 * Resolves a stored connection string to a connection target that is safe to use from this server:
 * a postgres:// URL whose host resolves only to public addresses. We then connect to the resolved
 * address (so the name cannot be re-resolved to a private one) and verify TLS against the real name.
 */
export async function resolvePostgresTarget(connectionString, lookupHost = dnsLookup) {
  let url;
  try { url = new URL(String(connectionString || '')); } catch { throw new Error('Invalid PostgreSQL connection string'); }
  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') throw new Error('Connection string must start with postgresql://');
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Private or local database hosts are not allowed');
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookupHost(host, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => !isPublicIp(address))) {
    throw new Error('Private or reserved database addresses are not allowed');
  }
  return {
    host: addresses[0].address,
    servername: isIP(host) ? undefined : host,
    port: url.port ? Number(url.port) : 5432,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, '')) || undefined,
  };
}

/** Allows exactly one SQL statement (a trailing semicolon is fine). Understands quotes, comments and $$ strings. */
export function assertSingleStatement(sql) {
  const t = String(sql || '');
  let i = 0; let sawEnd = false;
  while (i < t.length) {
    const c = t[i]; const n = t[i + 1];
    if (c === "'" || c === '"') {
      const q = c; i++;
      while (i < t.length && !(t[i] === q && t[i + 1] !== q)) i += t[i] === q ? 2 : 1;
      i++;
    } else if (c === '-' && n === '-') { while (i < t.length && t[i] !== '\n') i++; }
    else if (c === '/' && n === '*') { const e = t.indexOf('*/', i + 2); i = e < 0 ? t.length : e + 2; }
    else if (c === '$') {
      const m = /^\$[A-Za-z_]*\$/.exec(t.slice(i));
      if (m) { const e = t.indexOf(m[0], i + m[0].length); i = e < 0 ? t.length : e + m[0].length; } else i++;
    } else if (c === ';') { sawEnd = true; i++; }
    else { if (sawEnd && !/\s/.test(c)) throw new Error('Only one SQL statement is allowed per call'); i++; }
  }
}

export async function execPostgres(config, tool, input, deps = {}) {
  const target = await resolvePostgresTarget(config.connectionString, deps.lookupHost);
  const insecureTls = String(process.env.ZEARN_MCP_POSTGRES_ALLOW_UNVERIFIED_TLS || '').trim().toLowerCase() === 'true';
  const makePool = deps.createPool || (c => new Pool(c));
  const clientPool = makePool({
    ...target,
    ssl: { rejectUnauthorized: !insecureTls, servername: target.servername },
    max: 1,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 15_000,
    idle_in_transaction_session_timeout: 15_000,
  });
  const serverReadOnly = config.readOnly !== false;

  // Every call runs in its own transaction; read-only servers get a transaction the database itself enforces.
  async function run(sql, params, readOnly = true) {
    const client = await clientPool.connect();
    try {
      await client.query(readOnly ? 'BEGIN READ ONLY' : 'BEGIN');
      const r = await client.query(sql, params);
      await client.query('COMMIT');
      return r;
    } catch (e) {
      try { await client.query('ROLLBACK'); } catch { /* connection already gone */ }
      throw e;
    } finally { client.release(); }
  }

  try {
    if (tool === 'query' || tool === 'execute') {
      const sql = input.sql || '';
      // `query` is auto-approved, so it is read-only even on a writable server; only `execute` may write.
      const readOnly = tool === 'query' || serverReadOnly;
      if (serverReadOnly && tool === 'execute') {
        throw new Error('This database is read-only. Cannot execute write operations.');
      }
      assertSingleStatement(sql);
      if (readOnly) {
        const trimmed = sql.trim().toUpperCase();
        if (!trimmed.startsWith('SELECT') && !trimmed.startsWith('WITH')) {
          throw new Error('Read-only mode: only SELECT/WITH queries allowed');
        }
      }
      const r = await run(sql, input.params || [], readOnly);
      return { rows: r.rows.slice(0, 100), rowCount: r.rowCount, fields: r.fields?.map(f => f.name) };
    }
    if (tool === 'listTables') {
      const r = await run(`
        SELECT table_name FROM information_schema.tables
        WHERE table_schema='public' ORDER BY table_name`, []);
      return { tables: r.rows.map(row => row.table_name) };
    }
    if (tool === 'describeTable') {
      const r = await run(`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns
        WHERE table_schema='public' AND table_name=$1
        ORDER BY ordinal_position`, [input.table]);
      return { columns: r.rows };
    }
    return { error: 'Unknown tool' };
  } finally {
    await clientPool.end();
  }
}

// File System (sandboxed to rootPath)
/**
 * Folders the operator allows File System servers to use, from ZEARN_MCP_FILESYSTEM_ROOTS (separated by
 * commas or the platform path delimiter). Empty means nothing is allowed, even when the tool is enabled.
 */
export function filesystemAllowedRoots(env = process.env) {
  return String(env.ZEARN_MCP_FILESYSTEM_ROOTS || '')
    .split(process.platform === 'win32' ? /[,;]/ : /[,:;]/)
    .map(x => x.trim())
    .filter(Boolean);
}

/** True when `child` is `parent` or inside it. Compares whole path segments, not string prefixes. */
export function isInsidePath(parent, child, sep = '/') {
  if (child === parent) return true;
  return child.startsWith(parent.endsWith(sep) ? parent : parent + sep);
}

export async function execFilesystem(config, tool, input) {
  if (!filesystemToolEnabled()) throw new Error(FILESYSTEM_DISABLED_MESSAGE);
  const fs = await import('fs/promises');
  const path = await import('path');

  const allowed = filesystemAllowedRoots();
  if (!allowed.length) throw new Error('File System tool has no allowed folders configured on this server (ZEARN_MCP_FILESYSTEM_ROOTS).');
  if (!config || typeof config.rootPath !== 'string' || !config.rootPath.trim()) throw new Error('File System server has no root path');

  // Resolve symlinks for the allowed folders and for this server's root, then require the root to sit inside one.
  const allowedReal = [];
  for (const a of allowed) { try { allowedReal.push(await fs.realpath(path.resolve(a))); } catch { /* missing folder: ignore */ } }
  let rootPath;
  try { rootPath = await fs.realpath(path.resolve(config.rootPath)); }
  catch { throw new Error('Root path does not exist'); }
  if (!allowedReal.some(a => isInsidePath(a, rootPath, path.sep))) {
    throw new Error('Root path is not inside a folder this server allows');
  }

  // Resolve the real location of a target (for new files, the real location of its folder) and keep it inside the root.
  async function safePath(p, { mayNotExist = false } = {}) {
    const lexical = path.resolve(rootPath, p || '.');
    if (!isInsidePath(rootPath, lexical, path.sep)) throw new Error('Path traversal denied — must stay within allowed root path');
    let real;
    try { real = await fs.realpath(lexical); }
    catch (e) {
      if (!mayNotExist || e.code !== 'ENOENT') throw e;
      real = path.join(await fs.realpath(path.dirname(lexical)), path.basename(lexical));
    }
    if (!isInsidePath(rootPath, real, path.sep)) throw new Error('Path traversal denied — must stay within allowed root path');
    return real;
  }

  if (tool === 'listFiles') {
    const dir = await safePath(input.path || '.');
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return {
      files: entries.map(e => ({
        name: e.name,
        type: e.isDirectory() ? 'directory' : 'file',
      })),
    };
  }
  if (tool === 'readFile') {
    const file = await safePath(input.path);
    const content = await fs.readFile(file, 'utf8');
    return { content: content.slice(0, 50000), truncated: content.length > 50000 };
  }
  if (tool === 'writeFile') {
    if (config.allowWrite === false) throw new Error('Write access disabled for this server');
    const file = await safePath(input.path, { mayNotExist: true });
    await fs.writeFile(file, input.content, 'utf8');
    return { success: true, path: input.path };
  }
  if (tool === 'deleteFile') {
    if (config.allowWrite === false) throw new Error('Write access disabled for this server');
    const file = await safePath(input.path);
    await fs.unlink(file);
    return { success: true, path: input.path };
  }
  if (tool === 'searchFiles') {
    const dir = await safePath(input.path || '.');
    const results = [];
    async function walk(d, depth = 0) {
      if (depth > 4 || results.length > 50) return;
      const entries = await fs.readdir(d, { withFileTypes: true });
      for (const e of entries) {
        const full = path.join(d, e.name);
        if (e.name.toLowerCase().includes(input.query.toLowerCase())) {
          results.push(path.relative(rootPath, full));
        }
        if (e.isDirectory()) await walk(full, depth + 1);
      }
    }
    await walk(dir);
    return { matches: results };
  }
  return { error: 'Unknown tool' };
}

// Calendar (Google Calendar API)
async function execCalendar(config, tool, input) {
  if (config.provider === 'google') {
    const base = 'https://www.googleapis.com/calendar/v3';
    const calId = config.calendarId || 'primary';

    if (tool === 'listEvents') {
      const params = new URLSearchParams({
        timeMin: input.startDate || new Date().toISOString(),
        timeMax: input.endDate || new Date(Date.now() + 7 * 86400000).toISOString(),
        singleEvents: 'true',
        orderBy: 'startTime',
      });
      const r = await fetch(`${base}/calendars/${calId}/events?${params}`, {
        headers: { 'Authorization': `Bearer ${config.apiKey}` },
      });
      const d = await r.json();
      return {
        events: (d.items || []).map(e => ({
          id: e.id, title: e.summary,
          start: e.start?.dateTime || e.start?.date,
          end: e.end?.dateTime || e.end?.date,
        })),
      };
    }
    if (tool === 'createEvent') {
      const r = await fetch(`${base}/calendars/${calId}/events`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: input.title,
          description: input.description || '',
          start: { dateTime: input.start },
          end: { dateTime: input.end },
        }),
      });
      const d = await r.json();
      return { created: true, eventId: d.id };
    }
    if (tool === 'deleteEvent') {
      await fetch(`${base}/calendars/${calId}/events/${input.eventId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${config.apiKey}` },
      });
      return { deleted: true };
    }
  }
  return { error: 'Unsupported calendar provider' };
}

// Cloud Storage (Supabase Storage as default — works with existing Supabase project)
async function execCloudStorage(config, tool, input) {
  if (config.provider === 'supabase') {
    const base = `${config.endpointUrl || process.env.SUPABASE_URL}/storage/v1`;
    const headers = { 'Authorization': `Bearer ${config.accessKey}` };

    if (tool === 'listObjects') {
      const r = await fetch(`${base}/object/list/${config.bucket}`, {
        method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix: input.prefix || '' }),
      });
      return { objects: await r.json() };
    }
    if (tool === 'getObject') {
      const r = await fetch(`${base}/object/${config.bucket}/${input.key}`, { headers });
      const text = await r.text();
      return { content: text.slice(0, 50000) };
    }
    if (tool === 'putObject') {
      await fetch(`${base}/object/${config.bucket}/${input.key}`, {
        method: 'POST', headers, body: input.content,
      });
      return { uploaded: true, key: input.key };
    }
    if (tool === 'deleteObject') {
      await fetch(`${base}/object/${config.bucket}/${input.key}`, { method: 'DELETE', headers });
      return { deleted: true };
    }
  }
  return { error: 'For S3/GDrive, configure http_api server type with appropriate endpoints' };
}

// Custom HTTP API
//
// URL building is security-relevant: the model chooses `path`, and the
// request carries the stored auth header. A path like `.evil.com/x`,
// `@evil.com/x` or `//evil.com/x` would otherwise be resolved against the
// configured origin and send that header to a host the user never chose.

// Percent-encoded forms of the characters that can change a URL's host.
const ENCODED_ESCAPE = /%(?:2e|2f|5c|3a|40)/i;

export function assertSafeApiPath(path) {
  if (typeof path !== 'string' || !path.length) throw new Error('http_api: path must be a non-empty string');
  if (path.length > 2048) throw new Error('http_api: path is too long');
  if (!path.startsWith('/')) throw new Error('http_api: path must start with "/"');
  if (path.startsWith('//')) throw new Error('http_api: path must not start with "//"');
  if (/[\\\s]/.test(path)) throw new Error('http_api: path must not contain backslashes or whitespace');
  if (/[:@]/.test(path)) throw new Error('http_api: path must not contain ":" or "@"');
  if (ENCODED_ESCAPE.test(path)) throw new Error('http_api: path must not contain encoded separators');
  if (/(?:^|\/)\.\.(?:\/|$)/.test(path)) throw new Error('http_api: path must not contain ".." segments');
  return path;
}

export function buildHttpApiUrl(baseUrl, rawPath, params) {
  let base;
  try { base = new URL(String(baseUrl || '')); }
  catch { throw new Error('http_api: baseUrl is not a valid absolute URL'); }
  if (base.protocol !== 'https:' && base.protocol !== 'http:') {
    throw new Error('http_api: baseUrl must be http(s)');
  }
  const path = assertSafeApiPath(rawPath);
  const url = new URL(base.origin + base.pathname.replace(/\/+$/, '') + path);
  if (url.origin !== base.origin) throw new Error('http_api: path escapes the configured host');
  if (params && typeof params === 'object') {
    const qs = new URLSearchParams(params).toString();
    if (qs) url.search = qs;
  }
  return url;
}

export async function execHttpApi(config, tool, input) {
  if (!input || typeof input !== 'object') throw new Error('http_api: input must be an object');
  const url = buildHttpApiUrl(config.baseUrl, input.path, tool === 'get' ? input.params : null);
  const headers = {};
  if (config.authHeader) headers['Authorization'] = config.authHeader;

  if (tool === 'get') {
    const r = await fetch(url.href, { headers, redirect: 'manual', signal: AbortSignal.timeout(15000) });
    const text = await r.text();
    try { return { status: r.status, data: JSON.parse(text) }; }
    catch { return { status: r.status, data: text.slice(0, 5000) }; }
  }
  if (tool === 'post') {
    const r = await fetch(url.href, {
      method: 'POST',
      redirect: 'manual',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(input.body || {}),
      signal: AbortSignal.timeout(15000),
    });
    const text = await r.text();
    try { return { status: r.status, data: JSON.parse(text) }; }
    catch { return { status: r.status, data: text.slice(0, 5000) }; }
  }
  return { error: 'Unknown tool' };
}

// ── Build tool-use context for AI ─────────────────────────────
export async function buildMCPContext(sessionId) {
  const tools = await listAvailableTools(sessionId);
  if (!tools.length) return '';

  let ctx = '\n\n[MCP TOOLS AVAILABLE — call these via mcp_tool_call format]\n';
  ctx += 'You have access to external tools. To use one, respond with:\n';
  ctx += '```mcp_tool_call\n{"server":"name","tool":"toolname","input":{...}}\n```\n\n';
  ctx += 'Available tools:\n';
  for (const t of tools) {
    ctx += `• ${t.serverIcon} ${t.server}.${t.tool} (${t.risk} risk): ${t.description}\n`;
    ctx += `  Schema: ${JSON.stringify(t.schema)}\n`;
  }
  return ctx;
}

// A model reply (or text injected into it by a web page or file) can contain
// many tool-call blocks. Cap them so one reply cannot trigger a flood of calls.
export const MAX_TOOL_CALLS_PER_REPLY = 5;

/**
 * Pure parser for ```mcp_tool_call blocks. Returns at most `max` well-formed
 * calls plus a count of what was skipped, so the caller can report it.
 */
export function extractToolCalls(aiResponse, max = MAX_TOOL_CALLS_PER_REPLY) {
  const regex = /```mcp_tool_call\s*\n([\s\S]*?)\n```/g;
  const calls = [];
  const errors = [];
  let skipped = 0;
  let match;
  while ((match = regex.exec(String(aiResponse || ''))) !== null) {
    if (calls.length + errors.length >= max) { skipped += 1; continue; }
    try {
      const call = JSON.parse(match[1]);
      if (!call || typeof call.server !== 'string' || typeof call.tool !== 'string'
        || (call.input !== undefined && (typeof call.input !== 'object' || call.input === null || Array.isArray(call.input)))) {
        errors.push({ error: 'Malformed tool call', raw: match[1].slice(0, 200) });
        continue;
      }
      calls.push({ server: call.server, tool: call.tool, input: call.input || {} });
    } catch (e) {
      errors.push({ error: e.message, raw: match[1].slice(0, 200) });
    }
  }
  return { calls, errors, skipped };
}

// Parse and execute MCP tool calls found in AI response
export async function processMCPToolCalls(sessionId, aiResponse, options = {}) {
  const { calls, errors, skipped } = extractToolCalls(aiResponse);
  const results = [...errors];
  for (const call of calls) {
    try {
      results.push({ call, result: await executeTool(sessionId, call.server, call.tool, call.input, false, options) });
    } catch (e) {
      results.push({ call, error: e.message });
    }
  }
  if (skipped > 0) results.push({ error: `${skipped} further tool call(s) ignored: limit is ${MAX_TOOL_CALLS_PER_REPLY} per reply.` });
  return results;
}

export { pool };
