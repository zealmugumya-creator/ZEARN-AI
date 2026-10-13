# ZEARN Engineering Acceptance Tests

Statuses below reflect evidence available on 2026-10-13. **PASS means the complete scenario ran**, not that source code merely exists. The current static-preview slice does not satisfy the overall definition of done.

| ID | Scenario / required evidence | Current status | Evidence or gap |
|---|---|---|---|
| A | Complete responsive business website: source/dependencies/build/tests/running preview/navigation/ZIP | **PARTIAL** | ZIP generation and bounded static preview source exist. No dependency install/build/test, responsive browser run, navigation test, or end-to-end ZIP extraction. |
| B | Full-stack frontend/backend/database: migrations, API behavior, persistence, validation, setup | **NOT TESTED** | No project runtime is available to execute generated server/database services. |
| C | Interactive forms/navigation/filter/dashboard work in preview | **PARTIAL** | Browser iframe executes static project scripts under sandbox. No browser interaction test verifies a generated project. |
| D | Controlled failure: capture actual error, inspect, repair, rerun relevant/regression tests | **NOT IMPLEMENTED** | No runtime/test/debug tool loop. |
| E | Modify existing codebase without unrelated regression | **NOT TESTED** | No workspace checkout/edit/test agent lifecycle yet. |
| F | Interrupt/resume while preserving requirements, task state, failures and outstanding work | **NOT IMPLEMENTED** | Project/task records exist, but resumable run/checkpoint state is not implemented as a canonical workflow. |
| G | Artifact integrity: inspect ZIP, extract, setup from README | **PARTIAL** | ZIP artifacts are stored/downloadable owner-scoped. This milestone did not extract and build a generated artifact end-to-end. |
| H | Deployment requires provider confirmation, completed build and available health checks | **NOT IMPLEMENTED** | No generated-project deployment workflow. This repository's own changes were not deployed in this turn. |
| I | Security: unauthorized file/secret access and unsafe command attempts are blocked | **PARTIAL** | Static preview uses script-only iframe sandbox, restrictive CSP, bounded allowlisted files, high-entropy IDs and owner-only stop; no complete hostile-code/tenant HTTP matrix or runtime escape tests. |
| J | Missing SDK/runtime is clearly reported without claiming tests | **PARTIAL** | Dependency-backed preview is labeled unsupported; delivery text says generated code/tests were not run. No matrix of Node/Python/mobile/Docker missing-SDK scenarios. |
| K | Visual quality at multiple viewports; defects fixed using screenshots/browser checks | **NOT TESTED** | No browser automation/screenshots/responsive controls in this milestone. |
| L | Complex coordinated project with dependent tasks, persistence, docs, integration/regression, packaging and recovery | **NOT IMPLEMENTED** | Existing project/task/artifact primitives are not connected to a durable multi-step execution graph. |

## Automated checks for this change

- Preview helper unit tests: **5/5 pass** (static eligibility, path safety, TTL/ownership, bounds).
- Client source tests: **6/6 pass**, including iframe sandbox/stop wiring assertions.
- Backend syntax check: **pass**.
- Full backend suite with loopback enabled: **137 passed, 0 failed, 1 skipped**. The skip is the new route integration test because Express/server dependencies are not installed in this checkout. A first restricted run could not reach local HTTP provider mocks; the loopback-enabled rerun passed.
- Client production build and static verification: **pass** (14 HTML pages, 10 PWA/static files).
- HTTP route integration test: added but skipped locally for missing server dependencies; **not verified**.
- Real browser automation and interaction/screenshot verification: **not yet run**.

## Acceptance evidence protocol

For each future PASS record commit SHA, exact command/test, environment capability, output, artifact/session ID (not bearer secrets), and any manual browser steps. Record `BLOCKED` only when the capability is explicitly unavailable; use `NOT TESTED` when not run. Keep build, tests, preview, interactive checks, security review and deployment as separate statuses.
