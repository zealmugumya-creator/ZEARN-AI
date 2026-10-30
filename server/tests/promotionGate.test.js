/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePromotion, MIN_REASON_LENGTH } from '../promotionGate.js';

const valid = {
  fact: 'MTN MoMo collections require a callback URL registered in the portal.',
  reason: 'Confirmed against the official API reference.',
  evidence: 'https://momodeveloper.mtn.com/api-documentation',
  actor: 'admin-token',
};

test('a complete promotion request is allowed', () => {
  const verdict = evaluatePromotion(valid);
  assert.equal(verdict.verdict, 'allow');
  assert.equal(verdict.ok, true);
  assert.deepEqual(verdict.errors, []);
});

test('a reason shorter than the minimum is blocked', () => {
  const verdict = evaluatePromotion({ ...valid, reason: 'ok' });
  assert.equal(verdict.verdict, 'block');
  assert.deepEqual(verdict.errors.map(e => e.code), ['too-short']);
});

test('the minimum reason length is inclusive', () => {
  const reason = 'x'.repeat(MIN_REASON_LENGTH);
  assert.equal(evaluatePromotion({ ...valid, reason }).ok, true);
});

test('missing evidence, actor or fact each block with a named field', () => {
  assert.deepEqual(evaluatePromotion({ ...valid, evidence: '  ' }).errors.map(e => e.field), ['evidence']);
  assert.deepEqual(evaluatePromotion({ ...valid, actor: '' }).errors.map(e => e.field), ['actor']);
  assert.deepEqual(evaluatePromotion({ ...valid, fact: null }).errors.map(e => e.field), ['fact']);
});

test('every failed requirement is reported, not just the first', () => {
  const verdict = evaluatePromotion({});
  assert.equal(verdict.verdict, 'block');
  assert.deepEqual(verdict.errors.map(e => e.field).sort(), ['actor', 'evidence', 'fact', 'reason']);
});
