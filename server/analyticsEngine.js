/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ═══════════════════════════════════════════════════════════════
 * ZEARN AI — Analytics Engine
 * Real-time event tracking, user behavior analytics,
 * predictive models, admin dashboard data
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 * ═══════════════════════════════════════════════════════════════
 */

import { getPool } from './db.js';

// Shared pool (fixes connection exhaustion — see db.js header).
// 'pool' kept as the local name so every pool.query(...) call
// below this line works unchanged.
const pool = getPool();

export async function setupAnalyticsTables() {
  try {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS analytics_events (
      id BIGSERIAL PRIMARY KEY,
      session_id TEXT NOT NULL,
      user_id TEXT,
      event_type TEXT NOT NULL,
      properties JSONB DEFAULT '{}',
      page TEXT,
      mode TEXT,
      agent TEXT,
      duration_ms INTEGER,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS analytics_daily (
      id SERIAL PRIMARY KEY,
      date DATE DEFAULT CURRENT_DATE,
      metric TEXT NOT NULL,
      value NUMERIC DEFAULT 0,
      breakdown JSONB DEFAULT '{}',
      UNIQUE(date, metric)
    );

    CREATE TABLE IF NOT EXISTS user_behavior (
      id SERIAL PRIMARY KEY,
      session_id TEXT NOT NULL UNIQUE,
      first_seen TIMESTAMPTZ DEFAULT NOW(),
      last_seen TIMESTAMPTZ DEFAULT NOW(),
      total_messages INTEGER DEFAULT 0,
      total_sessions INTEGER DEFAULT 1,
      top_modes TEXT[] DEFAULT '{}',
      top_agents TEXT[] DEFAULT '{}',
      avg_session_min NUMERIC DEFAULT 0,
      engagement_score NUMERIC DEFAULT 50,
      churn_risk NUMERIC DEFAULT 0,
      topics TEXT[] DEFAULT '{}',
      retention_days INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS analytics_alerts (
      id SERIAL PRIMARY KEY,
      alert_type TEXT,
      metric TEXT,
      threshold NUMERIC,
      current_value NUMERIC,
      message TEXT,
      severity TEXT DEFAULT 'info',
      resolved BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_events_session ON analytics_events(session_id);
    CREATE INDEX IF NOT EXISTS idx_events_type ON analytics_events(event_type);
    CREATE INDEX IF NOT EXISTS idx_events_created ON analytics_events(created_at);
    CREATE INDEX IF NOT EXISTS idx_daily_date ON analytics_daily(date);
  `);
    console.log('✅ Analytics tables ready');
  } catch (e) {
    console.error('[Analytics] Table setup failed — analytics events are not being stored:', e.message);
    throw e;
  }
}

// ── Track event ───────────────────────────────────────────────
export async function trackEvent(sessionId, eventType, properties = {}) {
  try {
    await pool.query(
      `INSERT INTO analytics_events (session_id, user_id, event_type, properties, page, mode, agent, duration_ms)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        sessionId,
        properties.userId || null,
        eventType,
        JSON.stringify(properties),
        properties.page || null,
        properties.mode || null,
        properties.agent || null,
        properties.duration || null,
      ]
    );

    // Update user behavior in background
    setImmediate(() => updateUserBehavior(sessionId, eventType, properties).catch(() => {}));

    // Update daily metric
    setImmediate(() => updateDailyMetric(eventType).catch(() => {}));
  } catch {}
}

async function updateUserBehavior(sessionId, eventType, props) {
  await pool.query(`
    INSERT INTO user_behavior (session_id, last_seen, total_messages)
    VALUES ($1, NOW(), CASE WHEN $2 = 'CHAT_MESSAGE' THEN 1 ELSE 0 END)
    ON CONFLICT (session_id) DO UPDATE SET
      last_seen = NOW(),
      total_messages = user_behavior.total_messages + CASE WHEN $2 = 'CHAT_MESSAGE' THEN 1 ELSE 0 END,
      top_modes = CASE WHEN $3 IS NOT NULL AND NOT (user_behavior.top_modes @> ARRAY[$3::TEXT])
        THEN array_append(user_behavior.top_modes, $3::TEXT)
        ELSE user_behavior.top_modes END
  `, [sessionId, eventType, props.mode || null]);
}

async function updateDailyMetric(eventType) {
  await pool.query(`
    INSERT INTO analytics_daily (date, metric, value)
    VALUES (CURRENT_DATE, $1, 1)
    ON CONFLICT (date, metric) DO UPDATE SET value = analytics_daily.value + 1`,
    [eventType]
  );
  await pool.query(`
    INSERT INTO analytics_daily (date, metric, value)
    VALUES (CURRENT_DATE, 'TOTAL_EVENTS', 1)
    ON CONFLICT (date, metric) DO UPDATE SET value = analytics_daily.value + 1`
  );
}

// ── Get dashboard stats ───────────────────────────────────────
export async function getDashboardStats() {
  const [
    todayEvents, weeklyTrend, topModes, topAgents,
    activeSessions, msgCount, behaviorStats, recentEvents
  ] = await Promise.all([
    // Today's event counts
    pool.query(`
      SELECT event_type, COUNT(*) as count
      FROM analytics_events WHERE created_at > NOW() - INTERVAL '24 hours'
      GROUP BY event_type ORDER BY count DESC LIMIT 15`),

    // 7-day trend
    pool.query(`
      SELECT date, SUM(value) as total
      FROM analytics_daily
      WHERE date >= CURRENT_DATE - 7 AND metric = 'TOTAL_EVENTS'
      GROUP BY date ORDER BY date`),

    // Top modes
    pool.query(`
      SELECT mode, COUNT(*) as count
      FROM analytics_events
      WHERE mode IS NOT NULL AND created_at > NOW() - INTERVAL '7 days'
      GROUP BY mode ORDER BY count DESC LIMIT 8`),

    // Top agents
    pool.query(`
      SELECT agent, COUNT(*) as count
      FROM analytics_events
      WHERE agent IS NOT NULL AND created_at > NOW() - INTERVAL '7 days'
      GROUP BY agent ORDER BY count DESC LIMIT 8`),

    // Active sessions (last 30 min)
    pool.query(`
      SELECT COUNT(DISTINCT session_id) as count
      FROM analytics_events WHERE created_at > NOW() - INTERVAL '30 minutes'`),

    // Total messages today
    pool.query(`
      SELECT COUNT(*) as count FROM analytics_events
      WHERE event_type='CHAT_MESSAGE' AND created_at > CURRENT_DATE`),

    // Behavior summary
    pool.query(`
      SELECT
        COUNT(*) as total_users,
        AVG(engagement_score) as avg_engagement,
        AVG(churn_risk) as avg_churn_risk,
        SUM(total_messages) as total_msgs,
        MAX(retention_days) as max_retention
      FROM user_behavior`),

    // Recent events
    pool.query(`
      SELECT session_id, event_type, properties, created_at
      FROM analytics_events ORDER BY created_at DESC LIMIT 20`),
  ]);

  return {
    today: {
      events: todayEvents.rows,
      activeSessions: parseInt(activeSessions.rows[0]?.count || 0),
      messages: parseInt(msgCount.rows[0]?.count || 0),
    },
    trend: weeklyTrend.rows,
    topModes: topModes.rows,
    topAgents: topAgents.rows,
    behavior: behaviorStats.rows[0],
    recentEvents: recentEvents.rows,
  };
}

// ── Engagement score ──────────────────────────────────────────
export async function calculateEngagementScore(sessionId) {
  const r = await pool.query(
    'SELECT * FROM user_behavior WHERE session_id=$1', [sessionId]
  );
  if (!r.rows.length) return 50;
  const u = r.rows[0];

  let score = 50;
  if (u.total_messages > 50) score += 20;
  else if (u.total_messages > 10) score += 10;
  if (u.total_sessions > 5) score += 10;
  if (u.retention_days > 7) score += 10;
  if (u.avg_session_min > 10) score += 10;

  const daysSinceLastSeen = (Date.now() - new Date(u.last_seen)) / 86400000;
  if (daysSinceLastSeen > 7) score -= 20;
  if (daysSinceLastSeen > 14) score -= 20;

  score = Math.max(0, Math.min(100, score));
  const churnRisk = 100 - score;

  await pool.query(
    'UPDATE user_behavior SET engagement_score=$1, churn_risk=$2 WHERE session_id=$3',
    [score, churnRisk, sessionId]
  );
  return score;
}

// ── Prediction: will user return? ─────────────────────────────
export async function predictChurn(sessionId) {
  const r = await pool.query('SELECT * FROM user_behavior WHERE session_id=$1', [sessionId]);
  if (!r.rows.length) return { riskLevel: 'unknown', score: 50 };
  const u = r.rows[0];
  const daysSince = (Date.now() - new Date(u.last_seen)) / 86400000;

  let risk = 50;
  if (daysSince > 14) risk += 40;
  else if (daysSince > 7) risk += 20;
  if (u.total_messages < 3) risk += 20;
  if (u.total_sessions < 2) risk += 10;
  risk = Math.min(100, risk);

  return {
    riskLevel: risk > 70 ? 'high' : risk > 40 ? 'medium' : 'low',
    score: risk,
    daysSinceLastSeen: Math.round(daysSince),
    recommendation: risk > 70
      ? 'Send re-engagement message'
      : risk > 40
      ? 'Monitor and offer assistance'
      : 'User engaged — continue normal experience',
  };
}

export async function getTopicAnalysis(sessionId) {
  const r = await pool.query(
    `SELECT properties->>'content' as content FROM analytics_events
     WHERE session_id=$1 AND event_type='CHAT_MESSAGE' ORDER BY created_at DESC LIMIT 20`,
    [sessionId]
  );
  const topics = {};
  const topicKeywords = {
    'Education': ['university', 'makerere', 'exam', 'hesfb', 'course', 'scholarship'],
    'Coding': ['code', 'bug', 'javascript', 'python', 'api', 'function', 'error'],
    'Security': ['camera', 'theft', 'alert', 'cctv', 'hikvision', 'security'],
    'AgriBridge': ['farm', 'crop', 'price', 'maize', 'coffee', 'farmer'],
    'Business': ['plan', 'revenue', 'market', 'startup', 'pitch'],
  };
  r.rows.forEach(row => {
    const text = (row.content || '').toLowerCase();
    for (const [topic, keywords] of Object.entries(topicKeywords)) {
      if (keywords.some(kw => text.includes(kw))) {
        topics[topic] = (topics[topic] || 0) + 1;
      }
    }
  });
  return Object.entries(topics).sort((a,b) => b[1]-a[1]).map(([topic, count]) => ({ topic, count }));
}

export { pool as analyticsPool };
