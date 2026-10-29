-- Repair live operational tables after CREATE TABLE IF NOT EXISTS left older
-- Supabase schemas untouched. Safe to apply repeatedly; no user rows are deleted.

BEGIN;

CREATE TABLE IF NOT EXISTS public.curiosity_log (
  id BIGSERIAL PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT,
  facts_learned INTEGER NOT NULL DEFAULT 0,
  source TEXT,
  status TEXT NOT NULL DEFAULT 'completed',
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.curiosity_log ADD COLUMN IF NOT EXISTS source TEXT;
ALTER TABLE public.curiosity_log ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'completed';
ALTER TABLE public.curiosity_log ADD COLUMN IF NOT EXISTS error_message TEXT;
CREATE INDEX IF NOT EXISTS idx_curiosity_log_created ON public.curiosity_log (created_at DESC);

CREATE TABLE IF NOT EXISTS public.crawl_cache (
  id BIGSERIAL PRIMARY KEY,
  url TEXT NOT NULL,
  platform TEXT,
  content TEXT,
  code_snippets TEXT[],
  crawled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '24 hours',
  hit_count INTEGER NOT NULL DEFAULT 0
);
ALTER TABLE public.crawl_cache ADD COLUMN IF NOT EXISTS platform TEXT;
ALTER TABLE public.crawl_cache ADD COLUMN IF NOT EXISTS content TEXT;
ALTER TABLE public.crawl_cache ADD COLUMN IF NOT EXISTS code_snippets TEXT[];
ALTER TABLE public.crawl_cache ADD COLUMN IF NOT EXISTS crawled_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.crawl_cache ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '24 hours';
ALTER TABLE public.crawl_cache ADD COLUMN IF NOT EXISTS hit_count INTEGER DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_crawl_cache_url_unique ON public.crawl_cache (url);
CREATE INDEX IF NOT EXISTS idx_crawl_cache_expires ON public.crawl_cache (expires_at);

-- Runtime startup also creates these tables. Keep an explicit SQL migration so
-- Supabase users can confirm/apply the artifact table without running app code.
CREATE TABLE IF NOT EXISTS public.zearn_artifacts (
  id TEXT PRIMARY KEY,
  owner_key TEXT NOT NULL,
  project_id TEXT REFERENCES public.zearn_projects(id) ON DELETE SET NULL,
  filename TEXT NOT NULL CHECK (char_length(filename) BETWEEN 1 AND 180),
  format TEXT NOT NULL CHECK (format IN ('zip')),
  size_bytes BIGINT NOT NULL CHECK (size_bytes BETWEEN 1 AND 6291456),
  content BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_zearn_artifacts_owner_project_created
  ON public.zearn_artifacts (owner_key, project_id, created_at DESC);

COMMIT;
