# ZEARN Engineering Progress

**Updated:** 2026-10-13
**Baseline:** `main` / `87533df` (`origin` is GitHub).
**Working state:** local uncommitted edits; no push or deployment was performed in this work.

## Current milestone — bounded static preview

Implemented locally:

- Added `server/projectPreview.js`: dependency-free static project filtering, root `index.html` requirement, path normalization, 50-file/3 MiB bounds, 20 global/3 per-owner caps, random bearer IDs, one-hour expiry and owner stop.
- Updated `server/serverPatch.js`: create/serve/stop preview routes; MIME and restrictive response headers; static route fallback. Existing HTML-only preview uses the same bounded lifecycle.
- Updated `server/index.js`: after the existing project generation/validation/ZIP persistence, attempt a static preview; report available/unsupported honestly; say explicitly that generated code and tests were not run.
- Updated `client/index.html`: real iframe preview with script-only sandbox, reload/stop controls and capability limitations.
- Added focused preview tests and a frontend wiring assertion; registered focused test/syntax checks in `server/package.json`.

## Verification performed

- `cd server && npm run test:project-preview`: **5 passed**.
- `cd server && npm run test:client`: **6 passed**.
- `cd server && npm run check`: **passed**.
- `cd server && npm test`: **137 passed, 0 failed, 1 skipped** with loopback enabled. The new HTTP integration test is present but skipped because `server/node_modules` is absent in this checkout (Express and the existing server-route dependencies are not installed).
- `cd server && npm run test:project-preview-routes`: exits successfully with that explicit dependency skip; actual HTTP route assertions remain unverified here.
- `cd client && npm run build`: **passed**; Vite and the static verifier checked 14 HTML pages and 10 PWA/static files.
- No browser-driven preview interaction test, real provider, live database, migration, Pages or Render deployment was verified.

## Not done / do not infer

- No npm/pnpm install or generated server/project command execution.
- No runtime for dependency-backed apps, Python, Docker, mobile SDKs or multi-service systems.
- No persistent preview session across process restart or multiple backend instances.
- No generated-project unit/e2e/security tests; static validation is not an execution test.
- No production push, deployment, secret inspection or schema mutation.
- The complete acceptance matrix remains mostly not tested; see `ZEARN_ENGINEERING_ACCEPTANCE_TESTS.md`.

## Next concrete actions

1. Install the locked server dependencies in CI/a dependency-enabled environment and run the preview HTTP integration test (currently skipped locally).
2. Add browser interaction/screenshot acceptance for the static preview.
3. Harden route edge cases and verify trusted-origin configuration and cleanup behavior.
4. Design durable project/run/task graph schema and recovery transitions.
5. Select and threat-model a separate isolated runtime before enabling dependencies or shell commands.

See `ZEARN_ENGINEERING_AUDIT.md`, `ZEARN_VIBE_ENGINEERING_ROADMAP.md`, and `docs/architecture/WORKSPACE_ARCHITECTURE.md` for the baseline and design.
