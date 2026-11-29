# ZEARN Device Pairing and Sync — Phase 1

**Status:** implemented and tested against real PostgreSQL 16 and the booted server. **Not yet run against the production Render/Supabase deployment.** Off by default.

## What exists

A signed-in account can pair a companion (Windows, Android, or the reference script), grant it capabilities, queue tasks for it, watch their events, cancel them, and revoke the device. The companion pulls work over HTTPS and reports progress as idempotent events. **Nothing executes commands yet**: the only task kinds are `ping`, `project.inspect` (read-only) and `command` (always held for approval, and approval ships in Phase 3).

## Enabling it

1. Apply `services/database/migrations/20261101_001_devices.sql` (additive, idempotent; run it through the migration runner, not by hand).
2. On the server set `ZEARN_DEVICES_ENABLED=true` and `ZEARN_DEVICE_TOKEN_SECRET` (32+ characters, **different** from `JWT_SECRET`, `ADMIN_TOKEN`, `ADMIN_KEY`).
3. Redeploy. The log shows `[Devices] companion routes enabled`. If the secret is weak or reused the feature stays off and logs why. With the flag off, no device route exists and behaviour is unchanged.

## Protocol

Account endpoints need a signed-in account session (guests and the bare admin token are refused).

| Method + path | Purpose |
|---|---|
| `POST /api/devices/pairing-codes` | Issue a one-time code (10 min, max 3 active) |
| `GET /api/devices`, `GET /api/devices/:id` | List / inspect devices (`online` is computed from last contact within 90 s) |
| `POST /api/devices/:id/revoke` | Revoke; cancels the device's open tasks; idempotent |
| `PUT /api/devices/:id/permissions/:capability` | Grant `{enabled, auto_max_level: 1\|2, scope}` |
| `POST /api/devices/:id/tasks` | Queue `{kind, payload}`. The server sets the risk level |
| `GET /api/devices/:id/tasks`, `GET /api/device-tasks/:taskId?after=<eventId>` | Monitor, with events |
| `POST /api/device-tasks/:taskId/cancel` | Unclaimed → cancelled now; running → `cancel_requested` until the device acknowledges |
| `POST /api/device-tasks/:taskId/approve` | Returns 501 until Phase 3 |

Companion endpoints (prefix `/api/device/`, device token only; the global login middleware skips this prefix and each handler authenticates itself):

| Method + path | Purpose |
|---|---|
| `POST /api/device/pair` `{code, name, platform}` | Exchange a code for `device_id`, `refresh_secret` (shown once), 10-min `access_token` |
| `POST /api/device/token` `{device_id, refresh_secret}` | New access token (403 `device_revoked` if revoked) |
| `GET /api/device/tasks/next?wait=0..20` | Long-poll. Returns `{task, cancel: [ids]}` |
| `POST /api/device/tasks/:id/events` `{event_id, type, data}` | `started`, `output`, `progress`, `heartbeat`, `completed`, `failed`, `cancelled`. `event_id` is the idempotency key |
| `POST /api/device/heartbeat` | Presence |

Task states: `awaiting_approval → pending → claimed → running → succeeded | failed`, plus `cancel_requested → cancelled`. "Waiting for device" is derived (pending + device not seen for 90 s), never stored as progress.

## Guarantees and the test that proves each

All in `server/tests/deviceGate.integration.test.js` (needs `ZEARN_TEST_DATABASE_URL`; skipped otherwise) unless noted.

| Guarantee | Test |
|---|---|
| Pairing code works once, expires, stored only as a hash; 8 concurrent redemptions yield one device | TEST pairing ×2 |
| Another account cannot see, task, change, cancel or revoke a device; malformed ids are 404 not 500 | TEST isolation |
| Device tokens are not account sessions and vice versa | TEST isolation; `deviceRoutes.test.js` |
| Ungranted capability denied; a command is level 3 even with `terminal.run` at auto level 2 | TEST permissions |
| An unapproved task is never delivered, and a device cannot complete or start it | TEST G |
| Offline device: task shows `waiting_for_device`, not done; delivered on return | TEST I |
| Two pollers never both receive a task | TEST sync (12 concurrent) |
| Duplicate event stored once; replay cannot change outcome; late `failed` cannot overwrite `succeeded`; a retry finishes a half-applied delivery | TEST sync ×3 |
| Output is secret-redacted before storage | TEST secrets |
| A device cannot write to another device's task | TEST sync |
| Expired lease: read-only work is re-queued, anything else is failed, never silently re-run | TEST sync (lease) |
| Cancel is requested, then confirmed by the device | TEST J |
| Revocation: valid token stops working at once, refresh secret stops, open tasks cancelled, audited | TEST H |
| Weak/reused secret disables the feature; companion prefix is the only login bypass | `deviceRoutes.test.js`, `devicePolicy.test.js` |

Mutation check: removing the event status guard failed 4 gate tests; letting claim ignore approval failed TEST G.

## Hosting reality (Render Free plan)

Task state lives in Postgres, so a sleeping or restarted server loses nothing. But Render Free instances sleep after a period without inbound requests. A companion polling every ≤20 s keeps the service awake while the PC is on; when the PC is off and nobody visits, it sleeps and the first request takes a cold start. **Scheduled automations (Phase 7) cannot fire while the service sleeps**, so they need a paid always-on instance or an external scheduler. Check Render's current free-hours terms before relying on 24/7 uptime.

## Deployment runbook (Render + Supabase)

Facts checked on 2026-11-02: Render Free web services spin down after 15 minutes without inbound traffic, take about a minute to wake, and share **750 free instance hours per workspace per month**; if the hours run out, *all* Free web services in the workspace are suspended until next month. Supabase Free has **no backups**, pauses after a week of inactivity, and its direct database host is IPv6-only (use the Session pooler string if your network has no IPv6).

Order matters: **ship the code with the flag off, then apply the migration, then turn the flag on.**

1. **Back up first (Supabase Free keeps none).** Connect → *Session pooler* string, then `pg_dump "<that string>" -Fc -f zearn-backup.dump` (needs the PostgreSQL client tools). The migration is additive and idempotent, so risk is low, but nothing else protects you.
2. **Ship the code, flag off.** On a branch: extract the zip over the repo, `cd server && npm ci && npm run test:core`, commit, push the branch (Render deploys only `main`), then merge to `main`. Render redeploys. With no flag set, behaviour is unchanged and no `[Devices]` line appears in the logs.
3. **Apply the migration.** Supabase → SQL Editor → paste `services/database/migrations/20261101_001_devices.sql` → Run. It is safe to run twice. Check Table Editor: six `zearn_device*` tables (plus the older `zearn_device_registry`), each showing RLS enabled; Advisors → Security should report no "RLS disabled" for them. Do **not** run `npm run db:migrate -- apply` against production yet: your ledger may not list the ten older, hand-applied migrations, and `apply` would try to run them again. Run `npm run db:migrate` (plan mode, read-only) first and read what it says.
4. **Turn it on.** Generate a secret locally (`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`), then in Render → zearn-backend → Environment add `ZEARN_DEVICES_ENABLED=true` and `ZEARN_DEVICE_TOKEN_SECRET=<the secret>`. Confirm `JWT_SECRET` exists and is different. Saving redeploys; the log should say `[Devices] companion routes enabled` (or `[Devices] disabled: <reason>`).
5. **Smoke test.** In `server/`: `.\scripts\device-smoke-test.ps1 -Base https://zearn-backend.onrender.com`, with `scripts/fake-companion.mjs` running in a second window.

Rollback: set `ZEARN_DEVICES_ENABLED=false` (instant, all device routes vanish). The tables can stay; they are unused when the flag is off.

## Not built (by design, in later phases)

Approvals and step-up auth (Phase 3), the real Windows executor and command policy (Phase 2), browser dashboard UI (Phase 4), Android (5), voice (6), automations (7), avatar (8), computer use (9). The server-side permission `scope` is stored but **advisory**: the companion must enforce folder scope itself.

## Known limits

- Rate limiters are in-memory per instance (same as the rest of the app).
- The refresh secret is long-lived and not rotated; compromise is handled by revoking the device.
- The device audit table is separate from `mcp_audit_log` on purpose (finding F-14 is still open).
- Pre-existing: `test/visionAnalysis.test.js` fails intermittently on Node 22 with a runner serialization error, also on unmodified code.
