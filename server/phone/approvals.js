/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { randomBytes } from 'node:crypto';

// Pending approvals: each is bound to one exact action+params, single use, and expires.
export function createApprovals({ ttlMs = 60000, now = () => Date.now(), maxPending = 20 } = {}) {
  const pending = new Map();
  const sweep = () => { for (const [id, a] of pending) if (a.expires <= now()) pending.delete(id); };
  return {
    request(action, params, description) {
      sweep();
      if (pending.size >= maxPending) throw new Error('too many pending approvals');
      const id = randomBytes(12).toString('hex');
      pending.set(id, { action, params, description, expires: now() + ttlMs });
      return { id, description, expiresInMs: ttlMs };
    },
    // Returns the stored action once, or null if unknown, expired or already used.
    take(id) {
      sweep();
      const a = pending.get(id);
      if (!a) return null;
      pending.delete(id);
      return { action: a.action, params: a.params };
    },
    deny(id) { return pending.delete(id); },
    size() { sweep(); return pending.size; },
  };
}
