/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Canonical, serialization-safe contracts for correlating ZEARN task context.
 * These helpers validate shape and consistency; callers must still authorize
 * every scope against the database before constructing or exposing a context.
 */

import { randomUUID } from 'node:crypto';

export const COGNITIVE_CONTRACT_VERSION = 1;
export const COGNITIVE_SCOPE_TYPES = Object.freeze([
  'conversation', 'project', 'task', 'notebook', 'knowledge_library', 'personal',
]);
export const COGNITIVE_TASK_STATES = Object.freeze([
  'queued', 'planning', 'running', 'waiting_approval', 'verifying', 'completed', 'failed', 'cancelled',
]);

const ID_MAX = 160;
const MAX_EVIDENCE = 100;
const MAX_CONSTRAINTS = 20;
const MAX_EVENTS = 500;
const MAX_CONTEXT_BYTES = 128 * 1024;
const EVENT_TYPES = new Set([
  'task.created', 'task.state_changed', 'plan.created', 'knowledge.retrieved',
  'evidence.attached', 'specialist.assigned', 'specialist.completed',
  'capability.requested', 'approval.required', 'approval.granted', 'approval.denied',
  'tool.completed', 'test.completed', 'repair.proposed', 'verification.completed',
  'task.completed', 'task.failed', 'task.cancelled',
]);
const EVENT_ACTORS = new Set(['user', 'executive', 'specialist', 'capability', 'system']);
const EVENT_STATUSES = new Set(['queued', 'running', 'succeeded', 'failed', 'denied', 'cancelled', 'skipped']);
const EVIDENCE_KINDS = new Set(['knowledge', 'file', 'memory', 'tool_result', 'test_result', 'web_source', 'decision']);

function requiredId(value, label) {
  if (typeof value !== 'string' || !value.trim() || value.length > ID_MAX || /[\u0000-\u001f]/.test(value)) {
    throw new TypeError(`${label} must be a non-empty string of at most ${ID_MAX} characters.`);
  }
  return value.trim();
}

function optionalId(value, label) {
  return value == null || value === '' ? null : requiredId(value, label);
}

function boundedText(value, label, max, { required = false } = {}) {
  if (value == null && !required) return '';
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    throw new TypeError(`${label} must be ${required ? 'non-empty and ' : ''}at most ${max} characters.`);
  }
  return value.trim();
}

export function createScopeRef({ type, id }) {
  if (!COGNITIVE_SCOPE_TYPES.includes(type)) throw new TypeError('Unsupported cognitive scope type.');
  return Object.freeze({ type, id: requiredId(id, 'Scope ID') });
}

export function createEvidenceRef(input = {}) {
  const { scope } = input;
  const normalizedScope = scope?.type && scope?.id ? createScopeRef(scope) : null;
  if (!normalizedScope) throw new TypeError('Evidence must include an explicit authorized scope.');
  if (!EVIDENCE_KINDS.has(input.kind)) throw new TypeError('Unsupported evidence kind.');
  const confidence = input.confidence == null ? null : Number(input.confidence);
  if (confidence != null && (!Number.isFinite(confidence) || confidence < 0 || confidence > 1)) {
    throw new TypeError('Evidence confidence must be between zero and one.');
  }
  const contentHash = input.contentHash == null ? null : String(input.contentHash);
  if (contentHash != null && !/^[a-f0-9]{64}$/i.test(contentHash)) throw new TypeError('Evidence content hash must be SHA-256 hex.');
  return Object.freeze({
    id: requiredId(input.id, 'Evidence ID'),
    kind: input.kind,
    scope: normalizedScope,
    label: boundedText(input.label || input.id, 'Evidence label', 240, { required: true }),
    locator: boundedText(input.locator, 'Evidence locator', 500),
    trust: input.trust === 'trusted_policy' ? 'trusted_policy' : 'untrusted_data',
    confidence,
    contentHash: contentHash?.toLowerCase() || null,
  });
}

function normalizeEvidenceRefs(refs = []) {
  if (!Array.isArray(refs) || refs.length > MAX_EVIDENCE) throw new TypeError(`A task may contain at most ${MAX_EVIDENCE} evidence references.`);
  const unique = new Map();
  for (const raw of refs) {
    const ref = createEvidenceRef(raw);
    const key = `${ref.scope.type}:${ref.scope.id}:${ref.kind}:${ref.id}:${ref.locator}`;
    if (!unique.has(key)) unique.set(key, ref);
  }
  return [...unique.values()];
}

/**
 * Create the canonical task context after its owner and scopes have been
 * authorized by the relevant route/store.
 */
export function createTaskContext(input = {}) {
  const state = input.state || 'queued';
  if (!COGNITIVE_TASK_STATES.includes(state)) throw new TypeError('Unsupported cognitive task state.');
  const constraints = input.constraints == null ? [] : input.constraints;
  if (!Array.isArray(constraints) || constraints.length > MAX_CONSTRAINTS) throw new TypeError(`At most ${MAX_CONSTRAINTS} task constraints are allowed.`);
  const context = {
    schemaVersion: COGNITIVE_CONTRACT_VERSION,
    taskId: requiredId(input.taskId, 'Task ID'),
    executionId: optionalId(input.executionId, 'Execution ID'),
    ownerKey: requiredId(input.ownerKey, 'Owner key'),
    scope: createScopeRef(input.scope || {}),
    conversationId: optionalId(input.conversationId, 'Conversation ID'),
    projectId: optionalId(input.projectId, 'Project ID'),
    projectTaskId: optionalId(input.projectTaskId, 'Project task ID'),
    projectRunId: optionalId(input.projectRunId, 'Project run ID'),
    objective: boundedText(input.objective, 'Task objective', 8000, { required: true }),
    constraints: constraints.map((item, index) => boundedText(item, `Constraint ${index + 1}`, 500, { required: true })),
    state,
    evidence: normalizeEvidenceRefs(input.evidence),
    createdAt: input.createdAt || new Date().toISOString(),
    updatedAt: input.updatedAt || input.createdAt || new Date().toISOString(),
  };
  if (Number.isNaN(Date.parse(context.createdAt)) || Number.isNaN(Date.parse(context.updatedAt))) {
    throw new TypeError('Task context timestamps must be valid ISO-compatible dates.');
  }
  assertContextSize(context);
  return context;
}

export function addEvidenceRefs(context, refs) {
  const normalized = normalizeEvidenceRefs([...(context?.evidence || []), ...(refs || [])]);
  return createTaskContext({ ...context, evidence: normalized, updatedAt: new Date().toISOString() });
}

/** Map admitted Workspace claims to references; claim text is never copied. */
export function evidenceRefsFromWorkspaceClaims(claims, scope) {
  if (!Array.isArray(claims)) return [];
  const evidenceScope = createScopeRef(scope || {});
  return claims.filter(claim => claim && typeof claim.text === 'string').map((claim, index) => createEvidenceRef({
    id: claim.sourceId || claim.id || `workspace-claim-${index + 1}`,
    kind: 'knowledge',
    scope: evidenceScope,
    label: claim.source || claim.category || 'Retrieved knowledge',
    trust: 'untrusted_data',
    confidence: claim.confidence,
  }));
}

/** Adapt a chat turn after canonical conversation ownership has been checked. */
export function taskContextFromChatTurn({ ownerKey, conversationId, requestId, objective, projectId = null, evidence = [] } = {}) {
  return createTaskContext({
    taskId: requiredId(requestId, 'Chat request ID'),
    executionId: requestId,
    ownerKey,
    scope: { type: 'conversation', id: conversationId },
    conversationId,
    projectId,
    objective,
    state: 'running',
    evidence,
  });
}

/** Adapt a persisted project run; authorization must happen before this call. */
export function taskContextFromProjectRun({ ownerKey, taskId, project, run, objective = null, evidence = [] } = {}) {
  if (!project || !run || run.project_id !== project.id) throw new TypeError('Project run must belong to the supplied project.');
  const stateMap = { queued: 'queued', running: 'running', paused: 'running', blocked: 'waiting_approval', completed: 'completed', failed: 'failed', cancelled: 'cancelled' };
  const state = stateMap[run.status];
  if (!state) throw new TypeError('Project run has an unsupported status.');
  return createTaskContext({
    taskId: taskId || run.id,
    executionId: run.id,
    ownerKey,
    scope: { type: 'project', id: project.id },
    projectId: project.id,
    projectTaskId: run.task_id || null,
    projectRunId: run.id,
    objective: objective || run.request_summary,
    state,
    evidence,
    createdAt: run.created_at || undefined,
    updatedAt: run.updated_at || undefined,
  });
}

const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/gi,
  /\b(?:bearer\s+)[A-Za-z0-9._~+/-]+=*/gi,
  /\b(api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|secret)(\s*[:=]\s*)[^\s,;]+/gi,
];

function redact(value) {
  return SECRET_PATTERNS.reduce((text, pattern) => text.replace(pattern, (_match, key, separator) => key ? `${key}${separator}[REDACTED]` : '[REDACTED CREDENTIAL]'), value).slice(0, 300);
}

/** Create a compact, redacted lifecycle event with no arbitrary nested data. */
export function createExecutionEvent(input = {}) {
  if (!EVENT_TYPES.has(input.type)) throw new TypeError('Unsupported cognitive execution event type.');
  if (!EVENT_ACTORS.has(input.actor)) throw new TypeError('Unsupported cognitive event actor.');
  if (!EVENT_STATUSES.has(input.status)) throw new TypeError('Unsupported cognitive event status.');
  const details = {};
  if (input.details != null && (typeof input.details !== 'object' || Array.isArray(input.details))) throw new TypeError('Event details must be a flat object.');
  for (const [key, value] of Object.entries(input.details || {}).slice(0, 20)) {
    if (!/^[a-zA-Z][a-zA-Z0-9_.-]{0,39}$/.test(key)) continue;
    if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) details[key] = value;
    else if (typeof value === 'string') details[key] = redact(value);
  }
  const at = input.at || new Date().toISOString();
  if (Number.isNaN(Date.parse(at))) throw new TypeError('Event timestamp must be a valid ISO-compatible date.');
  return Object.freeze({
    id: optionalId(input.id, 'Event ID') || randomUUID(),
    taskId: requiredId(input.taskId, 'Event task ID'),
    ownerKey: requiredId(input.ownerKey, 'Event owner key'),
    scope: createScopeRef(input.scope || {}),
    type: input.type,
    actor: input.actor,
    status: input.status,
    at,
    details,
  });
}

export function assertContextSize(context, maxBytes = MAX_CONTEXT_BYTES) {
  const size = Buffer.byteLength(JSON.stringify(context), 'utf8');
  if (size > maxBytes) throw new RangeError(`Cognitive context exceeds ${maxBytes} bytes.`);
  return size;
}

export function serializeTaskContext(context) {
  const canonical = createTaskContext(context);
  return JSON.stringify(canonical);
}
