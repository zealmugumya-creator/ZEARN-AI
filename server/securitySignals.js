/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/** Security event interpretation helpers kept separate for deterministic tests. */

export const SESSION_HEURISTIC_EVENTS = new Set([
  'SESSION_FINGERPRINT_MISMATCH', // legacy event name
  'SESSION_USER_AGENT_CHANGED',
]);

export function isSessionUserAgentChanged(storedUserAgent, currentUserAgent) {
  return Boolean(storedUserAgent && currentUserAgent && storedUserAgent !== currentUserAgent);
}

export function effectiveSecuritySeverity(eventType, severity) {
  return SESSION_HEURISTIC_EVENTS.has(eventType) && ['high', 'critical'].includes(severity)
    ? 'medium'
    : severity;
}

export function isHighConfidenceSecurityEvent(eventType, severity) {
  return !SESSION_HEURISTIC_EVENTS.has(eventType) && ['high', 'critical'].includes(severity);
}
