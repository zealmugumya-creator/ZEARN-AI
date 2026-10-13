-- Durable owner-scoped project run state. Existing projects and artifacts are untouched.

BEGIN;

CREATE TABLE IF NOT EXISTS public.zearn_project_runs (
  id TEXT PRIMARY KEY,
  owner_key TEXT NOT NULL,
  project_id TEXT NOT NULL REFERENCES public.zearn_projects(id) ON DELETE CASCADE,
  request_summary TEXT NOT NULL CHECK (char_length(request_summary) BETWEEN 1 AND 8000),
  specification JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(specification)='object' AND pg_column_size(specification) <= 65536),
  runtime_profile JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(runtime_profile)='object' AND pg_column_size(runtime_profile) <= 8192),
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','paused','blocked','completed','failed','cancelled')),
  checkpoint JSONB NOT NULL DEFAULT '{"phase":"queued"}'::jsonb
    CHECK (jsonb_typeof(checkpoint)='object' AND pg_column_size(checkpoint) <= 32768),
  failure_summary TEXT CHECK (failure_summary IS NULL OR char_length(failure_summary) <= 1000),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_zearn_project_runs_owner_project_created
  ON public.zearn_project_runs(owner_key, project_id, created_at DESC);

COMMIT;
