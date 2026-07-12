-- ═══════════════════════════════════════════════════════════════
-- ZEARN OS v4.0 — Complete Database Setup
-- Run ONCE against your Supabase/Neon PostgreSQL database
-- psql $DATABASE_URL -f scripts/setup.sql
-- ═══════════════════════════════════════════════════════════════

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ── Knowledge ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS knowledge (
  id         BIGSERIAL PRIMARY KEY,
  fact       TEXT NOT NULL,
  source     TEXT DEFAULT 'manual',
  category   TEXT DEFAULT 'general',
  confidence FLOAT DEFAULT 0.8,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_fact ON knowledge(SUBSTRING(fact, 1, 120));
CREATE INDEX IF NOT EXISTS idx_knowledge_fts ON knowledge USING gin(to_tsvector('english', fact));
CREATE INDEX IF NOT EXISTS idx_knowledge_cat ON knowledge(category);

-- ── User Memory ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_memory (
  id          SERIAL PRIMARY KEY,
  session_id  TEXT NOT NULL,
  memory_type TEXT DEFAULT 'fact',
  content     TEXT NOT NULL,
  importance  INTEGER DEFAULT 5,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_memory_session ON user_memory(session_id);

CREATE TABLE IF NOT EXISTS user_profiles (
  session_id         TEXT PRIMARY KEY,
  name               TEXT,
  location           TEXT,
  occupation         TEXT,
  expertise_level    TEXT DEFAULT 'unknown',
  interests          TEXT[] DEFAULT '{}',
  goals              TEXT[] DEFAULT '{}',
  total_conversations INTEGER DEFAULT 0,
  updated_at         TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversation_summaries (
  id              SERIAL PRIMARY KEY,
  session_id      TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  summary         TEXT NOT NULL,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conv_summary_session ON conversation_summaries(session_id);

-- ── Curiosity / Thoughts ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS zearn_thoughts (
  id         SERIAL PRIMARY KEY,
  thought    TEXT NOT NULL,
  source     TEXT DEFAULT 'curiosity',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS curiosity_topics (
  id          SERIAL PRIMARY KEY,
  topic       TEXT NOT NULL UNIQUE,
  priority    INTEGER DEFAULT 5,
  last_learned TIMESTAMPTZ,
  learn_count  INTEGER DEFAULT 0
);

-- ── Vision / Security ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS vision_events (
  id          SERIAL PRIMARY KEY,
  session_id  TEXT,
  camera_id   TEXT,
  mode        TEXT,
  severity    TEXT DEFAULT 'info',
  description TEXT,
  evidence    TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vision_session ON vision_events(session_id);

CREATE TABLE IF NOT EXISTS business_persons (
  id            SERIAL PRIMARY KEY,
  session_id    TEXT NOT NULL,
  name          TEXT DEFAULT 'Unknown',
  role          TEXT DEFAULT 'staff',
  trust_score   INTEGER DEFAULT 100,
  incident_count INTEGER DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS goods_movements (
  id           SERIAL PRIMARY KEY,
  session_id   TEXT NOT NULL,
  direction    TEXT,
  items        TEXT,
  quantity     TEXT,
  authorized_by TEXT,
  camera_id    TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── MCP Gateway ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS mcp_servers (
  id         SERIAL PRIMARY KEY,
  session_id TEXT NOT NULL,
  name       TEXT NOT NULL,
  type       TEXT NOT NULL,
  config     JSONB NOT NULL,
  enabled    BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(session_id, name)
);

CREATE TABLE IF NOT EXISTS mcp_permissions (
  id          SERIAL PRIMARY KEY,
  session_id  TEXT NOT NULL,
  server_name TEXT NOT NULL,
  tool_name   TEXT NOT NULL,
  risk_level  TEXT DEFAULT 'low',
  auto_approve BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(session_id, server_name, tool_name)
);

CREATE TABLE IF NOT EXISTS mcp_audit_log (
  id             SERIAL PRIMARY KEY,
  session_id     TEXT NOT NULL,
  server_name    TEXT,
  tool_name      TEXT,
  input          JSONB,
  output_summary TEXT,
  status         TEXT,
  risk_level     TEXT,
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mcp_pending_approvals (
  id          SERIAL PRIMARY KEY,
  session_id  TEXT NOT NULL,
  server_name TEXT,
  tool_name   TEXT,
  input       JSONB,
  risk_level  TEXT,
  status      TEXT DEFAULT 'pending',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_mcp_pending ON mcp_pending_approvals(session_id, status);

-- ── Web Crawler Cache ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS crawl_cache (
  id          SERIAL PRIMARY KEY,
  url         TEXT NOT NULL UNIQUE,
  platform    TEXT,
  content     TEXT,
  crawled_at  TIMESTAMPTZ DEFAULT NOW(),
  expires_at  TIMESTAMPTZ DEFAULT NOW() + INTERVAL '6 hours',
  hit_count   INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_crawl_url ON crawl_cache(url);

-- ── Security System ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS zearn_users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email          TEXT UNIQUE,
  phone          TEXT UNIQUE,
  password_hash  TEXT,
  display_name   TEXT,
  role           TEXT DEFAULT 'user',
  org_id         TEXT,
  mfa_secret     TEXT,
  mfa_enabled    BOOLEAN DEFAULT FALSE,
  oauth_provider TEXT,
  oauth_id       TEXT,
  email_verified BOOLEAN DEFAULT FALSE,
  is_active      BOOLEAN DEFAULT TRUE,
  failed_logins  INTEGER DEFAULT 0,
  locked_until   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  last_login     TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS zearn_sessions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID REFERENCES zearn_users(id) ON DELETE CASCADE,
  session_token       TEXT UNIQUE NOT NULL,
  device_fingerprint  TEXT,
  ip_address          TEXT,
  user_agent          TEXT,
  is_active           BOOLEAN DEFAULT TRUE,
  last_activity       TIMESTAMPTZ DEFAULT NOW(),
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  expires_at          TIMESTAMPTZ DEFAULT NOW() + INTERVAL '30 days'
);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON zearn_sessions(session_token);

CREATE TABLE IF NOT EXISTS zearn_roles (
  id          SERIAL PRIMARY KEY,
  name        TEXT UNIQUE NOT NULL,
  permissions JSONB DEFAULT '[]'
);
INSERT INTO zearn_roles (name, permissions) VALUES
  ('admin',    '["*"]'),
  ('business', '["camera","security","reports","mcp"]'),
  ('student',  '["chat","education","notebook"]'),
  ('user',     '["chat","notebook"]')
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS zearn_mfa_codes (
  id         SERIAL PRIMARY KEY,
  user_id    UUID REFERENCES zearn_users(id) ON DELETE CASCADE,
  code       TEXT NOT NULL,
  type       TEXT DEFAULT 'sms',
  used       BOOLEAN DEFAULT FALSE,
  expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '10 minutes',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS zearn_security_events (
  id                  SERIAL PRIMARY KEY,
  user_id             UUID,
  session_id          UUID,
  event_type          TEXT NOT NULL,
  severity            TEXT DEFAULT 'info',
  description         TEXT,
  ip_address          TEXT,
  device_fingerprint  TEXT,
  metadata            JSONB,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sec_events_user ON zearn_security_events(user_id);

CREATE TABLE IF NOT EXISTS zearn_device_registry (
  id           SERIAL PRIMARY KEY,
  user_id      UUID REFERENCES zearn_users(id) ON DELETE CASCADE,
  fingerprint  TEXT NOT NULL,
  device_name  TEXT,
  trusted      BOOLEAN DEFAULT FALSE,
  first_seen   TIMESTAMPTZ DEFAULT NOW(),
  last_seen    TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, fingerprint)
);

CREATE TABLE IF NOT EXISTS zearn_rate_limits (
  id           SERIAL PRIMARY KEY,
  key          TEXT NOT NULL UNIQUE,
  count        INTEGER DEFAULT 1,
  window_start TIMESTAMPTZ DEFAULT NOW()
);

-- ── Analytics ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS analytics_events (
  id          BIGSERIAL PRIMARY KEY,
  session_id  TEXT NOT NULL,
  user_id     TEXT,
  event_type  TEXT NOT NULL,
  properties  JSONB DEFAULT '{}',
  page        TEXT,
  mode        TEXT,
  agent       TEXT,
  duration_ms INTEGER,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_analytics_session ON analytics_events(session_id);
CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at);

CREATE TABLE IF NOT EXISTS analytics_daily (
  id        SERIAL PRIMARY KEY,
  date      DATE DEFAULT CURRENT_DATE,
  metric    TEXT NOT NULL,
  value     NUMERIC DEFAULT 0,
  breakdown JSONB DEFAULT '{}',
  UNIQUE(date, metric)
);

CREATE TABLE IF NOT EXISTS user_behavior (
  id               SERIAL PRIMARY KEY,
  session_id       TEXT NOT NULL UNIQUE,
  first_seen       TIMESTAMPTZ DEFAULT NOW(),
  last_seen        TIMESTAMPTZ DEFAULT NOW(),
  total_messages   INTEGER DEFAULT 0,
  total_sessions   INTEGER DEFAULT 1,
  top_modes        TEXT[] DEFAULT '{}',
  engagement_score NUMERIC DEFAULT 50,
  churn_risk       NUMERIC DEFAULT 0
);

-- ── Network Monitor ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS network_nodes (
  id              SERIAL PRIMARY KEY,
  org_id          TEXT DEFAULT 'default',
  name            TEXT NOT NULL,
  ip              TEXT NOT NULL,
  type            TEXT DEFAULT 'device',
  category        TEXT DEFAULT 'other',
  status          TEXT DEFAULT 'unknown',
  last_ping       TIMESTAMPTZ,
  avg_latency_ms  INTEGER DEFAULT 0,
  uptime_percent  NUMERIC DEFAULT 0,
  ping_count      INTEGER DEFAULT 0,
  fail_count      INTEGER DEFAULT 0,
  metadata        JSONB DEFAULT '{}',
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(org_id, ip)
);

CREATE TABLE IF NOT EXISTS network_ping_log (
  id          BIGSERIAL PRIMARY KEY,
  node_id     INTEGER REFERENCES network_nodes(id) ON DELETE CASCADE,
  latency_ms  INTEGER,
  success     BOOLEAN,
  error       TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ping_log_node ON network_ping_log(node_id);

CREATE TABLE IF NOT EXISTS network_alerts (
  id          SERIAL PRIMARY KEY,
  node_id     INTEGER REFERENCES network_nodes(id) ON DELETE CASCADE,
  alert_type  TEXT,
  message     TEXT,
  severity    TEXT DEFAULT 'medium',
  resolved    BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS rootnet_nodes (
  id               SERIAL PRIMARY KEY,
  node_id          TEXT UNIQUE NOT NULL,
  name             TEXT,
  type             TEXT DEFAULT 'hub',
  location         TEXT,
  lat              NUMERIC,
  lng              NUMERIC,
  status           TEXT DEFAULT 'offline',
  lora_freq        NUMERIC DEFAULT 433.0,
  last_heartbeat   TIMESTAMPTZ,
  battery_percent  INTEGER,
  signal_strength  INTEGER,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ── Seed known devices ─────────────────────────────────────────
INSERT INTO network_nodes (name, ip, type, category, metadata) VALUES
  ('FiberHome HG6145F3', '192.168.1.1',   'router',   'network',  '{"manufacturer":"FiberHome","role":"primary"}'),
  ('Huawei HG8145V5',    '192.168.100.1', 'router',   'network',  '{"manufacturer":"Huawei","role":"backup"}'),
  ('HP EliteBook Hub',   '192.168.1.100', 'computer', 'compute',  '{"model":"HP EliteBook 650 G9","role":"main_hub"}'),
  ('Hikvision DS-7208',  '192.168.1.64',  'dvr',      'security', '{"model":"DS-7208HGHI-M1","serial":"AG5621061","channels":8}')
ON CONFLICT (org_id, ip) DO NOTHING;

-- ── Sentinel ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS technical_knowledge (
  id                BIGSERIAL PRIMARY KEY,
  fact              TEXT NOT NULL,
  subcategory       TEXT NOT NULL,
  source_name       TEXT,
  source_url        TEXT,
  version_tag       TEXT,
  confidence        REAL DEFAULT 0.8,
  is_breaking_change BOOLEAN DEFAULT FALSE,
  affects_zearn     BOOLEAN DEFAULT FALSE,
  times_referenced  INTEGER DEFAULT 0,
  crawled_by        TEXT,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tech_know_dedupe ON technical_knowledge(source_name, version_tag, fact);
CREATE INDEX IF NOT EXISTS idx_tech_know_fts ON technical_knowledge USING gin(to_tsvector('english', fact));

CREATE TABLE IF NOT EXISTS general_knowledge (
  id               BIGSERIAL PRIMARY KEY,
  fact             TEXT NOT NULL,
  category         TEXT DEFAULT 'general',
  source_url       TEXT,
  confidence       REAL DEFAULT 0.7,
  freshness_days   INTEGER DEFAULT 90,
  verified_at      TIMESTAMPTZ DEFAULT NOW(),
  times_referenced INTEGER DEFAULT 0,
  crawled_by       TEXT,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_gen_know_dedupe ON general_knowledge(fact);

SELECT 'ZEARN OS v4.0 database setup complete ✅' AS status;
