# ZEARN Engineering Progress

**Updated:** 2026-10-13
**Baseline:** `main` / `d04ea6f` (`origin` is GitHub; static preview checkpoint was pushed).
**Working state:** the durable run-state checkpoint is verified locally and is ready to push.

## Current milestone — bounded static preview

Implemented locally:

- Added `server/projectPreview.js`: dependency-free static project filtering, root `index.html` requirement, path normalization, 50-file/3 MiB bounds, 20 global/3 per-owner caps, random bearer IDs, one-hour expiry and owner stop.
- Updated `server/serverPatch.js`: create/serve/stop preview routes; MIME and restrictive response headers; static route fallback. Existing HTML-only preview uses the same bounded lifecycle.
- Updated `server/index.js`: after the existing project generation/validation/ZIP persistence, attempt a static preview; report available/unsupported honestly; say explicitly that generated code and tests were not run.
- Updated `client/index.html`: real iframe preview with script-only sandbox, reload/stop controls and capability limitations.
- Added focused preview tests and a frontend wiring assertion; registered focused test/syntax checks in `server/package.json`.

The preview checkpoint is on GitHub `main` as `d04ea6f`. The cache-busted Pages response includes the preview UI and the Render health endpoint returned healthy with database connected. HTTP-level route tests still skip locally without server dependencies, and no browser automation or generated-code execution was claimed.

## Current checkpoint — durable project run state

Implemented and locally verified; awaiting push and host confirmation:

- Additive PostgreSQL migration and startup schema for bounded project runs with owner/project scope, status, JSON specification/runtime profile/checkpoints, safe failure summary, timestamps, and optimistic versioning.
- Owner-scoped list/get APIs; the project builder creates a project when necessary and persists run transitions/checkpoints through planning, build, review, validation/repair, packaging, completion or failure.
- Generated artifact events include project/run IDs; the frontend selects the generated project and refreshes its task/artifact views.
- Unit tests cover input bounds, owner-filtered queries, version conflicts, lifecycle transition validation, checkpoint bounds, additive migration, and frontend project selection.
- Run summaries and saved planning briefs redact common credential forms before database persistence.

This checkpoint does **not** yet implement process-level pause/cancel, resumable execution after restart, task DAGs, command/tool logs, or isolated execution. Durable status is not equivalent to durable execution.

## Verification performed before current checkpoint

- `cd server && npm run test:project-preview`: **5 passed**.
- `cd server && npm run test:client`: **6 passed**.
- `cd server && npm run check`: **passed**.
- `cd server && npm run test:project-runs`: **6 passed**.
- `cd server && node --test test/databaseSchemaAudit.test.js`: **11 passed**.
- `cd server && npm test`: **144 passed, 0 failed, 1 skipped** with loopback enabled. The preview HTTP integration test remains skipped because `server/node_modules` is absent (Express and the server-route dependencies are not installed).
- `cd server && npm run test:project-preview-routes`: exits successfully with that explicit dependency skip; actual HTTP route assertions remain unverified here.
- `cd client && npm run build`: **passed**; Vite and the static verifier checked 14 HTML pages and 10 PWA/static files, including the generated-project selection update.
- No browser-driven preview interaction test, real provider, live database, migration, Pages or Render deployment was verified.

## Not done / do not infer

- No npm/pnpm install or generated server/project command execution.
- No runtime for dependency-backed apps, Python, Docker, mobile SDKs or multi-service systems.
- No persistent preview session across process restart or multiple backend instances.
- No generated-project unit/e2e/security tests; static validation is not an execution test.
- No production push, deployment, secret inspection or schema mutation.
- The complete acceptance matrix remains mostly not tested; see `ZEARN_ENGINEERING_ACCEPTANCE_TESTS.md`.

## Next concrete actions

1. Commit/push this project-run checkpoint and confirm Pages/Render deployment.
2. Add restart recovery and process-level cancellation/pause/resume with idempotent tests.
3. Complete static preview HTTP/browser acceptance in a dependency-enabled environment.
4. Select and threat-model a separate isolated runtime before enabling dependencies or shell commands.

See `ZEARN_ENGINEERING_AUDIT.md`, `ZEARN_VIBE_ENGINEERING_ROADMAP.md`, and `docs/architecture/WORKSPACE_ARCHITECTURE.md` for the baseline and design.
