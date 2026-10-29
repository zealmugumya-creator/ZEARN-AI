-- Add owner-scoped project containers without rewriting existing chats.
-- Existing conversations remain unassigned (project_id NULL).

BEGIN;

CREATE TABLE IF NOT EXISTS public.zearn_projects (
  id TEXT PRIMARY KEY,
  owner_key TEXT NOT NULL,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_zearn_projects_owner_updated
  ON public.zearn_projects (owner_key, updated_at DESC);

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS project_id TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='conversations_project_id_fkey'
      AND conrelid='public.conversations'::regclass
  ) THEN
    ALTER TABLE public.conversations
      ADD CONSTRAINT conversations_project_id_fkey
      FOREIGN KEY (project_id) REFERENCES public.zearn_projects(id)
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_conversations_project_updated
  ON public.conversations (project_id, updated_at DESC);

COMMIT;
