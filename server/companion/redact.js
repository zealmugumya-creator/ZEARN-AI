/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Redacts likely secrets on the PC, BEFORE anything is sent to the cloud.
 */
const RULES = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[REDACTED PRIVATE KEY]'],
  [/\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}\b/g, '[REDACTED]'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, '[REDACTED]'],
  [/\bAKIA[0-9A-Z]{16}\b/g, '[REDACTED]'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED JWT]'],
  [/(https?:\/\/)([^/\s:@]+):([^/\s@]+)@/gi, '$1[REDACTED]@'],
  [/\b(authorization|bearer)\s*[:=]?\s*bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1: [REDACTED]'],
  // quoted values first (they may contain spaces), then bare values
  [/\b([A-Za-z0-9_.-]*(?:password|passwd|pwd|secret|token|api[_-]?key|private[_-]?key)[A-Za-z0-9_.-]*)\s*[:=]\s*(["'])[^"'\r\n]*\2/gi, '$1=[REDACTED]'],
  [/\b([A-Za-z0-9_.-]*(?:password|passwd|pwd|secret|token|api[_-]?key|private[_-]?key)[A-Za-z0-9_.-]*)\s*[:=]\s*[^\s"',;]+/gi, '$1=[REDACTED]'],
];

export function redact(text) {
  let out = String(text ?? '');
  for (const [re, rep] of RULES) out = out.replace(re, rep);
  return out;
}

const SENSITIVE_NAME = /(^|[\\/])(\.env(\..*)?|.*\.(pem|key|pfx|p12)|id_rsa.*|id_ed25519.*|\.npmrc|\.netrc|credentials(\.json)?)$/i;
export const isSensitiveName = (name) => SENSITIVE_NAME.test(String(name || ''));
