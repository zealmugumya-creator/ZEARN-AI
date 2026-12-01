/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — global cognitive workspace.
 *
 * The shared state of one turn: claims with an explicit evidence status, the
 * contradictions between them, and a budgeted admission step that decides what
 * is allowed into the prompt. Admission is the load-bearing part — without it a
 * workspace is just another array of facts.
 *
 * Rules encoded here:
 * - A duplicate can raise confidence, never raise status. A hypothesis does not
 *   become verified because a second source repeated it.
 * - Conflicting claims become a contradiction node; neither is deleted.
 * - Superseded claims stay recorded and are excluded from admission.
 * - Every excluded claim carries a reason so the turn trace can explain it.
 */

import { factKey } from './retrieval.js';
import { estimateLocalTokens } from './tokenAccounting.js';

export const CLAIM_STATUSES = Object.freeze([
  'verified', 'observed', 'inferred', 'hypothesis', 'disputed', 'superseded',
]);

const STATUS_RANK = { verified: 4, observed: 3, inferred: 2, hypothesis: 1, disputed: 0, superseded: 0 };
const ADMISSIBLE = new Set(['verified', 'observed', 'inferred', 'hypothesis']);
export const DEFAULT_ADMISSION_BUDGET = 4000;

export function createWorkspace({ taskId = null, goal = '', constraints = [], now = Date.now } = {}) {
  return {
    taskId,
    goal: String(goal || '').slice(0, 500),
    constraints: Array.isArray(constraints) ? constraints.slice(0, 20).map(String) : [],
    createdAt: now(),
    claims: [],
    contradictions: [],
    lastAdmission: null,
  };
}

function normaliseClaim(input) {
  const text = String(input?.text || '').trim();
  if (!text) return null;
  const status = CLAIM_STATUSES.includes(input.status) ? input.status : 'observed';
  const confidence = Number(input.confidence);
  return {
    id: input.id || null,
    sourceId: typeof input.sourceId === 'string' ? input.sourceId.slice(0, 200) : null,
    text,
    key: factKey(text),
    status,
    category: String(input.category || 'general').slice(0, 60),
    source: String(input.source || '').slice(0, 200),
    support: input.support === 'lexical' ? 'lexical' : 'unscored',
    rank: Number.isFinite(Number(input.rank)) ? Number(input.rank) : 0,
    confidence: Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0,
    addedAt: Date.now(),
  };
}

/**
 * Add a claim, returning the stored record. A duplicate key updates confidence
 * and source but keeps the original status, so status escalation must be
 * explicit (see `supersede`).
 */
export function addClaim(workspace, input) {
  if (!workspace) return null;
  const claim = normaliseClaim(input);
  if (!claim) return null;
  const existing = workspace.claims.find(c => c.key === claim.key);
  if (existing) {
    existing.confidence = Math.max(existing.confidence, claim.confidence);
    if (claim.source && !existing.source.includes(claim.source)) {
      existing.source = `${existing.source}${existing.source ? '; ' : ''}${claim.source}`.slice(0, 200);
    }
    if (claim.support === 'lexical') existing.support = 'lexical';
    return existing;
  }
  claim.id = claim.id || `c${workspace.claims.length + 1}`;
  workspace.claims.push(claim);
  return claim;
}

function find(workspace, ref) {
  if (!workspace || ref == null) return null;
  return workspace.claims.find(c => c.id === ref || c.key === factKey(ref)) || null;
}

/**
 * Record two claims as conflicting evidence. Both become `disputed` and a
 * contradiction node preserves the pair for later resolution.
 */
export function contest(workspace, aRef, bRef, { reason = 'conflicting evidence', now = Date.now } = {}) {
  const a = find(workspace, aRef);
  const b = find(workspace, bRef);
  if (!a || !b || a === b) return null;
  if (a.status !== 'superseded') a.status = 'disputed';
  if (b.status !== 'superseded') b.status = 'disputed';
  const node = { a: a.id, b: b.id, reason: String(reason).slice(0, 200), at: now() };
  workspace.contradictions.push(node);
  return node;
}

/** Mark `older` as replaced by `newer`. The old claim is kept, never dropped. */
export function supersede(workspace, olderRef, newerRef, { reason = 'newer evidence', now = Date.now } = {}) {
  const older = find(workspace, olderRef);
  const newer = find(workspace, newerRef);
  if (!older || !newer || older === newer) return null;
  older.status = 'superseded';
  older.supersededBy = newer.id;
  older.supersededReason = String(reason).slice(0, 200);
  older.supersededAt = now();
  return older;
}

function sortForAdmission(a, b) {
  return (STATUS_RANK[b.status] - STATUS_RANK[a.status])
    || (b.rank - a.rank)
    || (b.confidence - a.confidence)
    || (a.addedAt - b.addedAt);
}

/**
 * Select the claims that may enter the prompt.
 *
 * `support` distinguishes a real lexical match from a candidate that only
 * arrived through the retriever. Unsupported claims are kept only when nothing
 * in the workspace has lexical support, which reproduces the old "vector hits
 * win when the reranker finds nothing" behaviour without padding the prompt
 * with zero-score rows next to real evidence.
 */
export function admit(workspace, {
  budgetChars = DEFAULT_ADMISSION_BUDGET,
  budgetTokens = null,
  minConfidence = 0,
  now = Date.now,
} = {}) {
  if (!workspace) return { admitted: [], dropped: [], chars: 0 };
  const useTokens = budgetTokens != null && Number.isFinite(Number(budgetTokens));
  const budget = Math.max(0, Number(useTokens ? budgetTokens : budgetChars) || 0);
  const hasLexicalSupport = workspace.claims.some(c => c.support === 'lexical' && ADMISSIBLE.has(c.status));
  const ordered = [...workspace.claims].sort(sortForAdmission);

  const admitted = [];
  const dropped = [];
  let chars = 0;
  let tokens = 0;

  for (const claim of ordered) {
    if (!ADMISSIBLE.has(claim.status)) {
      dropped.push({ id: claim.id, reason: `status:${claim.status}` });
      continue;
    }
    if (claim.confidence < minConfidence) {
      dropped.push({ id: claim.id, reason: 'low-confidence' });
      continue;
    }
    if (claim.support !== 'lexical' && hasLexicalSupport) {
      dropped.push({ id: claim.id, reason: 'unsupported' });
      continue;
    }
    const claimTokens = estimateLocalTokens(claim.text);
    if ((useTokens ? tokens + claimTokens : chars + claim.text.length) > budget) {
      dropped.push({ id: claim.id, reason: 'budget' });
      continue;
    }
    admitted.push(claim);
    chars += claim.text.length;
    tokens += claimTokens;
  }

  workspace.lastAdmission = { at: now(), chars, tokens, ...(useTokens ? { budgetTokens: budget } : { budgetChars: budget }), admitted: admitted.map(c => c.id), dropped };
  return { admitted, dropped, chars, tokens };
}

/** Primitive-only summary, safe to attach to a turn trace. */
export function summariseWorkspace(workspace) {
  if (!workspace) return { claims: 0, contradictions: 0 };
  const byStatus = {};
  for (const claim of workspace.claims) byStatus[claim.status] = (byStatus[claim.status] || 0) + 1;
  const droppedByReason = {};
  for (const d of workspace.lastAdmission?.dropped || []) {
    const key = d.reason.split(':')[0];
    droppedByReason[key] = (droppedByReason[key] || 0) + 1;
  }
  return {
    claims: workspace.claims.length,
    byStatus,
    contradictions: workspace.contradictions.length,
    admitted: workspace.lastAdmission?.admitted.length ?? 0,
    dropped: workspace.lastAdmission?.dropped.length ?? 0,
    droppedByReason,
    chars: workspace.lastAdmission?.chars ?? 0,
    tokens: workspace.lastAdmission?.tokens ?? 0,
  };
}

/** Convert admitted claims back into the row shape the prompt builder expects. */
export function claimsToFacts(claims = []) {
  return (Array.isArray(claims) ? claims : []).map(c => ({
    fact: c.text,
    category: c.category,
    confidence: c.confidence,
    ...(c.sourceId ? { id: c.sourceId } : {}),
    ...(c.source ? { source: c.source } : {}),
  }));
}

/**
 * Flat, primitive-only view for the turn trace (which discards nested objects).
 */
export function admissionDetail(workspace) {
  const summary = summariseWorkspace(workspace);
  const detail = {
    claims: summary.claims,
    contradictions: summary.contradictions,
    admitted: summary.admitted,
    dropped: summary.dropped,
    chars: summary.chars,
    tokens: summary.tokens,
  };
  for (const [status, count] of Object.entries(summary.byStatus || {})) detail[`st_${status}`] = count;
  for (const [reason, count] of Object.entries(summary.droppedByReason || {})) detail[`drop_${reason}`] = count;
  return detail;
}
