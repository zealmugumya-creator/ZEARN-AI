/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Vision scan history intentionally stores bounded operational metadata only.
 * It never stores prompts, image bytes, model prose, or inferred threat/fact claims.
 */

const MODES = new Set(['security', 'learning', 'code', 'traffic', 'inventory', 'analysis', 'gesture']);
const SOURCES = new Set(['webcam', 'phone', 'screen', 'upload', 'ip_camera', 'unknown']);
const STATUSES = new Set(['completed', 'failed']);
const SAFE_ERROR_CATEGORIES = new Set([
  'timeout', 'rate_limit', 'authentication', 'permission', 'not_found',
  'invalid_request', 'provider_error', 'network_error', 'empty_response',
]);

const shortText = (value, max = 120) => typeof value === 'string'
  ? value.replace(/[\r\n\t]/g, ' ').trim().slice(0, max) || null
  : null;

export function normalizeVisionScanRecord(record = {}) {
  const latency = Number(record.latencyMs);
  return {
    id: shortText(record.id, 64),
    ownerId: shortText(record.ownerId, 180),
    mode: MODES.has(record.mode) ? record.mode : 'analysis',
    source: SOURCES.has(record.source) ? record.source : 'unknown',
    status: STATUSES.has(record.status) ? record.status : 'failed',
    provider: shortText(record.provider),
    actualModel: shortText(record.actualModel),
    latencyMs: Number.isFinite(latency) ? Math.max(0, Math.min(600_000, Math.trunc(latency))) : null,
    errorCategory: SAFE_ERROR_CATEGORIES.has(record.errorCategory) ? record.errorCategory : null,
  };
}

export function createVisionScanRecorder(query) {
  if (typeof query !== 'function') throw new TypeError('A database query function is required');
  return async function recordVisionScan(input) {
    const scan = normalizeVisionScanRecord(input);
    if (!scan.id || !scan.ownerId) throw new TypeError('A scan ID and authenticated owner are required');
    await query(
      `INSERT INTO vision_sessions
         (id, session_id, mode, source, started_at, ended_at, frames_analyzed,
          alerts_generated, facts_learned, is_active, status, provider, actual_model,
          latency_ms, error_category)
       VALUES ($1, $2, $3, $4, NOW(), NOW(), 1, 0, 0, false, $5, $6, $7, $8, $9)`,
      [scan.id, scan.ownerId, scan.mode, scan.source, scan.status, scan.provider,
        scan.actualModel, scan.latencyMs, scan.errorCategory]
    );
    return scan;
  };
}
