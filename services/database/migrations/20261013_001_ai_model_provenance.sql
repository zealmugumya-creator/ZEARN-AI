-- Add safe, bounded provider/model metadata to completed chat turns.
-- Existing chat and turn content is preserved; the default keeps old rows valid.

BEGIN;

ALTER TABLE public.chat_turns
  ADD COLUMN IF NOT EXISTS model_calls JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMIT;
