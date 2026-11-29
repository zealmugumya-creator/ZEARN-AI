-- Redacted, owner-scoped timeline for chat, brain and tool activity.
-- Contents are limited to operational metadata; prompts and tool payloads stay out.

BEGIN;

CREATE TABLE IF NOT EXISTS public.run_events (
  event_sequence BIGSERIAL PRIMARY KEY,
  task_id TEXT NOT NULL CHECK (char_length(task_id) BETWEEN 1 AND 160),
  owner_key TEXT NOT NULL CHECK (char_length(owner_key) BETWEEN 1 AND 240),
  scope_type TEXT NOT NULL CHECK (char_length(scope_type) BETWEEN 1 AND 40),
  scope_id TEXT NOT NULL CHECK (char_length(scope_id) BETWEEN 1 AND 240),
  event_type TEXT NOT NULL CHECK (event_type IN (
    'run.started','run.completed','run.failed','run.cancelled',
    'tool.started','tool.completed','tool.failed','tool.denied','policy.changed'
  )),
  actor TEXT NOT NULL CHECK (actor IN ('user','executive','system','mcp','brain','admin')),
  status TEXT NOT NULL CHECK (status IN ('running','succeeded','failed','cancelled','denied')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata)='object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_run_events_owner_task_sequence
  ON public.run_events (owner_key, task_id, event_sequence);

CREATE INDEX IF NOT EXISTS idx_run_events_owner_sequence
  ON public.run_events (owner_key, event_sequence DESC);

CREATE TABLE IF NOT EXISTS public.zearn_action_policy (
  policy_key TEXT PRIMARY KEY CHECK (policy_key='global'),
  actions_paused BOOLEAN NOT NULL DEFAULT FALSE,
  pause_reason TEXT,
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.zearn_action_policy (policy_key, actions_paused, updated_by)
VALUES ('global', FALSE, 'migration')
ON CONFLICT (policy_key) DO NOTHING;

COMMIT;
