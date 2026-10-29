-- Durable owner-scoped project ZIPs. Existing project/chat data is untouched.

BEGIN;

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
