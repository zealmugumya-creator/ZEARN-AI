/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN OS — Evidence Chain (Immutable Incident Log)
 * Every incident is written ONCE. Never edited. Append-only.
 * This is what you show police, HR, or in a dispute.
 * Phase 5
 */

import { getPool } from './db.js';
import { v4 as uuidv4 } from 'uuid';

// Confidence thresholds — adjust after 30 days of real data
export const THRESHOLDS = {
  SILENT:   0.40,  // below: log only, no alert
  MEDIUM:   0.65,  // shift report only
  HIGH:     0.80,  // manager WhatsApp
  CRITICAL: 0.90,  // all channels + acknowledgment required
};

export function getAlertLevel(confidence) {
  if (confidence >= THRESHOLDS.CRITICAL) return 'CRITICAL';
  if (confidence >= THRESHOLDS.HIGH)     return 'HIGH';
  if (confidence >= THRESHOLDS.MEDIUM)   return 'MEDIUM';
  if (confidence >= THRESHOLDS.SILENT)   return 'LOW';
  return 'SILENT';
}

/**
 * Record an incident. The most important function in the whole system.
 * Written once, never updated. Append-only.
 */
export async function recordIncident({
  cameraChannel,
  incidentType,
  aiReasoning,
  confidence,
  frameRef = null,
  staffName = null,
  metadata = {},
}) {
  if (!cameraChannel || !incidentType || !aiReasoning || confidence === undefined) {
    throw new Error('Missing required: cameraChannel, incidentType, aiReasoning, confidence');
  }
  if (typeof aiReasoning !== 'string' || aiReasoning.trim().length < 20) {
    throw new Error('aiReasoning must be at least 20 characters of plain-language description');
  }

  const pool = getPool();
  const incidentId = uuidv4();
  const alertLevel = getAlertLevel(Number(confidence));

  const res = await pool.query(
    `INSERT INTO evidence_chain
       (incident_id, camera_channel, incident_type, frame_reference,
        ai_reasoning, confidence_score, alert_level, staff_name, metadata)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING incident_id, detected_at, alert_level`,
    [incidentId, cameraChannel, incidentType, frameRef,
     aiReasoning.trim(), Number(confidence), alertLevel, staffName,
     JSON.stringify(metadata)]
  );

  const row = res.rows[0];
  return {
    incidentId: row.incident_id,
    detectedAt: row.detected_at,
    alertLevel: row.alert_level,
    confidence: Number(confidence),
    shouldAlert: alertLevel !== 'SILENT',
    requiresAcknowledgment: alertLevel === 'CRITICAL',
  };
}

/**
 * Record the human response to an alert.
 * Only allowed mutation: adds to the record, never changes what the AI saw.
 */
export async function recordHumanAction(incidentId, action, reviewedBy) {
  const pool = getPool();
  await pool.query(
    `UPDATE evidence_chain
     SET human_action = $1, reviewed_by = $2, reviewed_at = NOW()
     WHERE incident_id = $3 AND reviewed_at IS NULL`,
    [action, reviewedBy, incidentId]
  );
}

/**
 * Acknowledge a CRITICAL incident — stops re-alerting every 5 minutes.
 */
export async function acknowledgeIncident(incidentId, acknowledgedBy) {
  const pool = getPool();
  await pool.query(
    `UPDATE evidence_chain
     SET acknowledged = TRUE, acknowledged_by = $1, acknowledged_at = NOW()
     WHERE incident_id = $2`,
    [acknowledgedBy, incidentId]
  );
}

/**
 * Get unacknowledged CRITICAL incidents for re-alert loop.
 */
export async function getUnacknowledgedCritical() {
  const pool = getPool();
  const res = await pool.query(
    `SELECT incident_id, camera_channel, incident_type,
            ai_reasoning, confidence_score, detected_at
     FROM evidence_chain
     WHERE alert_level = 'CRITICAL'
       AND acknowledged = FALSE
       AND detected_at > NOW() - INTERVAL '4 hours'
     ORDER BY detected_at DESC`
  );
  return res.rows;
}

/**
 * Get incidents for shift report generation.
 */
export async function getShiftIncidents(hoursBack = 8) {
  const pool = getPool();
  const res = await pool.query(
    `SELECT incident_id, camera_channel, incident_type,
            ai_reasoning, confidence_score, alert_level,
            staff_name, detected_at, human_action, acknowledged
     FROM evidence_chain
     WHERE detected_at > NOW() - ($1 || ' hours')::INTERVAL
     ORDER BY detected_at DESC`,
    [String(hoursBack)]
  );
  return res.rows;
}

/**
 * Get the full structured incident report — for confronting a staff member.
 */
export async function getIncidentReport(incidentId) {
  const pool = getPool();
  const res = await pool.query(
    `SELECT * FROM evidence_chain WHERE incident_id = $1`,
    [incidentId]
  );
  if (!res.rows.length) return null;
  const r = res.rows[0];

  return {
    id: r.incident_id,
    detectedAt: r.detected_at,
    camera: r.camera_channel,
    type: r.incident_type,
    confidence: `${Math.round(r.confidence_score * 100)}%`,
    alertLevel: r.alert_level,
    staffIdentified: r.staff_name || 'Unknown',
    frameReference: r.frame_reference || 'Check DVR at timestamp above',
    fullReasoning: r.ai_reasoning,
    humanAction: r.human_action || 'Pending review',
    reviewedBy: r.reviewed_by || 'Not yet reviewed',
    acknowledged: r.acknowledged,
  };
}

/**
 * Staff confrontation report — defensible plain-language summary for HR/police.
 */
export async function getStaffConfrontationReport(staffName, daysBack = 30) {
  const pool = getPool();
  const res = await pool.query(
    `SELECT incident_id, camera_channel, incident_type, ai_reasoning,
            confidence_score, detected_at, human_action
     FROM evidence_chain
     WHERE staff_name = $1
       AND detected_at > NOW() - ($2 || ' days')::INTERVAL
     ORDER BY detected_at DESC`,
    [staffName, String(daysBack)]
  );

  if (!res.rows.length) {
    return `No incidents recorded for ${staffName} in the past ${daysBack} days.`;
  }

  const lines = [
    `INCIDENT REPORT FOR: ${staffName}`,
    `Period: Last ${daysBack} days`,
    `Total Incidents: ${res.rows.length}`,
    `Generated: ${new Date().toLocaleString('en-UG', { timeZone: 'Africa/Kampala' })}`,
    '', 'INCIDENT HISTORY:',
    '─────────────────────────────────────────────',
  ];

  for (const r of res.rows) {
    lines.push(`Date/Time: ${new Date(r.detected_at).toLocaleString('en-UG', { timeZone: 'Africa/Kampala' })}`);
    lines.push(`Camera: ${r.camera_channel}`);
    lines.push(`Type: ${r.incident_type}`);
    lines.push(`Confidence: ${Math.round(r.confidence_score * 100)}%`);
    lines.push(`What was observed:`);
    lines.push(`  ${r.ai_reasoning}`);
    lines.push(`Action taken: ${r.human_action || 'Pending'}`);
    lines.push(`DVR Reference: ${r.incident_id}`);
    lines.push('─────────────────────────────────────────────');
  }

  return lines.join('\n');
}
