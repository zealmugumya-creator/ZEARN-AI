-- ============================================================
-- ZEARN OS v5.0 — Complete Merged PostgreSQL Schema
-- Combines: v4 existing tables + Phase 5/6 new tables
-- Creator: Mugumya Zeal · Kampala, Uganda
-- Safe to run multiple times (all CREATE IF NOT EXISTS)
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ─── V4 CORE: Knowledge Base ─────────────────────────────────────────────────
-- Original flat-fact store (kept for backward compat — RAG reads this)

CREATE TABLE IF NOT EXISTS knowledge (
  id          BIGSERIAL PRIMARY KEY,
  fact        TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT 'general',
  confidence  REAL DEFAULT 1.0,
  source      TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  last_accessed TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_fact ON knowledge(SUBSTRING(fact, 1, 120));
CREATE INDEX IF NOT EXISTS idx_knowledge_fts ON knowledge USING gin(to_tsvector('english', fact));
CREATE INDEX IF NOT EXISTS idx_knowledge_cat ON knowledge(category);

-- ─── V4 CORE: User Memory ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS user_memory (
  id          BIGSERIAL PRIMARY KEY,
  session_id  TEXT NOT NULL,
  memory_type TEXT NOT NULL,
  key         TEXT NOT NULL,
  value       TEXT NOT NULL,
  confidence  REAL DEFAULT 1.0,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (session_id, memory_type, key)
);
CREATE INDEX IF NOT EXISTS idx_memory_session ON user_memory(session_id);

CREATE TABLE IF NOT EXISTS user_profiles (
  session_id        TEXT PRIMARY KEY,
  display_name      TEXT,
  occupation        TEXT,
  location          TEXT,
  expertise_level   TEXT DEFAULT 'intermediate',
  interests         TEXT[] DEFAULT '{}',
  recent_topics     TEXT[] DEFAULT '{}',
  last_active       TIMESTAMPTZ DEFAULT NOW(),
  total_conversations INTEGER DEFAULT 0,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversation_summaries (
  id              BIGSERIAL PRIMARY KEY,
  session_id      TEXT NOT NULL,
  summary         TEXT NOT NULL,
  topics          TEXT[] DEFAULT '{}',
  message_count   INTEGER DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conv_session ON conversation_summaries(session_id, created_at DESC);

-- ─── V4 CORE: Thoughts & Curiosity ──────────────────────────────────────────

CREATE TABLE IF NOT EXISTS zearn_thoughts (
  id         BIGSERIAL PRIMARY KEY,
  thought    TEXT NOT NULL,
  context    TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS curiosity_topics (
  id          BIGSERIAL PRIMARY KEY,
  topic       TEXT NOT NULL,
  question    TEXT NOT NULL,
  answer      TEXT,
  answered    BOOLEAN DEFAULT FALSE,
  source      TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  answered_at TIMESTAMPTZ
);

-- ─── V4 CORE: Vision Events ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS vision_events (
  id          BIGSERIAL PRIMARY KEY,
  session_id  TEXT,
  camera_src  TEXT,
  mode        TEXT,
  analysis    TEXT,
  confidence  REAL,
  alert_sent  BOOLEAN DEFAULT FALSE,
  evidence    TEXT,
  frame_data  TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vision_time ON vision_events(created_at DESC);

-- ─── V4 CORE: Business / Goods Movements (original) ─────────────────────────

CREATE TABLE IF NOT EXISTS business_persons (
  id          BIGSERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  role        TEXT,
  trust_score INTEGER DEFAULT 100,
  incidents   INTEGER DEFAULT 0,
  notes       TEXT,
  session_id  TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS goods_movements (
  id           BIGSERIAL PRIMARY KEY,
  product      TEXT NOT NULL,
  movement     TEXT NOT NULL,
  quantity     TEXT,
  logged_by    TEXT,
  authorized   BOOLEAN DEFAULT TRUE,
  notes        TEXT,
  session_id   TEXT,
  logged_at    TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_goods_movements_time ON goods_movements(logged_at DESC);

-- ─── V4 CORE: MCP System ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS mcp_servers (
  id           BIGSERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  type         TEXT NOT NULL,
  config       JSONB DEFAULT '{}',
  enabled      BOOLEAN DEFAULT TRUE,
  last_used    TIMESTAMPTZ,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mcp_permissions (
  id          BIGSERIAL PRIMARY KEY,
  server_id   BIGINT REFERENCES mcp_servers(id) ON DELETE CASCADE,
  tool_name   TEXT NOT NULL,
  risk_level  TEXT DEFAULT 'low',
  auto_approve BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mcp_audit_log (
  id          BIGSERIAL PRIMARY KEY,
  server_id   BIGINT,
  tool_name   TEXT NOT NULL,
  input       JSONB,
  output      TEXT,
  status      TEXT DEFAULT 'ok',
  duration_ms INTEGER,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mcp_pending_approvals (
  id          BIGSERIAL PRIMARY KEY,
  server_id   BIGINT,
  tool_name   TEXT NOT NULL,
  input       JSONB,
  status      TEXT DEFAULT 'pending',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

-- ─── V4 CORE: Web Crawl Cache ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS crawl_cache (
  id          BIGSERIAL PRIMARY KEY,
  url         TEXT NOT NULL,
  platform    TEXT,
  content     TEXT,
  fetched_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(url)
);
CREATE INDEX IF NOT EXISTS idx_crawl_url ON crawl_cache(url);

-- ─── V4 CORE: Auth System ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS zearn_users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email         TEXT UNIQUE,
  phone         TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  display_name  TEXT,
  role          TEXT NOT NULL DEFAULT 'user'
    CHECK (role IN ('owner', 'manager', 'user', 'viewer', 'admin')),
  mfa_secret    TEXT,
  mfa_enabled   BOOLEAN DEFAULT FALSE,
  is_active     BOOLEAN DEFAULT TRUE,
  login_attempts INTEGER DEFAULT 0,
  locked_until   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_email ON zearn_users(email);
CREATE INDEX IF NOT EXISTS idx_users_phone ON zearn_users(phone);

CREATE TABLE IF NOT EXISTS zearn_sessions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID REFERENCES zearn_users(id) ON DELETE CASCADE,
  session_token   TEXT UNIQUE NOT NULL DEFAULT gen_random_uuid()::text,
  refresh_token   TEXT,
  device_info     JSONB DEFAULT '{}',
  ip_address      TEXT,
  is_active       BOOLEAN DEFAULT TRUE,
  expires_at      TIMESTAMPTZ DEFAULT NOW() + INTERVAL '30 days',
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  last_active     TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_token  ON zearn_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_sessions_user   ON zearn_sessions(user_id);

CREATE TABLE IF NOT EXISTS zearn_security_events (
  id          BIGSERIAL PRIMARY KEY,
  user_id     UUID REFERENCES zearn_users(id) ON DELETE SET NULL,
  event_type  TEXT NOT NULL,
  ip_address  TEXT,
  user_agent  TEXT,
  details     JSONB DEFAULT '{}',
  severity    TEXT DEFAULT 'info',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sec_events_time ON zearn_security_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sec_events_type ON zearn_security_events(event_type);

CREATE TABLE IF NOT EXISTS zearn_device_registry (
  id           BIGSERIAL PRIMARY KEY,
  user_id      UUID REFERENCES zearn_users(id) ON DELETE CASCADE,
  fingerprint  TEXT NOT NULL,
  device_name  TEXT,
  trusted      BOOLEAN DEFAULT FALSE,
  last_seen    TIMESTAMPTZ DEFAULT NOW(),
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, fingerprint)
);

CREATE TABLE IF NOT EXISTS zearn_mfa_codes (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID REFERENCES zearn_users(id) ON DELETE CASCADE,
  code       TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS zearn_rate_limits (
  key        TEXT PRIMARY KEY,
  count      INTEGER DEFAULT 0,
  window_end TIMESTAMPTZ DEFAULT NOW() + INTERVAL '1 hour'
);

-- ─── V4 CORE: Analytics ──────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS analytics_events (
  id          BIGSERIAL PRIMARY KEY,
  session_id  TEXT NOT NULL,
  user_id     UUID REFERENCES zearn_users(id) ON DELETE SET NULL,
  event_type  TEXT NOT NULL,
  mode        TEXT,
  agent       TEXT,
  metadata    JSONB DEFAULT '{}',
  duration_ms INTEGER,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_analytics_session ON analytics_events(session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_type    ON analytics_events(event_type, created_at DESC);

CREATE TABLE IF NOT EXISTS analytics_daily (
  date         DATE NOT NULL,
  metric       TEXT NOT NULL,
  value        REAL DEFAULT 0,
  updated_at   TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY  (date, metric)
);

-- ─── V4 CORE: Network Monitor ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS network_devices (
  id           BIGSERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  ip_address   TEXT NOT NULL,
  device_type  TEXT DEFAULT 'unknown',
  is_online    BOOLEAN DEFAULT FALSE,
  last_seen    TIMESTAMPTZ,
  uptime_pct   REAL DEFAULT 100,
  ping_ms      INTEGER,
  notes        TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(ip_address)
);

-- ─── PHASE 5 NEW: Knowledge Graph ────────────────────────────────────────────
-- Entity/relationship graph: STAFF ↔ CAMERA ↔ PRODUCT_CATEGORY ↔ LOCATION
-- Trust scores, incident hotspots, behavioural patterns

CREATE TABLE IF NOT EXISTS kg_entities (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type       TEXT NOT NULL,  -- STAFF | CAMERA | PRODUCT_CATEGORY | LOCATION | ASSET
  name       TEXT NOT NULL,
  properties JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (type, name)
);
CREATE INDEX IF NOT EXISTS idx_kg_entity_type ON kg_entities(type);

CREATE TABLE IF NOT EXISTS kg_relationships (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_entity_id    UUID NOT NULL REFERENCES kg_entities(id) ON DELETE CASCADE,
  to_entity_id      UUID NOT NULL REFERENCES kg_entities(id) ON DELETE CASCADE,
  relationship_type TEXT NOT NULL,
  weight            REAL DEFAULT 1.0,
  metadata          JSONB DEFAULT '{}',
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (from_entity_id, to_entity_id, relationship_type)
);
CREATE INDEX IF NOT EXISTS idx_kg_from ON kg_relationships(from_entity_id);
CREATE INDEX IF NOT EXISTS idx_kg_to   ON kg_relationships(to_entity_id);

-- ─── PHASE 5 NEW: Evidence Chain (APPEND-ONLY) ───────────────────────────────
-- Immutable security incident log.
-- Only human_action, reviewed_by, reviewed_at, acknowledged, acknowledged_by,
-- acknowledged_at may be updated — everything else is written once.

CREATE TABLE IF NOT EXISTS evidence_chain (
  incident_id      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  detected_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  camera_channel   TEXT NOT NULL,
  incident_type    TEXT NOT NULL,
  frame_reference  TEXT,
  ai_reasoning     TEXT NOT NULL,
  confidence_score REAL NOT NULL CHECK (confidence_score BETWEEN 0 AND 1),
  alert_level      TEXT NOT NULL
    CHECK (alert_level IN ('SILENT','LOW','MEDIUM','HIGH','CRITICAL')),
  staff_name       TEXT,
  metadata         JSONB DEFAULT '{}',
  human_action     TEXT,
  reviewed_by      TEXT,
  reviewed_at      TIMESTAMPTZ,
  acknowledged     BOOLEAN DEFAULT FALSE,
  acknowledged_by  TEXT,
  acknowledged_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_evidence_time    ON evidence_chain(detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_evidence_level   ON evidence_chain(alert_level);
CREATE INDEX IF NOT EXISTS idx_evidence_staff   ON evidence_chain(staff_name);
CREATE INDEX IF NOT EXISTS idx_evidence_camera  ON evidence_chain(camera_channel);
CREATE INDEX IF NOT EXISTS idx_evidence_unacked
  ON evidence_chain(acknowledged, alert_level) WHERE NOT acknowledged;

-- ─── PHASE 5 NEW: Goods Ledger (enhanced, links to evidence_chain) ───────────
-- Coexists with v4 goods_movements. New code uses goods_ledger.
-- goods_movements preserved for backward compat.

CREATE TABLE IF NOT EXISTS goods_ledger (
  id              BIGSERIAL PRIMARY KEY,
  movement_type   TEXT NOT NULL
    CHECK (movement_type IN ('IN', 'OUT', 'TRANSFER', 'ADJUSTMENT')),
  product_name    TEXT NOT NULL,
  quantity        REAL NOT NULL,
  unit            TEXT NOT NULL DEFAULT 'units',
  logged_by       TEXT NOT NULL,
  notes           TEXT DEFAULT '',
  authorized      BOOLEAN DEFAULT TRUE,
  reference_num   TEXT,
  linked_incident UUID REFERENCES evidence_chain(incident_id),
  logged_at       TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_goods_ledger_time
  ON goods_ledger(logged_at DESC);
CREATE INDEX IF NOT EXISTS idx_goods_ledger_product
  ON goods_ledger(product_name);
CREATE INDEX IF NOT EXISTS idx_goods_ledger_unauthorized
  ON goods_ledger(authorized) WHERE NOT authorized;

-- ─── PHASE 2 NEW: Sentinel ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS sentinel_runs (
  id          BIGSERIAL PRIMARY KEY,
  component   TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('OK','WARNING','ERROR','SKIPPED')),
  duration_ms INTEGER,
  details     JSONB DEFAULT '{}',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tracked_dependencies (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  package_name    TEXT NOT NULL,
  ecosystem       TEXT NOT NULL CHECK (ecosystem IN ('python','npm','api')),
  current_version TEXT,
  latest_version  TEXT,
  has_update      BOOLEAN DEFAULT FALSE,
  has_cve         BOOLEAN DEFAULT FALSE,
  cve_details     TEXT,
  last_checked    TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (package_name, ecosystem)
);

CREATE TABLE IF NOT EXISTS circuit_breaker_state (
  component     TEXT PRIMARY KEY,
  state         TEXT NOT NULL DEFAULT 'CLOSED'
    CHECK (state IN ('CLOSED','OPEN','HALF_OPEN')),
  failure_count INTEGER DEFAULT 0,
  last_failure  TIMESTAMPTZ,
  opened_at     TIMESTAMPTZ,
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS canary_results (
  id          BIGSERIAL PRIMARY KEY,
  query_id    TEXT NOT NULL,
  passed      BOOLEAN NOT NULL,
  response    TEXT,
  latency_ms  INTEGER,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS provider_cascade_config (
  provider       TEXT PRIMARY KEY,
  priority       INTEGER NOT NULL,
  enabled        BOOLEAN DEFAULT TRUE,
  avg_latency_ms INTEGER,
  error_rate     REAL DEFAULT 0.0,
  last_updated   TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Seed Data ────────────────────────────────────────────────────────────────

INSERT INTO provider_cascade_config (provider, priority) VALUES
  ('grok',     1), ('groq',     2), ('gemini',   3),
  ('together', 4), ('mistral',  5), ('cohere',   6), ('openai',   7)
ON CONFLICT (provider) DO NOTHING;

INSERT INTO tracked_dependencies (package_name, ecosystem, current_version) VALUES
  ('fastapi',     'python', '0.111.0'), ('asyncpg',    'python', '0.29.0'),
  ('bcrypt',      'python', '4.1.3'),   ('express',    'npm',    '4.19.2'),
  ('jsonwebtoken','npm',    '9.0.2'),   ('nodemailer', 'npm',    '6.9.13'),
  ('grok-api',    'api',    'v1'),      ('gemini-api', 'api',    'v1beta'),
  ('openai-api',  'api',    'v1')
ON CONFLICT (package_name, ecosystem) DO NOTHING;

-- Seed business security knowledge into the RAG knowledge table
INSERT INTO knowledge (category, fact, confidence, source) VALUES
  ('system',   'ZEARN OS is an AI Business Operating System built by Mugumya Zeal (Levi) in Kampala, Uganda. It provides security monitoring, business intelligence, inventory tracking, and AI assistance for wholesale and retail businesses.', 1.0, 'system'),
  ('hardware', 'ZEARN monitors two Hikvision DVRs: DS-7208HGHI-M1 (8-channel) and DS-7216HGHI-F2 (16-channel, 2TB). RTSP URL format: rtsp://admin:PASSWORD@DVR_IP:554/Streaming/Channels/CH01', 1.0, 'hardware'),
  ('business', 'Cash desk protocol: must never be left unattended when cash is visible. ZEARN monitors with a 30-second alert timer. Unattended cash triggers CRITICAL alert immediately.', 1.0, 'security_policy'),
  ('business', 'Stock theft indicators: staff making 5+ trips to stock room in one hour, carrying items without logging, items disappearing without sales record, consuming stock without purchase.', 1.0, 'security_policy'),
  ('location', 'ZEARN operates in Kampala, Uganda (UTC+3/EAT). Business hours 07:00-20:00 EAT. WhatsApp alerts go to MTN Uganda +256755966690. Power outages common — system auto-recovers.', 1.0, 'system'),
  ('security', 'ZEARN alert levels: SILENT (<0.40 confidence, log only), LOW (0.40-0.65, shift report), HIGH (0.65-0.80, manager WhatsApp), CRITICAL (>0.80, all channels + acknowledgment required every 5 min until acked).', 1.0, 'security_policy'),
  ('security', 'ZEARN evidence chain is append-only and immutable. Every incident is written once with plain-language AI reasoning, confidence score, and camera reference. Defensible in HR disputes and police reports.', 1.0, 'system')
ON CONFLICT DO NOTHING;

-- ─── Auto-update Triggers ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'kg_entities_updated_at') THEN
    CREATE TRIGGER kg_entities_updated_at
      BEFORE UPDATE ON kg_entities
      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'kg_relationships_updated_at') THEN
    CREATE TRIGGER kg_relationships_updated_at
      BEFORE UPDATE ON kg_relationships
      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'zearn_users_updated_at') THEN
    CREATE TRIGGER zearn_users_updated_at
      BEFORE UPDATE ON zearn_users
      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
  END IF;
END $$;
