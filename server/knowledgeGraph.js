/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN OS — Knowledge Graph Service
 * Phase 5: Entity/relationship graph connecting staff, cameras,
 * products, and locations into a living security intelligence graph.
 *
 * Trust score logic:
 *   CRITICAL confidence (>0.85): −20 points
 *   HIGH     confidence (0.65–0.85): −15 points
 *   MEDIUM   confidence (0.40–0.65): −10 points
 *   Staff below 60 = high risk. Below 40 = management review required.
 */

import { getPool } from './db.js';

// ─── Entity Management ───────────────────────────────────────────────────────

export async function upsertEntity(type, name, properties = {}) {
  const pool = getPool();
  const res = await pool.query(
    `INSERT INTO kg_entities (type, name, properties)
     VALUES ($1, $2, $3)
     ON CONFLICT (type, name) DO UPDATE
       SET properties = kg_entities.properties || $3::jsonb,
           updated_at = NOW()
     RETURNING id`,
    [type, name, JSON.stringify(properties)]
  );
  return res.rows[0].id;
}

export async function linkEntities(fromId, toId, relationshipType, weight = 1.0, metadata = {}) {
  const pool = getPool();
  await pool.query(
    `INSERT INTO kg_relationships
       (from_entity_id, to_entity_id, relationship_type, weight, metadata)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (from_entity_id, to_entity_id, relationship_type) DO UPDATE
       SET weight = $4, metadata = $5, updated_at = NOW()`,
    [fromId, toId, relationshipType, weight, JSON.stringify(metadata)]
  );
}

// ─── Incident → Knowledge Graph ───────────────────────────────────────────────

export async function recordIncidentInGraph(incident) {
  const pool = getPool();
  const { staffName, camera, productCategory, incidentType, confidence, detectedAt } = incident;

  const [staffId, cameraId, productId] = await Promise.all([
    staffName ? upsertEntity('STAFF', staffName, { last_incident: detectedAt }) : Promise.resolve(null),
    upsertEntity('CAMERA', camera, { location: incident.location || 'unknown' }),
    productCategory ? upsertEntity('PRODUCT_CATEGORY', productCategory) : Promise.resolve(null),
  ]);

  if (staffId) {
    await linkEntities(staffId, cameraId, 'FLAGGED_AT', confidence, {
      incident_type: incidentType,
      detected_at: detectedAt,
    });
  }

  if (cameraId && productId) {
    await linkEntities(cameraId, productId, 'DETECTED_THEFT_OF', confidence, {
      incident_type: incidentType,
      detected_at: detectedAt,
    });
  }

  // Deduct trust score based on confidence band
  if (staffName) {
    const deduction = confidence >= 0.85 ? 20 : confidence >= 0.65 ? 15 : 10;
    await pool.query(
      `UPDATE kg_entities
       SET properties = jsonb_set(
         properties,
         '{trust_score}',
         to_jsonb(GREATEST(0,
           COALESCE((properties->>'trust_score')::int, 100) - $1
         ))
       )
       WHERE type = 'STAFF' AND name = $2`,
      [deduction, staffName]
    );
  }
}

// ─── Query: Who to Watch ──────────────────────────────────────────────────────

export async function getHighRiskStaff(limit = 10) {
  const pool = getPool();
  const res = await pool.query(
    `SELECT e.name,
            COALESCE((e.properties->>'trust_score')::int, 100) AS trust_score,
            COUNT(r.id) AS incident_count,
            MAX(r.updated_at) AS last_incident
     FROM kg_entities e
     LEFT JOIN kg_relationships r
       ON r.from_entity_id = e.id AND r.relationship_type = 'FLAGGED_AT'
     WHERE e.type = 'STAFF'
     GROUP BY e.id, e.name, e.properties
     ORDER BY trust_score ASC, incident_count DESC
     LIMIT $1`,
    [limit]
  );
  return res.rows;
}

// ─── Query: Camera Hotspots ───────────────────────────────────────────────────

export async function getCameraHotspots() {
  const pool = getPool();
  const res = await pool.query(
    `SELECT e.name AS camera,
            COUNT(r.id) AS total_incidents,
            AVG(r.weight) AS avg_confidence,
            MAX(r.updated_at) AS last_incident
     FROM kg_entities e
     JOIN kg_relationships r ON r.from_entity_id = e.id
     WHERE e.type = 'CAMERA'
     GROUP BY e.id, e.name
     ORDER BY total_incidents DESC`
  );
  return res.rows;
}

// ─── Query: Full Staff Profile ────────────────────────────────────────────────

export async function getStaffProfile(staffName) {
  const pool = getPool();
  const entityRes = await pool.query(
    `SELECT id, properties FROM kg_entities WHERE type = 'STAFF' AND name = $1`,
    [staffName]
  );
  if (!entityRes.rows.length) return null;

  const { id, properties } = entityRes.rows[0];

  const relRes = await pool.query(
    `SELECT r.relationship_type, r.weight, r.metadata, r.updated_at,
            e2.name AS related_entity, e2.type AS related_type
     FROM kg_relationships r
     JOIN kg_entities e2 ON e2.id = r.to_entity_id
     WHERE r.from_entity_id = $1
     ORDER BY r.updated_at DESC LIMIT 20`,
    [id]
  );

  return {
    name: staffName,
    trustScore: properties.trust_score ?? 100,
    riskLevel: (properties.trust_score ?? 100) < 40 ? 'CRITICAL'
      : (properties.trust_score ?? 100) < 60 ? 'HIGH' : 'NORMAL',
    incidentHistory: relRes.rows,
    properties,
  };
}

// ─── Graph Context for AI System Prompt ──────────────────────────────────────

export async function getGraphContextForAI() {
  try {
    const [staffRisk, hotspots] = await Promise.all([
      getHighRiskStaff(5),
      getCameraHotspots(),
    ]);

    if (!staffRisk.length && !hotspots.length) return '';

    const lines = [
      '[KNOWLEDGE GRAPH]',
      'HIGH RISK STAFF:',
      ...staffRisk.map(s =>
        `  ${s.name}: trust=${s.trust_score}/100, ${s.incident_count} incidents`
      ),
      'CAMERA HOTSPOTS:',
      ...hotspots.slice(0, 5).map(c =>
        `  ${c.camera}: ${c.total_incidents} incidents, avg confidence ${Number(c.avg_confidence || 0).toFixed(2)}`
      ),
    ];
    return lines.join('\n');
  } catch {
    return '';
  }
}
