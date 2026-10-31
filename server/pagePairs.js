/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — client/server page pair comparison (roadmap FND-011).
 * fix.cjs copies server/*.html over client/ at deploy time. If the server copy
 * is stale, the deploy silently replaces a newer client page. This module only
 * compares; it never writes.
 */

import { createHash } from 'node:crypto';

const sha = buf => createHash('sha256').update(buf).digest('hex');

export function comparePair(serverBuf, clientBuf) {
  if (!serverBuf) return { state: 'server-missing', serverBytes: 0, clientBytes: clientBuf ? clientBuf.length : 0, delta: 0, risk: 'none' };
  if (!clientBuf) return { state: 'client-missing', serverBytes: serverBuf.length, clientBytes: 0, delta: serverBuf.length, risk: 'none' };
  const delta = serverBuf.length - clientBuf.length;
  if (sha(serverBuf) === sha(clientBuf)) return { state: 'same', serverBytes: serverBuf.length, clientBytes: clientBuf.length, delta: 0, risk: 'none' };
  // A deploy replaces the client copy with the server copy. If the client copy is
  // clearly larger, content is probably being lost; treat that as the high-risk case.
  const shrinkRatio = clientBuf.length ? (clientBuf.length - serverBuf.length) / clientBuf.length : 0;
  const risk = shrinkRatio > 0.05 ? 'high' : 'review';
  return { state: 'differs', serverBytes: serverBuf.length, clientBytes: clientBuf.length, delta, risk };
}

export function summarize(results) {
  const entries = Object.entries(results);
  return {
    same: entries.filter(([, r]) => r.state === 'same').map(([n]) => n),
    differs: entries.filter(([, r]) => r.state === 'differs').map(([n]) => n),
    highRisk: entries.filter(([, r]) => r.risk === 'high').map(([n]) => n),
  };
}
