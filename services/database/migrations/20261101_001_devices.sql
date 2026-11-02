-- ZEARN device foundation (Phase 1): paired companions, permissions, claimable tasks,
-- idempotent task events and a device audit trail.
--
-- Safety: additive only (CREATE ... IF NOT EXISTS). No existing table is altered.
-- Ownership uses owner_key ('user:<id>'), the same convention as zearn_projects, so this
-- migration has no foreign key into the auth tables. The existing zearn_device_registry
-- (browser fingerprints) and mcp_* tables are deliberately left untouched.
-- Not applied automatically: review, then run through `npm run db:migrate`.

BEGIN;

CREATE TABLE IF NOT EXISTS public.zearn_devices (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key     TEXT NOT NULL,
  name          TEXT NOT NULL,
  platform      TEXT NOT NULL CHECK (platform IN ('windows', 'android', 'browser', 'other')),
  app_version   TEXT,
  capabilities  JSONB NOT NULL DEFAULT '[]'::jsonb,
  refresh_hash  TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at  TIMESTAMPTZ,
  revoked_at    TIMESTAMPTZ,
  revoked_reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_zearn_devices_owner
  ON public.zearn_devices(owner_key, status);

CREATE TABLE IF NOT EXISTS public.zearn_device_pairing_codes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key   TEXT NOT NULL,
  code_hash   TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  device_id   UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_zearn_device_pairing_owner
  ON public.zearn_device_pairing_codes(owner_key, expires_at);

-- One row per capability a user has granted to one device. A missing row means the
-- capability is denied. auto_max_level is the highest risk level that may run without a
-- per-action approval; level 3 never runs automatically whatever this says.
CREATE TABLE IF NOT EXISTS public.zearn_device_permissions (
  device_id      UUID NOT NULL REFERENCES public.zearn_devices(id) ON DELETE CASCADE,
  capability     TEXT NOT NULL,
  enabled        BOOLEAN NOT NULL DEFAULT TRUE,
  auto_max_level SMALLINT NOT NULL DEFAULT 1 CHECK (auto_max_level BETWEEN 1 AND 2),
  scope          JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (device_id, capability)
);

CREATE TABLE IF NOT EXISTS public.zearn_device_tasks (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key            TEXT NOT NULL,
  device_id            UUID NOT NULL REFERENCES public.zearn_devices(id) ON DELETE CASCADE,
  kind                 TEXT NOT NULL,
  capability           TEXT NOT NULL,
  level                SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 3),
  payload              JSONB NOT NULL DEFAULT '{}'::jsonb,
  action_hash          TEXT NOT NULL,
  status               TEXT NOT NULL CHECK (status IN (
                         'awaiting_approval', 'pending', 'claimed', 'running',
                         'succeeded', 'failed', 'cancel_requested', 'cancelled')),
  retry_safe           BOOLEAN NOT NULL DEFAULT FALSE,
  created_by           TEXT NOT NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  claimed_at           TIMESTAMPTZ,
  lease_expires_at     TIMESTAMPTZ,
  completed_at         TIMESTAMPTZ,
  cancel_requested_at  TIMESTAMPTZ,
  result               JSONB,
  failure_reason       TEXT
);

CREATE INDEX IF NOT EXISTS idx_zearn_device_tasks_claim
  ON public.zearn_device_tasks(device_id, created_at)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_zearn_device_tasks_owner
  ON public.zearn_device_tasks(owner_key, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_zearn_device_tasks_lease
  ON public.zearn_device_tasks(lease_expires_at)
  WHERE status IN ('claimed', 'running');

-- Event delivery is at-least-once, so (task_id, event_id) is unique: a replayed event is
-- recorded once and cannot be applied twice.
CREATE TABLE IF NOT EXISTS public.zearn_device_task_events (
  id          BIGSERIAL PRIMARY KEY,
  task_id     UUID NOT NULL REFERENCES public.zearn_device_tasks(id) ON DELETE CASCADE,
  event_id    TEXT NOT NULL,
  type        TEXT NOT NULL,
  data        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (task_id, event_id)
);

CREATE INDEX IF NOT EXISTS idx_zearn_device_task_events_task
  ON public.zearn_device_task_events(task_id, id);

-- Separate from mcp_audit_log on purpose: that table currently has two conflicting
-- definitions (finding F-14), so new device auditing does not depend on it.
CREATE TABLE IF NOT EXISTS public.zearn_device_audit (
  id          BIGSERIAL PRIMARY KEY,
  owner_key   TEXT NOT NULL,
  device_id   UUID,
  task_id     UUID,
  action      TEXT NOT NULL,
  detail      JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_zearn_device_audit_owner
  ON public.zearn_device_audit(owner_key, created_at DESC);

-- Supabase publishes every table in the public schema through its REST API. With row level
-- security ON and no policy, the anon and authenticated roles can read and write nothing.
-- The ZEARN backend connects as the table owner and is unaffected. Device credentials and
-- task data must never be reachable through that API, so this is not optional.
ALTER TABLE public.zearn_devices             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zearn_device_pairing_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zearn_device_permissions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zearn_device_tasks        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zearn_device_task_events  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zearn_device_audit        ENABLE ROW LEVEL SECURITY;

COMMIT;
