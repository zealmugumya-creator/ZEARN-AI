/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Lightweight semantic checks for ZEARN's generated, non-person vision fixture.
 * This is a regression signal, not a substitute for human/model-quality review.
 */

const SYNTHETIC_ICON_EXPECTATIONS = Object.freeze({
  required: Object.freeze([
    Object.freeze({ label: 'red color', terms: Object.freeze(['red']) }),
    Object.freeze({ label: 'circular shape', terms: Object.freeze(['circle', 'circular', 'round']) }),
  ]),
  unsupported: Object.freeze([
    'apple', 'person', 'man', 'woman', 'child', 'face', 'bed', 'fan', 'pillow', 'room', 'furniture', 'wooden',
  ]),
});

function words(text) {
  return new Set(String(text || '').toLowerCase().match(/[a-z0-9]+/g) || []);
}

export function evaluateSyntheticVisionAnswer(answer) {
  const tokens = words(answer);
  const required = SYNTHETIC_ICON_EXPECTATIONS.required.map(({ label, terms }) => ({
    label,
    passed: terms.some(term => tokens.has(term)),
  }));
  const unsupportedClaims = SYNTHETIC_ICON_EXPECTATIONS.unsupported.filter(term => tokens.has(term));
  const nonEmpty = typeof answer === 'string' && answer.trim().length > 0;
  const passed = nonEmpty && required.every(check => check.passed) && unsupportedClaims.length === 0;
  return {
    passed,
    checks: { nonEmpty, required, unsupportedClaims },
    limitation: 'Keyword-based synthetic-fixture regression only; it does not establish general vision accuracy.',
  };
}
