# ZEARN Engineering Acceptance Tests

Statuses below reflect evidence available on 2026-10-18. **PASS means the complete scenario ran**, not that source code merely exists. Project-run HTTP tests use a query double and do not satisfy production database/runtime acceptance.

| ID | Scenario / required evidence | Current status | Evidence or gap |
|---|---|---|---|
| A | Complete responsive business website: source/dependencies/build/tests/running preview/navigation/ZIP | **PARTIAL** | A synthetic dependency-free static app was packaged, extracted, validated and opened in Chrome. No responsive layout matrix, navigation/assets coverage, dependency install, or generated model-produced site acceptance. |
| B | Full-stack frontend/backend/database: migrations, API behavior, persistence, validation, setup | **NOT TESTED** | No project runtime is available to execute generated server/database services. |
| C | Interactive forms/navigation/filter/dashboard work in preview | **PARTIAL** | Local Chrome verified a synthetic button interaction in the sandboxed static preview; generated project navigation/filter/dashboard behavior is not covered. |
| D | Controlled failure: capture actual error, inspect, repair, rerun relevant/regression tests | **NOT IMPLEMENTED** | No runtime/test/debug tool loop. |
| E | Modify existing codebase without unrelated regression | **NOT TESTED** | No workspace checkout/edit/test agent lifecycle yet. |
| F | Interrupt/resume while preserving requirements, task state, failures and outstanding work | **PARTIAL** | Owner-scoped pause/resume/retry and lease-recovery logic have unit coverage. Project-run HTTP pause verifies unauthenticated (401), other-owner (404/no mutation), and owner success behavior using a query double. Production auth + PostgreSQL two-owner/restart integration and partial model-output/task-graph continuation remain unverified. |
| G | Artifact integrity: inspect ZIP, extract, setup from README | **PARTIAL** | Synthetic ZIP package/extract/validation round trip is tested. No dependency-backed artifact setup/build is run. |
| H | Deployment requires provider confirmation, completed build and available health checks | **NOT IMPLEMENTED** | No generated-project deployment workflow. ZEARN source changes have been deployed, but that does not mean a generated project was built, provider-deployed, or health-checked. |
| I | Security: unauthorized file/secret access and unsafe command attempts are blocked | **PARTIAL** | Static preview uses script-only iframe sandbox, restrictive CSP, bounded allowlisted files, high-entropy IDs and owner-only stop; no complete hostile-code/tenant HTTP matrix or runtime escape tests. |
| J | Missing SDK/runtime is clearly reported without claiming tests | **PARTIAL** | Dependency-backed preview is labeled unsupported; delivery text says generated code/tests were not run. No matrix of Node/Python/mobile/Docker missing-SDK scenarios. |
| K | Visual quality at multiple viewports; defects fixed using screenshots/browser checks | **PARTIAL** | Chrome now checks responsive CSS behavior at desktop and mobile widths; no screenshot capture or human visual defect review. |
| L | Complex coordinated project with dependent tasks, persistence, docs, integration/regression, packaging and recovery | **NOT IMPLEMENTED** | Existing project/task/artifact primitives are not connected to a durable multi-step execution graph. |

## Automated checks for this change

- Preview helper unit tests: **5/5 pass** (static eligibility, path safety, TTL/ownership, bounds).
- Client source tests: **8/8 pass**, including iframe sandbox/stop wiring assertions.
- Full backend syntax gate: **NOT VERIFIED** (interrupted without completion output); targeted `node --check index.js` and `node --check releaseRevision.js`: **pass**.
- Full backend suite with local loopback/browser permissions: **227 passed, 0 failed, 0 skipped** on 2026-10-18, including Express preview routes, project-run HTTP owner-isolation, local-model gateway HTTP checks, the real Chrome synthetic-project test, and sanitized release-revision validation. Project-run HTTP tests use a deterministic query double; they are not production database/auth integration tests.
- Restricted backend run: **211 passed, 13 failed, 0 skipped** because local mock-server connections were blocked; Chrome also exited with `2147483651` (`0x80000003`). The same full command passed with loopback/browser permissions and no source changes.
- Client source tests: **8 passed**; client production build/static verification: **pass** (14 HTML pages, 10 PWA/static files).
- Backend `npm run check`: **NOT VERIFIED**; it produced no completion output and was interrupted. Do not count it as passing.
- Owner-scoped project-run HTTP identity behavior passes locally using a query double. Live database, production identity middleware, production restart integration, and deployed SHA remain **not verified**.
- Synthetic project browser automation and interaction: **PASS** at desktop/mobile widths (details below). Screenshot capture and human visual review: **not run**.

## 2026-10-18 verification refresh and 2026-10-17 synthetic static preview browser check

- `cd server && npm run test:project-browser`: **1 passed** in installed headless Chrome at desktop and mobile widths. It packages a synthetic project ZIP, extracts and validates the files, serves them from the real preview route, asserts CSP/referrer headers, and verifies responsive CSS, button interaction, and in-page navigation.
- Chrome test is also registered in `npm test`; environments without the local Chrome executable explicitly skip that integration check. Set `ZEARN_CHROME_PATH` to a local Chrome path where needed.
- This does not test model-produced project quality, external assets, screenshot/human visual review, or dependency-backed/full-stack execution. Acceptance IDs A, C, G and K remain **PARTIAL**.
- Cloudflare tunnel work is deferred by the owner; no DNS or persistent access credentials were created.

- On 2026-10-18, reran the complete `npm test` suite. The restricted environment reproduced blocked loopback HTTP mocks and a Chrome process exit; the initial local run passed **226/226, 0 skipped**. After adding release revision reporting, the full local suite passed **227/227, 0 skipped**. Browser acceptance passed at desktop and mobile widths.
- Ran `npm run test:client` (**8/8 passed**) and `client/npm run build` (**passed**, 14 HTML pages and 10 PWA/static files verified).
- Started `server/npm run check`, but it produced no completion output and was interrupted; status is **NOT VERIFIED**, not pass.
- No live provider inference, Render environment inspection, production database query, or deployment was performed in this refresh. Live deployed commit SHA remains unknown.
- `/health` now includes an optional `revision` sourced only from a valid 40-character `RENDER_GIT_COMMIT`; a unit test rejects malformed/arbitrary values. This local change is not deployed. Render's documented default variable: [RENDER_GIT_COMMIT](https://render.com/docs/environment-variables#default-environment-variables).

## 2026-10-14 interactive E2B preview checkpoint

- Interactive Vite preview implementation: **implemented, provider disabled by default**. Requires operator-configured `ZEARN_PROJECT_PREVIEW_ENABLED`, `ZEARN_PROJECT_EXECUTION_ENABLED`, positive `ZEARN_PROJECT_EXECUTION_MONTHLY_BUDGET_USD` (declaration only), `ZEARN_PROJECT_EXECUTION_MAX_CONCURRENCY`, `E2B_API_KEY`, and a separate reviewed `E2B_PROJECT_PREVIEW_TEMPLATE`.
- Backend suite: **202 passed, 0 failed, 0 skipped** using `npm test` with local loopback permission. The route test used the project's local test identity middleware and the app's mocked storage; it does not prove deployed auth/database behavior.
- Client source tests: **7 passed** using `npm run test:client`.
- Client build: **passed** using `npm run build`; 14 HTML pages and 10 PWA/static files verified.
- Runtime syntax gate: **passed** using `npm run check:project-runtime`.
- Mock-based E2B preview tests: pass for restricted npm egress, fixed install/build/serve commands, health readiness, fail-closed config, per-process concurrency, owner-scoped stop, and cleanup. These do not contact E2B.
- Real E2B preview, production Render configuration, browser Playwright interaction, generated project network isolation, and restart cleanup: **NOT TESTED**. Do not call acceptance complete based on this checkpoint.

## Acceptance evidence protocol

For each future PASS record commit SHA, exact command/test, environment capability, output, artifact/session ID (not bearer secrets), and any manual browser steps. Record `BLOCKED` only when the capability is explicitly unavailable; use `NOT TESTED` when not run. Keep build, tests, preview, interactive checks, security review and deployment as separate statuses.
