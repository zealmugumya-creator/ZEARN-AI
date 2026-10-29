/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN AI — Shared Database Module (db.js)
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 *
 * FIX: Previously index.js and knowledgeLoader.js each created their
 * own pg.Pool. On Render free tier (max 10 DB connections) this caused
 * connection exhaustion. Now ONE pool is shared across all modules.
 *
 * Usage:
 *   import { pool, query, withTransaction } from './db.js';
 */

import pg from 'pg';

const { Pool } = pg;

// ── Single shared pool ────────────────────────────────────────
let _pool = null;

export function getPool() {
  if (_pool) return _pool;

  if (!process.env.DATABASE_URL) {
    console.warn('[db] No DATABASE_URL — running without PostgreSQL');
    return null;
  }

  // SSL only for remote/hosted databases — local Postgres (CI, dev) has no SSL
  const url = process.env.DATABASE_URL;
  const isLocal = /localhost|127\.0\.0\.1|@postgres[:/]/.test(url);
  _pool = new Pool({
    connectionString: url,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 8,                    // Leave 2 connections headroom on free tier
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

  _pool.on('error', (err) => {
    console.error('[db] Pool error:', err.message);
  });

  _pool.on('connect', () => {
    console.log('[db] New connection established');
  });

  console.log('[db] PostgreSQL pool created (max=8)');
  return _pool;
}

// Convenience wrapper — handles null pool gracefully
export async function query(sql, params = []) {
  const pool = getPool();
  if (!pool) throw new Error('Database not configured (DATABASE_URL missing)');
  return pool.query(sql, params);
}

// Transaction helper
export async function withTransaction(fn) {
  const pool = getPool();
  if (!pool) throw new Error('Database not configured');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Health check — returns true if DB is reachable
export async function healthCheck() {
  try {
    await query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

// Graceful shutdown
export async function closePool() {
  if (_pool) {
    await _pool.end();
    _pool = null;
    console.log('[db] Pool closed');
  }
}

// Export pool directly for legacy compatibility
export const pool = new Proxy({}, {
  get(_, prop) {
    const p = getPool();
    if (!p) throw new Error('Database not configured');
    return typeof p[prop] === 'function' ? p[prop].bind(p) : p[prop];
  }
});
