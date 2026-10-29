-- Durable owner-scoped tasks for projects. No existing records are rewritten.

BEGIN;

CREATE TABLE IF NOT EXISTS public.zearn_tasks (
  id TEXT PRIMARY KEY,
  owner_key TEXT NOT NULL,
  project_id TEXT NOT NULL REFERENCES public.zearn_projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 180),
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'todo'
    CHECK (status IN ('todo', 'in_progress', 'blocked', 'done')),
  priority TEXT NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_zearn_tasks_project_status
  ON public.zearn_tasks (owner_key, project_id, status, updated_at DESC);

COMMIT;
