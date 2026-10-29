/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  effectiveSecuritySeverity,
  isHighConfidenceSecurityEvent,
  isSessionUserAgentChanged,
} from '../securitySignals.js';

test('only a changed, present user agent is treated as a session anomaly', () => {
  assert.equal(isSessionUserAgentChanged('browser/1', 'browser/2'), true);
  assert.equal(isSessionUserAgentChanged('browser/1', 'browser/1'), false);
  assert.equal(isSessionUserAgentChanged('', 'browser/1'), false);
  assert.equal(isSessionUserAgentChanged('browser/1', ''), false);
});

test('legacy fingerprint anomalies are displayed as heuristic, not high severity', () => {
  assert.equal(effectiveSecuritySeverity('SESSION_FINGERPRINT_MISMATCH', 'high'), 'medium');
  assert.equal(effectiveSecuritySeverity('SESSION_USER_AGENT_CHANGED', 'critical'), 'medium');
  assert.equal(effectiveSecuritySeverity('LOGIN_FAILED', 'high'), 'high');
});

test('heuristic session anomalies do not count as high-confidence threats', () => {
  assert.equal(isHighConfidenceSecurityEvent('SESSION_FINGERPRINT_MISMATCH', 'high'), false);
  assert.equal(isHighConfidenceSecurityEvent('SESSION_USER_AGENT_CHANGED', 'medium'), false);
  assert.equal(isHighConfidenceSecurityEvent('BRUTE_FORCE', 'critical'), true);
  assert.equal(isHighConfidenceSecurityEvent('LOGIN_FAILED', 'high'), true);
});
