-- ════════════════════════════════════════════════════════════════
-- ZEARN SENTINEL — Database Schema
-- schema/sentinel_schema.sql
-- ════════════════════════════════════════════════════════════════
-- This is the PERMANENT layer. Crawler workers are disposable —
-- they can run on GitHub Actions, an Oracle VM, or Render, die,
-- restart, or move hosts entirely. This schema is what survives.
--
-- Run once against your existing ZEARN OS PostgreSQL database:
--   psql $DATABASE_URL -f schema/sentinel_schema.sql
-- ════════════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ────────────────────────────────────────────────────────────────
-- KNOWLEDGE — split into separate categories per your requirement
-- technical_knowledge vs general_knowledge, never mixed
-- ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS technical_knowledge (
  id BIGSERIAL PRIMARY KEY,
  fact TEXT NOT NULL,
  subcategory TEXT NOT NULL,     -- 'pypi','npm','github','api_changelog','cve'
  source_name TEXT,              -- e.g. 'fastapi', 'google-generativeai', 'xai/grok'
  source_url TEXT,
  version_tag TEXT,               -- e.g. '0.115.0' if version-specific
  confidence REAL DEFAULT 0.8,
  is_breaking_change BOOLEAN DEFAULT FALSE,
  affects_zearn BOOLEAN DEFAULT FALSE,   -- true if this lib is in Zearn's own deps
  superseded_by BIGINT REFERENCES technical_knowledge(id),  -- chain of corrections
  times_referenced INTEGER DEFAULT 0,
  last_referenced TIMESTAMPTZ,
  crawled_by TEXT,                -- which runner found this (github_actions/oracle_vm/render)
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_tech_know_fts ON technical_knowledge USING gin(to_tsvector('english', fact));
CREATE INDEX idx_tech_know_source ON technical_knowledge(source_name);
CREATE INDEX idx_tech_know_subcat ON technical_knowledge(subcategory);
CREATE UNIQUE INDEX idx_tech_know_dedupe ON technical_knowledge(source_name, version_tag, fact);

CREATE TABLE IF NOT EXISTS general_knowledge (
  id BIGSERIAL PRIMARY KEY,
  fact TEXT NOT NULL,
  category TEXT DEFAULT 'general',   -- 'uganda','africa','world','science', etc
  source_url TEXT,
  confidence REAL DEFAULT 0.7,
  freshness_days INTEGER DEFAULT 90,  -- how long before this needs re-verification
  verified_at TIMESTAMPTZ DEFAULT NOW(),
  superseded_by BIGINT REFERENCES general_knowledge(id),
  times_referenced INTEGER DEFAULT 0,
  last_referenced TIMESTAMPTZ,
  crawled_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_gen_know_fts ON general_knowledge USING gin(to_tsvector('english', fact));
CREATE INDEX idx_gen_know_cat ON general_knowledge(category);
CREATE UNIQUE INDEX idx_gen_know_dedupe ON general_knowledge(fact);

-- ────────────────────────────────────────────────────────────────
-- DEPENDENCY WATCHER — tracks Zearn's own libraries specifically
-- ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS tracked_dependencies (
  id SERIAL PRIMARY KEY,
  ecosystem TEXT NOT NULL CHECK(ecosystem IN ('pypi','npm','api_provider')),
  package_name TEXT NOT NULL,
  current_version_used TEXT,       -- what Zearn currently pins/uses
  latest_known_version TEXT,
  latest_checked_at TIMESTAMPTZ,
  changelog_url TEXT,
  is_critical BOOLEAN DEFAULT TRUE, -- true = breaking changes here can break Zearn
  check_frequency_minutes INTEGER DEFAULT 60,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(ecosystem, package_name)
);

-- Seed with Zearn's actual dependencies
INSERT INTO tracked_dependencies (ecosystem, package_name, is_critical, changelog_url) VALUES
  ('pypi', 'fastapi',            TRUE,  'https://github.com/fastapi/fastapi/releases'),
  ('pypi', 'asyncpg',            TRUE,  'https://github.com/MagicStack/asyncpg/releases'),
  ('pypi', 'google-generativeai',TRUE,  'https://github.com/google-gemini/generative-ai-python/releases'),
  ('pypi', 'pydantic',           TRUE,  'https://github.com/pydantic/pydantic/releases'),
  ('pypi', 'bcrypt',             FALSE, 'https://github.com/pyca/bcrypt/releases'),
  ('pypi', 'PyJWT',              TRUE,  'https://github.com/jpadilla/pyjwt/releases'),
  ('npm',  'express',            TRUE,  'https://github.com/expressjs/express/releases'),
  ('npm',  'pg',                 TRUE,  'https://github.com/brianc/node-postgres/releases'),
  ('api_provider', 'xai-grok',   TRUE,  'https://docs.x.ai/docs/changelog'),
  ('api_provider', 'openai',     TRUE,  'https://platform.openai.com/docs/changelog'),
  ('api_provider', 'gemini',     TRUE,  'https://ai.google.dev/gemini-api/docs/changelog'),
  ('api_provider', 'groq',       TRUE,  'https://console.groq.com/docs/changelog')
ON CONFLICT (ecosystem, package_name) DO NOTHING;

-- ────────────────────────────────────────────────────────────────
-- CHANGE EVENTS — every detected change, before it becomes a PR
-- ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS dependency_change_events (
  id BIGSERIAL PRIMARY KEY,
  dependency_id INTEGER REFERENCES tracked_dependencies(id),
  old_version TEXT,
  new_version TEXT,
  change_summary TEXT,
  is_breaking BOOLEAN DEFAULT FALSE,
  severity TEXT DEFAULT 'info' CHECK(severity IN ('info','minor','major','critical')),
  pr_url TEXT,                    -- filled in once a PR is opened
  pr_status TEXT DEFAULT 'none' CHECK(pr_status IN ('none','opened','merged','closed','rejected')),
  detected_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_change_events_dep ON dependency_change_events(dependency_id);
CREATE INDEX idx_change_events_status ON dependency_change_events(pr_status);

-- ────────────────────────────────────────────────────────────────
-- CANARY TESTS — fixed questions run regularly to detect regression
-- ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS canary_queries (
  id SERIAL PRIMARY KEY,
  query_text TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  expected_keywords TEXT[],        -- words that SHOULD appear in a good answer
  forbidden_keywords TEXT[],       -- words that should NEVER appear (e.g. "error","undefined")
  baseline_response TEXT,          -- last known-good response, for diffing
  baseline_response_time_ms INTEGER,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS canary_runs (
  id BIGSERIAL PRIMARY KEY,
  canary_id INTEGER REFERENCES canary_queries(id),
  response_text TEXT,
  response_time_ms INTEGER,
  passed BOOLEAN,
  failure_reason TEXT,
  provider_used TEXT,
  run_by TEXT,                     -- which runner executed this
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_canary_runs_canary ON canary_runs(canary_id, created_at DESC);

-- ────────────────────────────────────────────────────────────────
-- SECURITY SWEEPS — CVEs, leaked secrets, anomaly findings
-- ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS security_findings (
  id BIGSERIAL PRIMARY KEY,
  finding_type TEXT NOT NULL CHECK(finding_type IN ('cve','leaked_secret','anomaly','config_drift','permission_issue')),
  severity TEXT DEFAULT 'low' CHECK(severity IN ('low','medium','high','critical')),
  package_name TEXT,
  description TEXT NOT NULL,
  cve_id TEXT,
  remediation TEXT,
  status TEXT DEFAULT 'open' CHECK(status IN ('open','acknowledged','fixed','false_positive')),
  detected_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX idx_security_status ON security_findings(status, severity);

-- ────────────────────────────────────────────────────────────────
-- CIRCUIT BREAKER — the most important safety table in this schema
-- ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS sentinel_circuit_breaker (
  id SERIAL PRIMARY KEY,
  component TEXT NOT NULL UNIQUE,   -- 'dependency_watcher','knowledge_crawler', etc
  status TEXT DEFAULT 'closed' CHECK(status IN ('closed','open','half_open')),
  -- closed = running normally, open = disabled due to errors, half_open = testing recovery
  error_count_window INTEGER DEFAULT 0,
  error_threshold INTEGER DEFAULT 5,   -- trip breaker after N errors in window
  window_minutes INTEGER DEFAULT 30,
  last_error TEXT,
  last_error_at TIMESTAMPTZ,
  opened_at TIMESTAMPTZ,
  auto_reset_after_minutes INTEGER DEFAULT 60,
  total_trips INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO sentinel_circuit_breaker (component, error_threshold) VALUES
  ('dependency_watcher', 5),
  ('knowledge_crawler_technical', 8),
  ('knowledge_crawler_general', 8),
  ('canary_runner', 3),
  ('security_sweep', 5),
  ('cost_auditor', 5),
  ('knowledge_pruner', 5)
ON CONFLICT (component) DO NOTHING;

-- ────────────────────────────────────────────────────────────────
-- RUNNER HEARTBEATS — proves which of the 3 layers is alive right now
-- ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS runner_heartbeats (
  runner_id TEXT PRIMARY KEY,        -- 'github_actions','oracle_vm','render_backup'
  last_heartbeat TIMESTAMPTZ DEFAULT NOW(),
  status TEXT DEFAULT 'unknown',
  tasks_completed_today INTEGER DEFAULT 0,
  last_task TEXT,
  metadata JSONB DEFAULT '{}'
);

INSERT INTO runner_heartbeats (runner_id, status) VALUES
  ('github_actions', 'never_run'),
  ('oracle_vm', 'never_run'),
  ('render_backup', 'never_run')
ON CONFLICT (runner_id) DO NOTHING;

-- ────────────────────────────────────────────────────────────────
-- PROVIDER PERFORMANCE — feeds the cost/performance auditor
-- ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS provider_performance_log (
  id BIGSERIAL PRIMARY KEY,
  provider TEXT NOT NULL,
  success BOOLEAN NOT NULL,
  response_time_ms INTEGER,
  input_tokens INTEGER,
  output_tokens INTEGER,
  error_message TEXT,
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_provider_perf_time ON provider_performance_log(provider, recorded_at DESC);

CREATE TABLE IF NOT EXISTS provider_cascade_config (
  position INTEGER PRIMARY KEY,
  provider TEXT NOT NULL,
  enabled BOOLEAN DEFAULT TRUE,
  last_adjusted_at TIMESTAMPTZ DEFAULT NOW(),
  last_adjusted_reason TEXT
);
INSERT INTO provider_cascade_config (position, provider) VALUES
  (1, 'grok'), (2, 'groq'), (3, 'gemini'),
  (4, 'together'), (5, 'mistral'), (6, 'cohere'), (7, 'openai')
ON CONFLICT (position) DO NOTHING;

-- ────────────────────────────────────────────────────────────────
-- SENTINEL ACTIVITY LOG — the human-readable changelog of everything
-- the background system did, so you can audit it each morning
-- ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS sentinel_activity_log (
  id BIGSERIAL PRIMARY KEY,
  component TEXT NOT NULL,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  details JSONB DEFAULT '{}',
  runner_id TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_activity_log_time ON sentinel_activity_log(created_at DESC);
CREATE INDEX idx_activity_log_component ON sentinel_activity_log(component);

-- ════════════════════════════════════════════════════════════════
-- DONE. Verify with:
--   SELECT component, status FROM sentinel_circuit_breaker;
--   SELECT runner_id, status FROM runner_heartbeats;
-- ════════════════════════════════════════════════════════════════
