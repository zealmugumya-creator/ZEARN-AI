# Phase 1: Run records and global action pause

This slice adds redacted `run_events` records for chat turns, brain runs, and MCP tool calls, plus one database-backed switch shared by MCP, sandbox, and device execution.

## Database activation

The additive migration is `services/database/migrations/20261129_001_run_events.sql`. It creates the event table, owner/task indexes, and a single `zearn_action_policy` row initialized to allow actions. The app does not apply this migration at startup.

Do not deploy this source change until the migration is applied: chat and brain runs require a start record before work begins, MCP fails closed before invoking a tool, and sandbox/device actions fail closed if policy storage is missing. The migration runner's default `plan` command is read-only. Production `apply` requires both `--yes` and `ZEARN_ALLOW_PROD_MIGRATION=1`.

## Admin controls

All admin routes require the existing `requireAdmin` credential:

- `GET /api/admin/action-policy` returns the current switch state.
- `PUT /api/admin/action-policy` accepts `{"paused":true,"reasonCode":"operator-request"}` to pause, or `{"paused":false}` to resume.
- `GET /api/admin/run-events?limit=100` reads administrative policy-change events.
- `GET /api/run-events?limit=100` returns the signed-in owner's recent events across chat, brain, and MCP.
- `GET /api/runs/:taskId/events?limit=100` returns one owner's ordered run events and cannot read another owner's records.

The pause takes effect on each new MCP call, brain run, isolated project test/preview, or device write request. It does not terminate work that began before the pause. Device status/read endpoints remain available. The control is shared through PostgreSQL, so requests to separate app instances observe the same state.

## Data minimization

Event metadata is an allowlist of short operational tokens (`surface`, `tool`, `provider`, `reasonCode`). Prompts, files, tool inputs, model outputs, tokens, and arbitrary user text are not written to `run_events`. Existing MCP audit storage remains as a separate detailed operator log.
