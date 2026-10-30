/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — hash-chained audit ledger.
 *
 * Every promotion, rejection or rollback appends one row whose hash covers the
 * previous row's hash. Editing or deleting a row in the middle breaks every
 * later link, which `verifyChain` reports. This is tamper-evident, not
 * tamper-proof: it proves the database was not quietly rewritten, and it proves
 * nothing about the honesty of whoever wrote the first entry.
 */

import { createHash } from 'node:crypto';

export const LEDGER_ACTIONS = Object.freeze(['promote', 'reject', 'rollback']);
const GENESIS = '';

export function ledgerHash(prevHash, entry) {
  const payload = [
    prevHash || GENESIS,
    String(entry.action || ''),
    String(entry.subject || ''),
    String(entry.actor || ''),
    String(entry.reason || ''),
    String(entry.evidence || ''),
    String(entry.at || ''),
  ].join('\u0000');
  return createHash('sha256').update(payload).digest('hex');
}

/** Build a sealed entry. `prevHash` is the hash of the latest ledger row. */
export function makeLedgerEntry({ prevHash = GENESIS, action, subject, actor, reason = '', evidence = '', at = new Date().toISOString() } = {}) {
  if (!LEDGER_ACTIONS.includes(action)) throw new Error(`unknown ledger action: ${action}`);
  const entry = { action, subject: String(subject), actor: String(actor), reason: String(reason), evidence: String(evidence), at: String(at) };
  return { ...entry, prevHash: prevHash || GENESIS, hash: ledgerHash(prevHash, entry) };
}

/** Verify an ordered (oldest first) list of stored entries. */
export function verifyChain(entries = []) {
  let prev = GENESIS;
  const list = Array.isArray(entries) ? entries : [];
  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    if ((row.prev_hash || GENESIS) !== prev) return { valid: false, brokenAt: i, reason: 'previous hash mismatch' };
    const expected = ledgerHash(prev, {
      action: row.action,
      subject: row.subject,
      actor: row.actor,
      reason: row.reason,
      evidence: row.evidence,
      at: row.at instanceof Date ? row.at.toISOString() : row.at,
    });
    if (expected !== row.hash) return { valid: false, brokenAt: i, reason: 'entry hash mismatch' };
    prev = row.hash;
  }
  return { valid: true, brokenAt: null, entries: list.length };
}

export async function ensureLedgerTable(pool) {
  if (!pool) return false;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS promotion_ledger (
      id         SERIAL PRIMARY KEY,
      at         TIMESTAMPTZ NOT NULL,
      action     TEXT NOT NULL,
      subject    TEXT NOT NULL,
      actor      TEXT NOT NULL,
      reason     TEXT NOT NULL DEFAULT '',
      evidence   TEXT NOT NULL DEFAULT '',
      prev_hash  TEXT NOT NULL,
      hash       TEXT NOT NULL
    )
  `);
  return true;
}

/**
 * Append one entry, locking the table so two concurrent writers cannot fork the
 * chain from the same previous hash.
 */
export async function appendLedgerEntry(pool, input) {
  if (!pool) throw new Error('ledger requires a database pool');
  await ensureLedgerTable(pool);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(918273645)');
    const last = await client.query('SELECT hash FROM promotion_ledger ORDER BY id DESC LIMIT 1');
    const entry = makeLedgerEntry({ prevHash: last.rows[0]?.hash || GENESIS, ...input });
    const saved = await client.query(
      `INSERT INTO promotion_ledger (at, action, subject, actor, reason, evidence, prev_hash, hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, at, action, subject, actor, reason, evidence, prev_hash, hash`,
      [entry.at, entry.action, entry.subject, entry.actor, entry.reason, entry.evidence, entry.prevHash, entry.hash]
    );
    await client.query('COMMIT');
    return saved.rows[0];
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function readLedger(pool, limit = 100) {
  if (!pool) return [];
  await ensureLedgerTable(pool);
  const result = await pool.query(
    'SELECT id, at, action, subject, actor, reason, evidence, prev_hash, hash FROM promotion_ledger ORDER BY id ASC LIMIT $1',
    [Math.max(1, Math.min(1000, Number(limit) || 100))]
  );
  return result.rows;
}
