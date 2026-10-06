-- Additive migration for canonical, idempotent chat turns.
-- This does not delete or rewrite existing conversation content.
-- Verify the target is the ZEARN Supabase project before running manually.

BEGIN;

ALTER TABLE public.conversation_messages
  ADD COLUMN IF NOT EXISTS request_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_convmsgs_request_role
  ON public.conversation_messages (conversation_id, request_id, role)
  WHERE request_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.chat_turns (
  request_id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL
    REFERENCES public.conversations(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('processing', 'completed', 'failed')),
  user_content TEXT NOT NULL,
  assistant_content TEXT NOT NULL DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_turns_conversation
  ON public.chat_turns (conversation_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_session_updated
  ON public.conversations (session_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_convmsgs_conversation
  ON public.conversation_messages (conversation_id, id);

COMMIT;
