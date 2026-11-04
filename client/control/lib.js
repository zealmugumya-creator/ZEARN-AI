/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Pure helpers for the ZEARN Control Center page (control.html). No DOM here, so Node tests can run them.
 */

export const API_BASE = 'https://zearn-backend.onrender.com';

/** Admin routes read this header. The token is typed by the person, kept in sessionStorage only, and sent only to the ZEARN backend. */
export const adminHeaders = (token) => (token ? { 'x-admin-token': String(token).trim() } : {});

/** Plain-language reason for a failed call. Never claims more than the status code says. */
export function explainFailure(status, { admin = false } = {}) {
  if (status === 0) return 'Could not reach ZEARN. The server may be waking up (the free plan sleeps); try again in a minute.';
  if (status === 401) return 'Sign in to ZEARN in the Workspace (or start a guest session), then press Refresh.';
  if (status === 403) return admin ? 'The admin token was not accepted. Check it and press Use again.' : 'ZEARN refused this request.';
  if (status === 404) return 'This server does not have that feature switched on.';
  if (status === 429) return 'Too many requests. Wait a little and try again.';
  if (status === 503) return admin ? 'Admin access is not configured on the server (ADMIN_TOKEN is not set on Render).' : 'The service is not available right now.';
  if (status >= 500) return `The server reported an error (${status}).`;
  return `Request failed (${status}).`;
}

const clip = (value, n = 200) => {
  const s = typeof value === 'string' ? value : JSON.stringify(value);
  return s.length > n ? `${s.slice(0, n)}…` : s;
};

/**
 * Turns any JSON value into [label, text] rows for display, so pages never need innerHTML.
 * Objects are flattened to `parent.child`; arrays show a count and their first few items.
 */
export function toRows(value, { maxDepth = 3, maxRows = 80, prefix = '' } = {}) {
  const rows = [];
  const walk = (v, path, depth) => {
    if (rows.length >= maxRows) return;
    if (v === null || v === undefined) { rows.push([path || 'value', '—']); return; }
    if (Array.isArray(v)) {
      rows.push([path || 'list', `${v.length} item${v.length === 1 ? '' : 's'}`]);
      v.slice(0, 5).forEach((item, i) => {
        if (item !== null && typeof item === 'object' && depth < maxDepth) walk(item, `${path}[${i}]`, depth + 1);
        else rows.push([`${path}[${i}]`, clip(item)]);
      });
      return;
    }
    if (typeof v === 'object') {
      const keys = Object.keys(v);
      if (!keys.length) { rows.push([path || 'value', '(empty)']); return; }
      for (const k of keys) {
        const child = v[k], label = path ? `${path}.${k}` : k;
        if (child !== null && typeof child === 'object' && depth < maxDepth) walk(child, label, depth + 1);
        else rows.push([label, child === null || child === undefined ? '—' : clip(typeof child === 'object' ? child : String(child))]);
      }
      return;
    }
    rows.push([path || 'value', clip(String(v))]);
  };
  walk(value, prefix, 0);
  return rows.slice(0, maxRows);
}

/** CallMeBot wants the number with its country code, e.g. +256700000000. */
export function normalizePhone(input) {
  const cleaned = String(input ?? '').replace(/[\s()-]/g, '');
  return /^\+\d{8,15}$/.test(cleaned) ? cleaned : null;
}

/** One line per thought; the server returns { thought, type, created_at }. */
export function thoughtLines(body) {
  const list = Array.isArray(body?.thoughts) ? body.thoughts : [];
  return list.map((t) => {
    const text = typeof t === 'string' ? t : (t?.thought ?? t?.text ?? t?.content ?? '');
    return clip(String(text), 240);
  }).filter(Boolean);
}

/** What the Brain tab says about learning, built only from the three brain endpoints. */
export function brainSummary({ status, self, outcomes }) {
  const lines = [];
  if (status) {
    lines.push(`Brain: ${status.enabled ? 'enabled' : 'disabled (opt-in)'}; sandbox ${status.sandboxConfigured ? 'configured' : 'not configured'}; running now ${status.activeRuns ?? 0}/${status.maxConcurrent ?? 1}.`);
  }
  if (self) {
    lines.push(`Verified attempts this session: ${self.totalAttempts ?? 0}. ${self.summary || ''}`.trim());
    if (self.scope) lines.push(self.scope);
  }
  if (outcomes) {
    if (outcomes.enabled === false) lines.push('Saved learning is OFF. Set ZEARN_NEURAL_LEARNING_ENABLED=true on Render to keep results across restarts.');
    else lines.push(`Saved outcomes: ${Array.isArray(outcomes.outcomes) ? outcomes.outcomes.length : 0}.`);
  }
  lines.push('The brain only works when a task is sent to it. It does not run by itself, so it has nothing to learn from until you give it tasks.');
  return lines;
}
