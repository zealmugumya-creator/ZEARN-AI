/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

const RUN_STATUSES = new Set(['queued', 'running', 'paused', 'blocked', 'completed', 'failed', 'cancelled']);
const RUN_TRANSITIONS = Object.freeze({
  queued: new Set(['running', 'failed', 'cancelled']),
  running: new Set(['running', 'paused', 'blocked', 'completed', 'failed', 'cancelled']),
  paused: new Set(['queued', 'cancelled']),
  blocked: new Set(['queued', 'cancelled']),
  failed: new Set(['queued', 'cancelled']),
  completed: new Set(),
  cancelled: new Set(),
});
const MAX_SPECIFICATION_BYTES = 64 * 1024;
const MAX_RUNTIME_BYTES = 8 * 1024;
const MAX_CHECKPOINT_BYTES = 32 * 1024;

export function redactProjectRunText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/gi, '[REDACTED PRIVATE KEY]')
    .replace(/\b(authorization\s*[:=]\s*bearer|bearer)\s+[A-Za-z0-9._~+\/-]+=*/gi, '$1 [REDACTED]')
    .replace(/\b(api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password|passwd|secret)\b(\s*[:=]\s*)([^\s,;]+)/gi, '$1$2[REDACTED]');
}

function jsonObject(value, maxBytes, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, error: `${label} must be an object.` };
  }
  let serialized;
  try { serialized = JSON.stringify(value); } catch { return { ok: false, error: `${label} must be valid JSON.` }; }
  if (Buffer.byteLength(serialized, 'utf8') > maxBytes) return { ok: false, error: `${label} is too large.` };
  try { return { ok: true, value: JSON.parse(serialized), serialized }; }
  catch { return { ok: false, error: `${label} must be valid JSON.` }; }
}

export function validateProjectRunInput({ ownerKey, projectId, requestSummary, specification = {}, runtimeProfile = {} } = {}) {
  if (typeof ownerKey !== 'string' || !ownerKey.trim()) return { ok: false, error: 'A verified project owner is required.' };
  if (typeof projectId !== 'string' || !projectId.trim() || projectId.length > 100) return { ok: false, error: 'A valid project ID is required.' };
  if (typeof requestSummary !== 'string' || !requestSummary.trim() || requestSummary.trim().length > 8000) {
    return { ok: false, error: 'Run request must be between 1 and 8,000 characters.' };
  }
  const spec = jsonObject(specification, MAX_SPECIFICATION_BYTES, 'Project specification');
  if (!spec.ok) return spec;
  const runtime = jsonObject(runtimeProfile, MAX_RUNTIME_BYTES, 'Runtime profile');
  if (!runtime.ok) return runtime;
  return {
    ok: true,
    requestSummary: redactProjectRunText(requestSummary.trim()),
    specification: spec.value,
    specificationJson: spec.serialized,
    runtimeProfile: runtime.value,
    runtimeProfileJson: runtime.serialized,
  };
}

export async function createProjectRun({ query, ownerKey, projectId, id, requestSummary, specification = {}, runtimeProfile = {} }) {
  const valid = validateProjectRunInput({ ownerKey, projectId, requestSummary, specification, runtimeProfile });
  if (!valid.ok) return valid;
  const result = await query(
    `INSERT INTO zearn_project_runs
       (id, owner_key, project_id, request_summary, specification, runtime_profile, checkpoint)
     SELECT $1, $2, p.id, $4, $5::jsonb, $6::jsonb, '{"phase":"queued"}'::jsonb
     FROM zearn_projects p WHERE p.id=$3 AND p.owner_key=$2
     RETURNING id, owner_key, project_id, request_summary, specification, runtime_profile,
               status, checkpoint, failure_summary, version, started_at, finished_at, lease_expires_at, created_at, updated_at`,
    [id, ownerKey, projectId, valid.requestSummary, valid.specificationJson, valid.runtimeProfileJson]
  );
  return result.rowCount ? { ok: true, run: result.rows[0] } : { ok: false, notFound: true };
}

export async function listProjectRuns({ query, ownerKey, projectId, limit = 30 }) {
  const boundedLimit = Number.isInteger(limit) ? Math.max(1, Math.min(limit, 100)) : 30;
  const result = await query(
    `SELECT id, project_id, request_summary, specification, runtime_profile, status, checkpoint,
            failure_summary, version, started_at, finished_at, lease_expires_at, created_at, updated_at
     FROM zearn_project_runs
     WHERE owner_key=$1 AND project_id=$2
     ORDER BY created_at DESC LIMIT $3`,
    [ownerKey, projectId, boundedLimit]
  );
  return result.rows;
}

export async function getProjectRun({ query, ownerKey, projectId, runId }) {
  const result = await query(
    `SELECT id, project_id, request_summary, specification, runtime_profile, status, checkpoint,
            failure_summary, version, started_at, finished_at, lease_expires_at, created_at, updated_at
     FROM zearn_project_runs WHERE id=$1 AND owner_key=$2 AND project_id=$3`,
    [runId, ownerKey, projectId]
  );
  return result.rows[0] || null;
}

export async function updateProjectRun({ query, ownerKey, projectId, runId, expectedVersion, patch }) {
  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) return { ok: false, error: 'A valid run version is required.' };
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return { ok: false, error: 'A valid run update is required.' };
  const allowed = new Set(['status', 'specification', 'runtimeProfile', 'checkpoint', 'failureSummary']);
  const keys = Object.keys(patch);
  if (!keys.length || keys.some(key => !allowed.has(key))) return { ok: false, error: 'Run update contains unsupported fields.' };

  const currentResult = await query(
    `SELECT status, version FROM zearn_project_runs
     WHERE id=$1 AND owner_key=$2 AND project_id=$3`,
    [runId, ownerKey, projectId]
  );
  const current = currentResult.rows[0];
  if (!current) return { ok: false, notFound: true };
  if (current.version !== expectedVersion) return { ok: false, conflict: true };
  const status = patch.status === undefined ? current.status : patch.status;
  if (!RUN_STATUSES.has(status) || !RUN_TRANSITIONS[current.status]?.has(status)) {
    return { ok: false, error: `Run cannot transition from ${current.status} to ${String(status)}.` };
  }

  const specification = patch.specification === undefined ? null : jsonObject(patch.specification, MAX_SPECIFICATION_BYTES, 'Project specification');
  if (specification && !specification.ok) return specification;
  const runtimeProfile = patch.runtimeProfile === undefined ? null : jsonObject(patch.runtimeProfile, MAX_RUNTIME_BYTES, 'Runtime profile');
  if (runtimeProfile && !runtimeProfile.ok) return runtimeProfile;
  const checkpoint = patch.checkpoint === undefined ? null : jsonObject(patch.checkpoint, MAX_CHECKPOINT_BYTES, 'Run checkpoint');
  if (checkpoint && !checkpoint.ok) return checkpoint;
  const failureSummary = patch.failureSummary === undefined ? null : patch.failureSummary;
  if (failureSummary !== null && (typeof failureSummary !== 'string' || failureSummary.length > 1000)) {
    return { ok: false, error: 'Failure summary must be 1,000 characters or fewer.' };
  }

  const result = await query(
    `UPDATE zearn_project_runs SET
       status=$5,
       specification=COALESCE($6::jsonb, specification),
       runtime_profile=COALESCE($7::jsonb, runtime_profile),
       checkpoint=COALESCE($8::jsonb, checkpoint),
       failure_summary=CASE WHEN $10 THEN $9 ELSE failure_summary END,
       version=version+1,
       lease_expires_at=CASE WHEN $5='running' THEN NOW() + INTERVAL '45 seconds' ELSE NULL END,
       started_at=CASE WHEN $5='running' AND started_at IS NULL THEN NOW() ELSE started_at END,
       finished_at=CASE WHEN $5 IN ('completed','failed','cancelled') THEN NOW()
                        WHEN $5 IN ('running','paused','blocked') THEN NULL ELSE finished_at END,
       updated_at=NOW()
     WHERE id=$1 AND owner_key=$2 AND project_id=$3 AND version=$4
     RETURNING id, project_id, request_summary, specification, runtime_profile, status, checkpoint,
               failure_summary, version, started_at, finished_at, lease_expires_at, created_at, updated_at`,
    [runId, ownerKey, projectId, expectedVersion, status,
      specification?.serialized ?? null, runtimeProfile?.serialized ?? null,
      checkpoint?.serialized ?? null, failureSummary, patch.failureSummary !== undefined]
  );
  return result.rowCount ? { ok: true, run: result.rows[0] } : { ok: false, conflict: true };
}

export async function recoverExpiredProjectRuns({ query }) {
  const result = await query(
    `UPDATE zearn_project_runs SET
       status='failed',
       checkpoint=jsonb_build_object(
         'interrupted_phase', checkpoint->>'phase',
         'phase', 'interrupted',
         'recovery', 'worker_lease_expired',
         'resumable', false,
         'recovered_at', NOW()
       ),
       failure_summary='The build worker stopped before completion. ZEARN recorded the interrupted phase but did not resume an in-flight model request.',
       version=version+1,
       lease_expires_at=NULL,
       finished_at=NOW(),
       updated_at=NOW()
     WHERE status='running' AND lease_expires_at IS NOT NULL AND lease_expires_at <= NOW()
     RETURNING id, project_id, status, checkpoint`,
  );
  return result.rows;
}

export async function queueProjectRun({ query, ownerKey, projectId, runId, action = 'retry' }) {
  const run = await getProjectRun({ query, ownerKey, projectId, runId });
  if (!run) return { ok: false, notFound: true };
  const allowed = action === 'resume' ? ['paused', 'blocked'] : ['failed'];
  if (!allowed.includes(run.status)) return { ok: false, conflict: true, error: `A ${action} cannot start from ${run.status}.` };
  const interruptedPhase = run.checkpoint?.resume_from || (run.checkpoint?.phase === 'interrupted'
    ? run.checkpoint?.interrupted_phase
    : run.checkpoint?.phase);
  return updateProjectRun({
    query, ownerKey, projectId, runId, expectedVersion: run.version,
    patch: {
      status: 'queued',
      checkpoint: {
        phase: 'queued', resume_from: interruptedPhase || 'planning', queued_from: run.status,
        attempt: Math.max(1, Number(run.checkpoint?.attempt) || 1) + 1,
        queued_at: new Date().toISOString(),
      },
      failureSummary: '',
    },
  });
}

/* ── Draft implementation, saved so Resume skips the expensive code step ──
   Kept in its own column (draft_code) because a generated project is larger
   than the specification/checkpoint limits. Both helpers are best-effort: if the
   column has not been migrated yet they return null/false and the build simply
   behaves as before (it repeats the code step on resume). */
const MAX_DRAFT_CHARS = 1_500_000;

export async function saveRunDraft({ query, ownerKey, projectId, runId, draft }) {
  if (typeof draft !== 'string' || !draft.trim() || draft.length > MAX_DRAFT_CHARS) return false;
  try {
    const result = await query(
      `UPDATE zearn_project_runs SET draft_code=$4
       WHERE id=$1 AND owner_key=$2 AND project_id=$3`,
      [runId, ownerKey, projectId, draft]
    );
    return result.rowCount > 0;
  } catch {
    return false;
  }
}

export async function loadRunDraft({ query, ownerKey, projectId, runId }) {
  try {
    const result = await query(
      `SELECT draft_code FROM zearn_project_runs WHERE id=$1 AND owner_key=$2 AND project_id=$3`,
      [runId, ownerKey, projectId]
    );
    const draft = result.rows[0]?.draft_code;
    return typeof draft === 'string' && draft.trim() ? draft : null;
  } catch {
    return null;
  }
}
