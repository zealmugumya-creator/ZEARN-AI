# ZEARN Vibe Engineering Roadmap

This plan is dependency-aware and incremental. The current release candidate is only the static-project preview slice; the ultimate agentic engineering workflow is not yet delivered.

## Stage 0 — Baseline and truthful delivery (done locally)

- Audit existing frontend/backend/database/auth/provider/build/artifact paths.
- Preserve the existing project generation and ZIP artifact flows.
- Serve dependency-free static projects from actual generated files in an isolated browser iframe.
- Add reload/stop UI, bounds, expiry, owner-scoped stop, and explicit unsupported-runtime messaging.
- Record what is and is not verified. No production deploy is implied.

**Exit evidence:** focused preview/client tests and syntax checks pass; backend full-suite rerun requires loopback-enabled test environment; no claim of dynamic runtime support.

## Stage 1 — Make static preview an end-to-end reliable feature

- Add HTTP-level route tests for preview creation, owner stop, expired/unknown IDs, MIME, traversal, CSP and redirects.
- Add a browser acceptance test that builds a small dependency-free site, loads its real HTML/CSS/JS, clicks navigation/form controls and captures a screenshot.
- Ensure UI correctly handles unsupported manifests, capacity limits, expiry, server restart and lost preview sessions.
- Validate preview URLs derive from trusted configured origins; tighten malformed route behavior and make cleanup timer non-blocking in tests.
- Verify ZIP integrity/extraction and reproducible README/setup instructions.

**Exit evidence:** CI can reproduce tests; actual browser interactions pass. This stage still does not support package dependencies or server code.

## Stage 2 — Durable project execution state

- Define schema/migrations for project specification/acceptance criteria, runtime profile, task DAG, run/checkpoint state, agent/tool calls, command outputs, tests, logs, approvals and preview references.
- Add owner-scoped APIs and idempotent pause/resume/cancel/retry transitions; test restart recovery and two-owner isolation.
- Persist sanitized structured evidence and artifact manifests; avoid storing secrets or raw prompts where unnecessary.
- Make project conversation a view of canonical project state, not its only storage.

**Exit evidence:** migration tests plus a restart/recovery integration scenario and owner-isolation HTTP matrix.

**Checkpoint status (2026-10-13):** project-run persistence, cross-instance cancellation, expired-lease restart recovery, and safe pause/resume/retry are deployed. Cancellation and pause have owner-scoped endpoints, DB polling, provider abort propagation, and UI controls. Restart recovery uses renewable leases and reports interrupted model calls as non-resumable. Resume/retry reuses the persisted brief and restarts code generation rather than restoring partial model output. Backend suite: 155 passed, 0 failed, 1 skipped; action route-handler tests pass, but the Express HTTP integration test is skipped because backend dependencies are absent locally. A lockfile install was blocked by npm registry TLS chain verification; TLS was not weakened. Commit `7453bb3` was pushed; Render restarted healthy with the database connected and Pages returned HTTP 200. Stage 2 remains incomplete until owner-isolation HTTP and restart integration tests pass in a dependency-enabled environment.

## Stage 3 — Isolated runtime adapters

- Select and document an isolated runtime service (container or remote sandbox), threat model, supported capabilities, license and operating cost.
- Add one adapter first (dependency-free static has already begun; next candidate: Node/Vite in a disposable container), with time/memory/CPU/disk/network limits, unique workspace, no host secrets, package policy, logs, health check and cleanup.
- Add explicit runtime capability manifests for Node, Python and later Docker/mobile SDKs; unsupported toolchains must return a clear unsupported result.
- Do not execute generated commands in the Express process or expose arbitrary host shell.

**Exit evidence:** malicious-command/escape/secret-isolation tests and real build/start/stop integration in disposable runtime.

**Architecture and selector checkpoint (2026-10-13):** reviewed the user-supplied OpenHands, OpenCode, Frigate, Transformers, and Ollama source archives and compared current official runtime documentation. The owner requested Daytona, E2B, and local isolated runner support with best-fit selection. A tested provider selector and authenticated status endpoint are implemented; they do not execute code. Selection is single-provider, local-only data cannot fall back to hosted providers, and execution remains disabled by default. No source has been sent to a provider and no generated commands are enabled. See `docs/architecture/PROJECT_RUNTIME_DECISION.md`.

**Daytona integration stage (2026-10-13):** the owner-scoped project build flow can now request checks explicitly (`executeChecks: true`); that choice is persisted for retries. Auto mode uses Daytona only when its API key and reviewed snapshot are configured; unsupported E2B/local adapters fail closed. Check results and bounded/redacted output are emitted in the project SSE stream and the status is persisted on the run/artifact. Static validation and packaging continue if checks are unavailable or fail, but the result is reported honestly. Daytona request behavior remains mocked and live execution remains disabled unless the operator configures the explicit feature flag. The concurrency cap is enforced per backend process; the configured monthly amount is not a hard billing cap and must be paired with provider account limits. No user-facing control is wired yet. Next: add the UI opt-in/status, then implement E2B/local adapters and prove a harmless live project and cleanup before enabling production use.

## Stage 4 — Real build/test/debug loop

- Derive a test plan from project acceptance criteria and runtime capabilities.
- Implement a permissioned tool registry with JSON schemas, owner/workspace binding, timeouts, bounded output, audit events and cancellation.
- Capture actual command exit status/stdout/stderr. Run build, relevant tests and static/security checks; distinguish pass/fail/skipped/unavailable.
- Permit bounded, targeted repair from observed errors, with retry caps and regression reruns.
- Keep model decisions separate from execution authority; require approval for destructive operations, paid resources and production actions.

**Exit evidence:** controlled failure, inspected actual logs, targeted repair and demonstrated regression test; no fabricated tool output.

## Stage 5 — Interactive preview and responsive verification

- Proxy isolated runtime ports through project-scoped signed sessions, not raw dynamic host ports.
- Add health/restart/stop, server and browser console logs, runtime error reporting, responsive viewport sizes and screenshot capture.
- Add Playwright or equivalent for real navigation/forms/flows and accessibility checks; hot reload only when runtime supports it.
- Make each preview short-lived, quota-bound, owner-isolated and cleaned after stop/expiry.

**Exit evidence:** preview is the actual running app and automated interaction plus viewport checks pass.

## Stage 6 — Complete artifacts, deployment and advanced orchestration

- Artifact Center: source, validated ZIP, README, env example without secrets, migrations, test report, screenshots, manifest and known limitations.
- Add explicitly authorized Git/provider integrations and preview deployment before production; show provider-confirmed logs/status and health check.
- Add specialist agents only where tasks are independent, use canonical state and conflict controls, and require orchestrator verification.
- Evaluate God's Eye View only for relevant geospatial projects; keep optional and independently secured.
- Expand React/Vite, Next.js, Python, full-stack/database, PWA, Android/React Native, Flutter and Docker adapters one at a time after the runtime test contract exists.

## Definition of done

Track the 12 acceptance scenarios in `ZEARN_ENGINEERING_ACCEPTANCE_TESTS.md`. A feature is complete only with implementation, integration, relevant repeatable tests, handled errors, security review, documentation and evidence. Overall mission remains open until every critical scenario has an evidence-backed PASS or an explicitly accepted scope boundary.
