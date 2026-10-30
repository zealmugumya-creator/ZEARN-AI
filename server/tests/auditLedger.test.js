/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { makeLedgerEntry, verifyChain, ledgerHash } from '../auditLedger.js';

const row = (entry, id) => ({
  id,
  at: entry.at,
  action: entry.action,
  subject: entry.subject,
  actor: entry.actor,
  reason: entry.reason,
  evidence: entry.evidence,
  prev_hash: entry.prevHash,
  hash: entry.hash,
});

function chain(n = 3) {
  const rows = [];
  let prev = '';
  for (let i = 0; i < n; i++) {
    const entry = makeLedgerEntry({
      prevHash: prev,
      action: 'promote',
      subject: `knowledge:${i + 1}`,
      actor: 'admin-token',
      reason: 'verified against source',
      evidence: `https://example.org/${i + 1}`,
      at: `2026-10-30T00:0${i}:00.000Z`,
    });
    rows.push(row(entry, i + 1));
    prev = entry.hash;
  }
  return rows;
}

test('the same entry always hashes the same way', () => {
  const input = { action: 'promote', subject: 'knowledge:1', actor: 'a', reason: 'r', evidence: 'e', at: '2026-10-30T00:00:00.000Z' };
  assert.equal(ledgerHash('', input), ledgerHash('', input));
  assert.match(ledgerHash('', input), /^[a-f0-9]{64}$/);
});

test('a chain built forward verifies', () => {
  const result = verifyChain(chain(4));
  assert.equal(result.valid, true);
  assert.equal(result.entries, 4);
});

test('editing a stored entry breaks verification at that entry', () => {
  const rows = chain(3);
  rows[1].reason = 'quietly rewritten';
  const result = verifyChain(rows);
  assert.equal(result.valid, false);
  assert.equal(result.brokenAt, 1);
});

test('deleting an entry breaks the link to the next one', () => {
  const rows = chain(3);
  rows.splice(1, 1);
  const result = verifyChain(rows);
  assert.equal(result.valid, false);
  assert.equal(result.brokenAt, 1);
  assert.equal(result.reason, 'previous hash mismatch');
});

test('an empty ledger is a valid empty chain', () => {
  assert.deepEqual(verifyChain([]), { valid: true, brokenAt: null, entries: 0 });
});

test('an unknown action is rejected instead of being hashed', () => {
  assert.throws(() => makeLedgerEntry({ action: 'delete-everything', subject: 's', actor: 'a' }), /unknown ledger action/);
});
