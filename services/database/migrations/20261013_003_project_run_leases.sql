-- Add a renewable worker lease and mark a run failed only after its lease expires.
-- Existing running rows receive a generous one-time grace period during rollout.

BEGIN;

ALTER TABLE public.zearn_project_runs
  ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMPTZ;

UPDATE public.zearn_project_runs
SET lease_expires_at = NOW() + INTERVAL '10 minutes'
WHERE status = 'running' AND lease_expires_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_zearn_project_runs_lease_expiry
  ON public.zearn_project_runs(lease_expires_at)
  WHERE status = 'running';

COMMIT;
