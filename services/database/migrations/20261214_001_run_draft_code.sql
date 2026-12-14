-- Save the generated implementation on the build run so "Resume" can skip the
-- code step after a later stage fails. Additive and nullable: existing rows and
-- older server code are unaffected.

BEGIN;

ALTER TABLE public.zearn_project_runs
  ADD COLUMN IF NOT EXISTS draft_code TEXT;

COMMIT;
