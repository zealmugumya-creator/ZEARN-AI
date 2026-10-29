-- Additive repair for memory tables used by the live chat route.
-- Safe to run repeatedly; does not delete or rewrite existing memories.
BEGIN;

ALTER TABLE public.conversation_summaries
  ADD COLUMN IF NOT EXISTS conversation_id TEXT;

CREATE INDEX IF NOT EXISTS idx_summaries_conversation
  ON public.conversation_summaries (session_id, conversation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.episodic_memory (
  id BIGSERIAL PRIMARY KEY,
  session_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  user_message TEXT,
  ai_response TEXT,
  importance_score NUMERIC DEFAULT 0.5,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.episodic_memory ADD COLUMN IF NOT EXISTS user_message TEXT;
ALTER TABLE public.episodic_memory ADD COLUMN IF NOT EXISTS ai_response TEXT;
ALTER TABLE public.episodic_memory ADD COLUMN IF NOT EXISTS importance_score NUMERIC DEFAULT 0.5;
ALTER TABLE public.episodic_memory ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_episodic_session_created
  ON public.episodic_memory (session_id, created_at DESC);

COMMIT;
