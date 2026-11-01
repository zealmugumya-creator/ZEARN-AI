/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ═══════════════════════════════════════════════════════════════
 * ZEARN AI — Network Monitor & RootNet Integration
 * Pings devices, tracks uptime, detects outages,
 * manages RootNet mesh nodes
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 * ═══════════════════════════════════════════════════════════════
 */

import { getPool } from './db.js';

// Shared pool (fixes connection exhaustion — see db.js header).
// 'pool' kept as the local name so every pool.query(...) call
// below this line works unchanged.
const pool = getPool();

export async function setupNetworkTables() {
  try {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS network_nodes (
      id SERIAL PRIMARY KEY,
      org_id TEXT DEFAULT 'default',
      name TEXT NOT NULL,
      ip TEXT NOT NULL,
      type TEXT DEFAULT 'device',
      category TEXT DEFAULT 'other',
      status TEXT DEFAULT 'unknown',
      last_ping TIMESTAMPTZ,
      avg_latency_ms INTEGER DEFAULT 0,
      uptime_percent NUMERIC DEFAULT 0,
      ping_count INTEGER DEFAULT 0,
      fail_count INTEGER DEFAULT 0,
      metadata JSONB DEFAULT '{}',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(org_id, ip)
    );

    CREATE TABLE IF NOT EXISTS network_ping_log (
      id BIGSERIAL PRIMARY KEY,
      node_id INTEGER REFERENCES network_nodes(id) ON DELETE CASCADE,
      latency_ms INTEGER,
      success BOOLEAN,
      error TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS network_alerts (
      id SERIAL PRIMARY KEY,
      node_id INTEGER REFERENCES network_nodes(id) ON DELETE CASCADE,
      alert_type TEXT,
      message TEXT,
      severity TEXT DEFAULT 'medium',
      resolved BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      resolved_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS rootnet_nodes (
      id SERIAL PRIMARY KEY,
      node_id TEXT UNIQUE NOT NULL,
      name TEXT,
      type TEXT DEFAULT 'hub',
      location TEXT,
      lat NUMERIC,
      lng NUMERIC,
      status TEXT DEFAULT 'offline',
      lora_freq NUMERIC DEFAULT 433.0,
      mesh_peers TEXT[] DEFAULT '{}',
      last_heartbeat TIMESTAMPTZ,
      firmware_version TEXT,
      battery_percent INTEGER,
      signal_strength INTEGER,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    -- Seed known devices from the Uganda setup
    INSERT INTO network_nodes (name, ip, type, category, metadata) VALUES
      ('FiberHome HG6145F3', '192.168.1.1', 'router', 'network', '{"manufacturer":"FiberHome","role":"primary_internet"}'),
      ('Huawei HG8145V5', '192.168.100.1', 'router', 'network', '{"manufacturer":"Huawei","role":"backup_internet"}'),
      ('HP EliteBook (ZEARN Hub)', '192.168.1.100', 'computer', 'compute', '{"model":"HP EliteBook 650 G9","role":"main_hub"}'),
      ('Hikvision DS-7208 DVR', '192.168.1.64', 'dvr', 'security', '{"model":"DS-7208HGHI-M1","serial":"AG5621061","channels":8}')
    ON CONFLICT (org_id, ip) DO NOTHING;

    CREATE INDEX IF NOT EXISTS idx_ping_log_node ON network_ping_log(node_id);
    CREATE INDEX IF NOT EXISTS idx_ping_log_created ON network_ping_log(created_at);
    CREATE INDEX IF NOT EXISTS idx_net_alerts_node ON network_alerts(node_id, resolved);
  `);
    console.log('✅ Network monitor tables ready');
  } catch (e) {
    console.error('[Network] Table setup failed — node history cannot be stored:', e.message);
    throw e;
  }
}

// ── Ping device ───────────────────────────────────────────────
// Known-dangerous targets to refuse regardless of auth — this server
// runs on cloud infrastructure (Render), so "localhost"/loopback here
// means the server process itself, not the user's home network, and
// the cloud metadata IP can leak instance credentials if reachable.
const PING_BLOCKLIST = [
  /^169\.254\.169\.254$/,           // cloud metadata endpoint (AWS/GCP/Azure/Render)
  /^(127\.|0\.0\.0\.0)/,            // loopback — the server itself, not the user's LAN
  /^\[?::1\]?$/,                    // IPv6 loopback
  /^localhost$/i,
  /^metadata\.google\.internal$/i,
];

export async function pingDevice(ip, timeout = 4000) {
  const target = String(ip || '').trim();
  if (!target || PING_BLOCKLIST.some(re => re.test(target))) {
    return { success: false, ip: target, error: 'Target not allowed' };
  }
  const start = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    await fetch(`http://${ip}`, { signal: controller.signal, method: 'HEAD' })
      .catch(() => {});
    clearTimeout(timer);
    const latency = Date.now() - start;
    return { success: true, latency, ip };
  } catch {
    const latency = Date.now() - start;
    try {
      // Try HTTPS
      await fetch(`https://${ip}`, { signal: AbortSignal.timeout(timeout), method: 'HEAD' }).catch(() => {});
      return { success: true, latency: Date.now() - start, ip };
    } catch {
      return { success: false, latency, ip, error: 'Unreachable' };
    }
  }
}

// ── Ping all registered nodes ─────────────────────────────────
export async function pingAllNodes(orgId = 'default') {
  const r = await pool.query('SELECT * FROM network_nodes WHERE org_id=$1', [orgId]);
  const results = await Promise.allSettled(
    r.rows.map(async node => {
      const ping = await pingDevice(node.ip);
      const status = ping.success ? 'online' : 'offline';

      await pool.query(`
        UPDATE network_nodes SET
          status=$1, last_ping=NOW(),
          avg_latency_ms = CASE WHEN $2 THEN
            COALESCE((avg_latency_ms * ping_count + $3) / (ping_count + 1), $3)
          ELSE avg_latency_ms END,
          ping_count = ping_count + 1,
          fail_count = CASE WHEN NOT $2 THEN fail_count + 1 ELSE 0 END,
          uptime_percent = CASE WHEN ping_count > 0 THEN
            (CASE WHEN $2 THEN ping_count ELSE ping_count - fail_count END)::NUMERIC / (ping_count + 1) * 100
          ELSE CASE WHEN $2 THEN 100 ELSE 0 END END
        WHERE id=$4`,
        [status, ping.success, ping.latency, node.id]
      );

      // Log ping
      await pool.query(
        'INSERT INTO network_ping_log (node_id, latency_ms, success, error) VALUES ($1,$2,$3,$4)',
        [node.id, ping.latency, ping.success, ping.error || null]
      );

      // Alert if just went offline
      if (!ping.success && node.status === 'online') {
        await createNetworkAlert(node.id, 'DEVICE_OFFLINE',
          `${node.name} (${node.ip}) went offline`, 'high');
      }
      if (ping.success && node.status === 'offline') {
        await resolveNodeAlerts(node.id);
      }

      return { node: node.name, ip: node.ip, ...ping, status };
    })
  );
  return results.map(r => r.status === 'fulfilled' ? r.value : { error: r.reason?.message });
}

// ── Node CRUD ─────────────────────────────────────────────────
export async function addNode(orgId, name, ip, type, category, metadata = {}) {
  const r = await pool.query(
    `INSERT INTO network_nodes (org_id, name, ip, type, category, metadata)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (org_id, ip) DO UPDATE SET name=$2, type=$4, category=$5, metadata=$6
     RETURNING *`,
    [orgId, name, ip, type, category, JSON.stringify(metadata)]
  );
  return r.rows[0];
}

export async function getNodes(orgId = 'default') {
  const r = await pool.query(
    'SELECT * FROM network_nodes WHERE org_id=$1 ORDER BY category, name',
    [orgId]
  );
  return r.rows;
}

export async function removeNode(orgId, id) {
  await pool.query('DELETE FROM network_nodes WHERE org_id=$1 AND id=$2', [orgId, id]);
}

// ── Network topology ──────────────────────────────────────────
export async function getNetworkTopology(orgId = 'default') {
  const nodes = await getNodes(orgId);
  const alerts = await pool.query(
    `SELECT na.* FROM network_alerts na
     JOIN network_nodes nn ON na.node_id = nn.id
     WHERE nn.org_id=$1 AND na.resolved=FALSE`, [orgId]
  );
  const stats = {
    total: nodes.length,
    online: nodes.filter(n => n.status === 'online').length,
    offline: nodes.filter(n => n.status === 'offline').length,
    unknown: nodes.filter(n => n.status === 'unknown').length,
    avgLatency: nodes.filter(n => n.avg_latency_ms > 0)
      .reduce((a,n,_,arr) => a + n.avg_latency_ms / arr.length, 0),
    alertCount: alerts.rows.length,
  };
  return { nodes, alerts: alerts.rows, stats };
}

// ── Alerts ────────────────────────────────────────────────────
async function createNetworkAlert(nodeId, type, message, severity = 'medium') {
  await pool.query(
    'INSERT INTO network_alerts (node_id, alert_type, message, severity) VALUES ($1,$2,$3,$4)',
    [nodeId, type, message, severity]
  );
}

async function resolveNodeAlerts(nodeId) {
  await pool.query(
    "UPDATE network_alerts SET resolved=TRUE, resolved_at=NOW() WHERE node_id=$1 AND resolved=FALSE",
    [nodeId]
  );
}

export async function getNetworkAlerts(orgId = 'default') {
  const r = await pool.query(`
    SELECT na.*, nn.name as node_name, nn.ip FROM network_alerts na
    JOIN network_nodes nn ON na.node_id = nn.id
    WHERE nn.org_id=$1 AND na.resolved=FALSE
    ORDER BY na.created_at DESC LIMIT 20`, [orgId]
  );
  return r.rows;
}

// ── RootNet mesh ──────────────────────────────────────────────
export async function registerRootNetNode(nodeData) {
  const r = await pool.query(`
    INSERT INTO rootnet_nodes (node_id, name, type, location, lat, lng, lora_freq, firmware_version)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
    ON CONFLICT (node_id) DO UPDATE SET
      name=$2, status='online', last_heartbeat=NOW(),
      battery_percent=$9, signal_strength=$10
    RETURNING *`,
    [nodeData.nodeId, nodeData.name, nodeData.type, nodeData.location,
     nodeData.lat, nodeData.lng, nodeData.loraFreq || 433.0,
     nodeData.firmware, nodeData.battery, nodeData.signal]
  );
  return r.rows[0];
}

export async function getRootNetNodes() {
  const r = await pool.query(
    `SELECT * FROM rootnet_nodes ORDER BY status DESC, name`
  );
  // Mark nodes as offline if no heartbeat in 5 minutes
  await pool.query(
    `UPDATE rootnet_nodes SET status='offline'
     WHERE last_heartbeat < NOW() - INTERVAL '5 minutes' AND status='online'`
  );
  return r.rows;
}

export async function getRootNetStats() {
  const r = await pool.query(`
    SELECT
      COUNT(*) as total_nodes,
      COUNT(*) FILTER (WHERE status='online') as online_nodes,
      AVG(battery_percent) as avg_battery,
      AVG(signal_strength) as avg_signal
    FROM rootnet_nodes`
  );
  return r.rows[0];
}

// ── Ping history for sparkline ────────────────────────────────
export async function getPingHistory(nodeId, hours = 24) {
  const r = await pool.query(`
    SELECT
      date_trunc('hour', created_at) as hour,
      AVG(latency_ms) FILTER (WHERE success) as avg_latency,
      COUNT(*) FILTER (WHERE success) as up,
      COUNT(*) FILTER (WHERE NOT success) as down
    FROM network_ping_log
    WHERE node_id=$1 AND created_at > NOW() - ($2 || ' hours')::INTERVAL
    GROUP BY hour ORDER BY hour`,
    [nodeId, hours]
  );
  return r.rows;
}

export { pool as networkPool };
