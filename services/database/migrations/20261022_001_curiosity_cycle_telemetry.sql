-- Add bounded, non-secret telemetry for autonomous research cycles.
-- Safe to apply repeatedly; no existing learning records are removed.

BEGIN;

ALTER TABLE public.curiosity_log
  ADD COLUMN IF NOT EXISTS extraction_mode TEXT NOT NULL DEFAULT 'not_run',
  ADD COLUMN IF NOT EXISTS provider_reported TEXT,
  ADD COLUMN IF NOT EXISTS duration_ms INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS source_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS facts_extracted INTEGER NOT NULL DEFAULT 0;

COMMIT;
