# ZEARN Engineering Progress

**Updated:** 2026-10-18
**Baseline:** GitHub `main`; see the checkpoint sections below for pushed revisions and deployment evidence.
**Working state:** Project-run route HTTP identity behavior has a local Express test, but real PostgreSQL two-owner/restart integration remains incomplete. Daytona and E2B adapters are implemented behind explicit safety gates; no live sandbox call has been verified.

## Verification and handoff refresh (2026-10-18)

- Rechecked repository state: branch `main`, HEAD `67f44c0` (`feat: track project acceptance criteria honestly`), equal to `origin/main`. The only untracked path is the pre-existing `server/scripts/` directory; it was preserved and not inspected or modified.
- `cd server && npm test` in the restricted environment: **211 passed, 13 failed, 0 skipped**. Failures came from blocked loopback mock-server requests and Chrome child exit code `2147483651` (`0x80000003`), including local-model auth/gateway, preview HTTP, project-run HTTP, vision-provider mock and browser acceptance tests.
- Repeated the full command with local loopback/browser permission: **226 passed, 0 failed, 0 skipped** before the code improvement. After implementing and testing release revision reporting, repeated it again: **227 passed, 0 failed, 0 skipped** in 35.8 seconds. This verifies the synthetic project archive/preview flow in headless Chrome at desktop/mobile widths, local model gateway HTTP contract, preview HTTP security/owner stop, and project-run HTTP identity behavior against a deterministic query double.
- `cd server && npm run test:client`: **8 passed, 0 failed**. `cd client && npm run build`: **passed**, verifying 14 HTML pages and 10 PWA/static files.
- `cd server && npm run check` did not return completion output and was interrupted; status is **NOT VERIFIED**. Do not report it as passing.
- Added `/health.revision`, populated only from Render's documented `RENDER_GIT_COMMIT` when it is a valid full SHA; invalid/arbitrary text is rejected. The helper and sanitization regression test are in `server/releaseRevision.js` and `server/test/aiDiagnostics.test.js`. It is local/unpushed and therefore not yet visible in production.
- No live provider, production DB, Render environment, Cloudflare setup, or production deploy was touched. A healthy public `/health` signal recorded in earlier work does not identify the deployed Git SHA until this revision is deployed.
- The new `docs/ZEARN_*` files are concise shared-memory summaries that link to the detailed audit, roadmap, research map, and acceptance matrix; they do not copy the full design history.

Next: verify live Render/Pages source revisions via a safe read-only source that reports commit SHA; if unavailable, keep deploy status **NOT VERIFIED**. Then review runtime configuration and arrange a harmless, explicitly approved E2B project build/preview only after the owner confirms source transfer and provider-charge implications. Acceptance requires actual provider build/test/HTTP readiness, persisted bounded logs/status, and verified cleanup; global execution stays disabled. Do not deploy without owner approval.

## Learning-source diagnostics stage (2026-10-15)

Inspected the deployed startup/curiosity logs and the source path. The log's `no usable HTTPS sources` outcome could not identify whether DuckDuckGo returned no results, its HTML fallback was blocked, or Wikipedia failed: the curiosity loop swallowed both search errors, and the crawler discarded upstream status details. This is the verified observability defect; the external cause of the empty results is not yet proven.

Implemented locally:

- DuckDuckGo and Wikipedia lookups now return bounded source-health categories (results, no results, HTTP/rate limit, timeout, TLS, network, invalid response) alongside their existing content.
- Curiosity no-source logs and `curiosity_log.error_message` record those categories instead of suppressing them. Arbitrary exception text, query URLs, response bodies, and credentials are not persisted.
- Existing `searchWikipedia()` callers retain their original return shape; the detailed result is opt-in through a separate helper.
- Source URLs still must be HTTPS and model-extracted facts still must point to the exact evidence URL. This is diagnostics, not a claim that self-learning now succeeds.

Verification on the local PC: focused learning/search tests **11 passed**; backend suite **205 passed, 0 failed** when local mock-server networking was enabled; backend syntax check passed; client production build passed (14 HTML pages and 10 PWA/static files). The restricted run without loopback permission failed local mock-server tests, as expected. Ollama is installed but its local `127.0.0.1:11434` endpoint was unreachable during this audit, so no local model call or benchmark was possible. Commit `deebc0e` was pushed to GitHub `main`. Render `/health` returns `healthy` and `db: ok`, but Render's project dashboard says access denied and `/health` exposes no deployment SHA, so rollout of this commit is not verified.

Artifact inspection remains blocked: the exact Claude conversation/artifact link currently redirects to login/reauthentication. No sign-in was automated and no artifact design was inferred.

## Deployed checkpoint — presentation outline navigation (2026-10-14)

- Replaced the dense grid of tiny presentation cards with a responsive, large slide-by-slide outline viewer.
- Added accessible Previous/Next controls, current slide position, and complete bullet rendering across the whole outline (not just the first twelve slides). All generated content remains inserted as text.
- Kept the label explicit that this is an outline preview, not a rendered preview of the PowerPoint theme/layout.
- Verification: `cd server && npm run test:client` (**7 passed**); `cd client && npm run build` (**passed**, 14 HTML pages and 10 PWA/static files verified); `git diff --check` (**passed**).
- Commit `2852dbe` is on GitHub `main`. A read-only request to `https://zearn-frontend.pages.dev/?verify=2852dbe` returned HTTP 200 and the served HTML contains the slide-by-slide preview, Previous, and Next controls.
- This is a UI quality improvement only. It does not satisfy generated-app runtime preview, browser interaction tests, or live gesture recognition. No actual browser slide interaction was automated.

## Checkpoint — project-run HTTP owner isolation (2026-10-14)

- Added an Express HTTP integration test covering unauthenticated rejection (401), cross-owner hiding (404 without changing state), and the verified owner's versioned pause action.
- Registered the test in the standard backend suite. It uses a deterministic query/store double; this verifies the HTTP/auth/route boundary, not a live PostgreSQL transaction or production identity middleware.
- Verified the full backend suite: **187 passed, 0 failed, 0 skipped**, including the existing preview HTTP integration test. Local HTTP tests require loopback access; an unprivileged run in the restricted sandbox cannot reach its own mock servers.
- Backend syntax check passed. Client production build passed and verified 14 HTML pages plus 10 PWA/static files.
- This stage does not prove live Render/Supabase schema state, process-restart behavior against PostgreSQL, production auth configuration, or any sandbox provider call.
- The latest production code deployment was reported by the owner as commit `f508e49`; the current test/docs changes are local until pushed.

## Current milestone — bounded static preview

Implemented locally:

- Added `server/projectPreview.js`: dependency-free static project filtering, root `index.html` requirement, path normalization, 50-file/3 MiB bounds, 20 global/3 per-owner caps, random bearer IDs, one-hour expiry and owner stop.
- Updated `server/serverPatch.js`: create/serve/stop preview routes; MIME and restrictive response headers; static route fallback. Existing HTML-only preview uses the same bounded lifecycle.
- Updated `server/index.js`: after the existing project generation/validation/ZIP persistence, attempt a static preview; report available/unsupported honestly; say explicitly that generated code and tests were not run.
- Updated `client/index.html`: real iframe preview with script-only sandbox, reload/stop controls and capability limitations.
- Added focused preview tests and a frontend wiring assertion; registered focused test/syntax checks in `server/package.json`.

The preview checkpoint is on GitHub `main` as `d04ea6f`. The cache-busted Pages response includes the preview UI and the Render health endpoint returned healthy with database connected. HTTP-level route tests still skip locally without server dependencies, and no browser automation or generated-code execution was claimed.

## Current checkpoint — durable project run state

Implemented, tested, pushed, and host health confirmed:

- Additive PostgreSQL migration and startup schema for bounded project runs with owner/project scope, status, JSON specification/runtime profile/checkpoints, safe failure summary, timestamps, and optimistic versioning.
- Owner-scoped list/get APIs; the project builder creates a project when necessary and persists run transitions/checkpoints through planning, build, review, validation/repair, packaging, completion or failure.
- Generated artifact events include project/run IDs; the frontend selects the generated project and refreshes its task/artifact views.
- Unit tests cover input bounds, owner-filtered queries, version conflicts, lifecycle transition validation, checkpoint bounds, additive migration, and frontend project selection.
- Run summaries and saved planning briefs redact common credential forms before database persistence.

The durable run record is persisted, but run execution is still model-driven and not yet an isolated runtime. Cancellation and restart recovery are tracked separately below; Stage 2 is not complete until recovery, retry/resume semantics, and the owner-isolation HTTP matrix pass.

## Deployed checkpoint — cross-instance build cancellation

Implemented locally:

- Added an owner-scoped `POST /api/projects/:projectId/runs/:runId/cancel` transition. It is idempotent for already-cancelled runs and rejects terminal runs.
- Added a bounded database poller so a worker on any Render instance observes the durable `cancelled` state and aborts its active generation.
- Threaded abort signals through text and vision model adapters. An aborted request stops provider fallback instead of starting another potentially billable provider call.
- Added a cancel button to the project-build stream; terminal build events remove the control. Cancellation is reported separately from build failure.
- Added tests for owner/project-scoped cancellation monitoring and interruption of a live local model request.

Verification: backend full suite **147 passed, 0 failed, 1 skipped** (route integration remains skipped because Express dependencies are absent); focused run/cancellation tests **12 passed**; backend syntax check passed; client production build passed and verified 14 pages plus 10 PWA/static assets. Commit `f76e8a5` is on `origin/main`; Pages returned HTTP 200 with the new cancel control, and Render `/health` returned `healthy`, `db: ok`, Node `v20.20.2` after restart.

Not yet implemented: pause/resume, restart recovery/retry, a real owner-isolation HTTP test for the cancel endpoint, or durable continuation of interrupted model output. A cancelled request aborts active generation; a server restart does not resume the model call.

## Deployed checkpoint — expired-lease restart recovery

Implemented locally:

- Added an additive `lease_expires_at` column/index migration. Existing running rows receive a one-time 10-minute rollout grace period.
- Running workers renew a 45-second lease while polling their owner-scoped run state; checkpoints also refresh the lease.
- Startup and a bounded 15-second recovery sweep atomically mark expired `running` rows `failed`, preserve the interrupted phase in a compact checkpoint, and explicitly record `resumable: false`. This avoids claiming model output can resume when that output was not durably checkpointed.
- Added schema-audit/migration/store tests for the lease and restart transition.

Verification: backend full suite **149 passed, 0 failed, 1 skipped**; the focused recovery/schema suite **19 passed** after the final SQL-bound refinement; backend syntax checks passed. Commit `8bfd9f8` is on `origin/main`; Render restarted and `/health` returned `healthy`, `db: ok`, Node `v20.20.2`; Pages returned HTTP 200. The live lease column was not independently queried; startup runs the additive `ALTER TABLE` and begins the recovery sweep only after database setup.

This checkpoint does not implement pause/resume or automatic retry; those remain Stage 2 work.

## Deployed checkpoint - safe pause, resume, and retry

Implemented, tested, and deployed:

- Added owner/project-scoped pause, resume, and retry endpoints. State transitions use optimistic versions; only paused/blocked runs can resume and only failed runs can retry.
- A running worker polls its durable state and aborts its active model request when paused. The lease heartbeat remains active only while the run is `running`.
- The build stream exposes Pause and Cancel controls. Paused/failed streams offer a resume/retry action tied to the same project and run IDs.
- Resume/retry reuses the sanitized persisted request and planning brief, avoiding a duplicate planning call. It restarts code generation from the saved brief; it does not claim to recover partial model output or continue at an exact token/file boundary.
- Added unit tests for allowed/disallowed lifecycle transitions, owner scope, and aborting a provider request after a persisted pause.

Verification: focused run-store tests **9 passed**; focused cancellation/pause tests **3 passed**; backend syntax check passed; client production build passed and verified 14 HTML pages plus 10 static/PWA files. Full backend suite **152 passed, 0 failed, 1 skipped** with localhost mocks enabled. The skip is the existing Express route integration test because server dependencies are not installed locally. Commit `6eeeac6` is on `origin/main`; Cloudflare Pages returned HTTP 200 and its response contains the pause/resume/retry UI. Render restarted after the push and `/health` returned `healthy`, `db: ok`, Node `v20.20.2`. Live authenticated pause/resume/retry route behavior has not been exercised.

## Deployed checkpoint - project-run action route tests

Implemented and pushed as `7453bb3`:

- Extracted cancel, pause, resume, and retry registration into `server/projectRunRoutes.js`, preserving the same identity middleware and owner-scoped store calls.
- Added dependency-free handler tests for registration/auth middleware binding, cross-owner 404 behavior, pause checkpoint/version handling, and distinct resume/retry transitions. These call registered handlers directly; they are **not** HTTP integration tests.
- Added the route module to the backend syntax check and the new tests to `npm test`.

Verification: route-handler tests **3 passed**; backend syntax check passed; full backend suite **155 passed, 0 failed, 1 skipped** with localhost mocks enabled. The Express HTTP integration test remains skipped. `npm ci --ignore-scripts --no-audit --no-fund` could not install dependencies because the npm registry connection fails TLS verification (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`); TLS verification was not disabled. After commit `7453bb3`, Render restarted and `/health` reported `healthy`, `db: ok`, Node `v20.20.2`; Pages returned HTTP 200. The actual HTTP/two-owner matrix remains pending a trusted CA configuration and dependency installation.

## Runtime architecture evaluation

Reviewed the five user-supplied source ZIPs in place (without extracting them into ZEARN) and recorded top-level licenses, roles, limits, and a safe runtime boundary in [PROJECT_RUNTIME_DECISION.md](docs/architecture/PROJECT_RUNTIME_DECISION.md). The owner chose support for all options with best-fit selection (not fan-out). No provider was provisioned, no source was sent to a runtime provider, and no paid sandbox was created.

**Runtime adapter + project-run integration stage (2026-10-13):** Connected explicit `executeChecks: true` requests to the existing owner-scoped build lifecycle, persisted the opt-in and bounded check outcome for retries/run history, and emit real pass/fail/blocked/not-run status through SSE and the artifact response. The composer now fetches backend runtime readiness, requires an explicit checkbox, discloses source transfer/provider charges, and renders actual check output as text. Automatic dispatch selects Daytona only when its API key and reviewed snapshot are configured; E2B/local remain explicitly unavailable. Daytona uses private Linux VMs, blocked outbound networking, bounded text-only uploads and commands, short TTL, output/time limits, cleanup and process-level concurrency enforcement. There is no ZEARN-enforced monthly spend cap—the provider account needs its own billing controls. No real provider call has been made. Live execution remains disabled by default. The official SDK install failed due to a local certificate error, so native fetch calls Daytona's documented API.

## Runtime provider selection foundation

- Added a provider-neutral selector for Daytona, E2B, and a separately operated local isolated runner. Auto mode prefers E2B for ordinary Linux builds, Daytona for Windows/nested-Docker needs, and a private local runner only for local-only data policy. Explicit provider requests do not silently fail over.
- Added authenticated `GET /api/project-runtime/status`, which reports configuration readiness without returning secret values, identifies when a Daytona adapter is available, and clarifies that a declared monthly amount is not a hard provider billing cap.
- Runtime remains disabled unless the global execution flag, positive monthly budget, and concurrency limit are configured. The local runner also requires explicit enablement, token, declared VM/microVM isolation, OS/Docker capabilities, and a private/local HTTPS endpoint; plain HTTP loopback is allowed only outside production.
- No provider API was called and no project source was transferred. The selector is not a claim that generated code has been run.

Verification for this integration stage: runtime execution tests and status tests cover explicit opt-in, real exit status handling, missing/unsupported providers, secret redaction and concurrency. The full backend result is 179 passed, 0 failed, 1 skipped with local-loopback permission; the existing Express preview route integration remains skipped when its dependencies are unavailable. No live Daytona request has been made. Next: wire the frontend control, then arrange the separately configured disposable provider proof; mocked tests are not live acceptance.

## Verification performed before the durable run checkpoint

- `cd server && npm run test:project-preview`: **5 passed**.
- `cd server && npm run test:client`: **6 passed**.
- `cd server && npm run check`: **passed**.
- `cd server && npm run test:project-runs`: **6 passed**.
- `cd server && node --test test/databaseSchemaAudit.test.js`: **11 passed**.
- `cd server && npm test`: **144 passed, 0 failed, 1 skipped** with loopback enabled. The preview HTTP integration test remains skipped because `server/node_modules` is absent (Express and the server-route dependencies are not installed).
- `cd server && npm run test:project-preview-routes`: exits successfully with that explicit dependency skip; actual HTTP route assertions remain unverified here.
- `cd client && npm run build`: **passed**; Vite and the static verifier checked 14 HTML pages and 10 PWA/static files, including the generated-project selection update.
- No browser-driven preview interaction test, real provider, live database, migration, Pages or Render deployment was verified.

## Durable run checkpoint deployment verification

- Commit `3c010fa` is on `origin/main`.
- Cloudflare Pages, cache-busted with the commit identifier, serves the updated generated-project selection code.
- Render restarted after the push and `/health` returned `healthy` with `db: ok`; the application awaits startup schema setup before reporting ready. The new table has not been independently queried in the live database.
- No generated project was built in production, and no restart-recovery or pause/cancel behavior was claimed at that checkpoint.

## Not done / do not infer

- No npm/pnpm install or generated server/project command execution.
- No runtime for dependency-backed apps, Python, Docker, mobile SDKs or multi-service systems.
- No persistent preview session across process restart or multiple backend instances.
- No generated-project unit/e2e/security tests; static validation is not an execution test.
- No direct production database query or generated-project acceptance run was performed.
- The complete acceptance matrix remains mostly not tested; see `ZEARN_ENGINEERING_ACCEPTANCE_TESTS.md`.

## Next concrete actions

1. Resolve the local npm trust-chain issue and run owner-isolation HTTP plus restart integration tests for project runs.
2. (Completed 2026-10-17; see Synthetic project browser acceptance below.) Extend browser acceptance to responsive layouts and navigation.
3. After the owner chooses a sandbox provider, implement and threat-model a disposable isolated runtime; do not enable generated shell/dependency execution before then.
4. Continue the acceptance matrix in `ZEARN_ENGINEERING_ACCEPTANCE_TESTS.md`.

See `ZEARN_ENGINEERING_AUDIT.md`, `ZEARN_VIBE_ENGINEERING_ROADMAP.md`, and `docs/architecture/WORKSPACE_ARCHITECTURE.md` for the baseline and design.

## Interactive React/Vite preview runtime checkpoint (2026-10-14)

Implemented an opt-in preview path for saved owner-owned Vite projects:

- The authenticated API loads source files from the owner's saved ZIP; it does not trust client-provided source. Project ownership and stop actions remain owner-scoped.
- A dedicated E2B microVM template is required. Preview is disabled unless the operator explicitly enables both preview and project execution, configures a positive declared budget and concurrency, an E2B key, and the reviewed secret-free preview template. The declared budget is **not** a provider-enforced spend cap.
- The runtime accepts only the bounded safe text files allowed by the existing project runtime validator, requires root `package.json`, root `index.html`, and Vite, installs dependencies with lifecycle scripts disabled, and builds with a fixed Vite command. Network egress is constrained to `registry.npmjs.org`; no app/provider secrets are passed into the sandbox.
- The UI starts the preview only after an explicit click and backend health check. It embeds the preview in a script/forms-only sandboxed iframe, discloses that its temporary link is accessible to anyone who obtains it, and provides an authenticated Stop control. Sessions expire after at most 10 minutes.
- Operational caveat: session handles are in-process. If the Render process restarts, the preview may persist until E2B's configured TTL, but ZEARN may no longer have a session ID to stop it early. The provider TTL is the cleanup backstop.

Verification: `npm run check:project-runtime` passed; client tests **7/7 passed**; focused preview/runtime/source tests passed after rerun; `npm test` **202 passed, 0 failed, 0 skipped** with loopback enabled; client production build passed and verified 14 HTML pages plus 10 PWA/static files; `git diff --check` passed before this documentation-only update. Mocked E2B tests verify expected SDK calls, host checks, readiness, owner checks, safety limits, and cleanup. **No real E2B sandbox, Render credentials/template configuration, live generated project, or real browser interaction was exercised.** Therefore this is not end-to-end acceptance and generated preview is unavailable until the operator configures the required Render variables/template. The preview URL is temporarily public to anyone who has it; avoid sensitive/demo-private project data.

Next stage at the time: inspect production configuration without exposing secrets and add synthetic-project browser acceptance. The local Chrome acceptance was later completed on 2026-10-17 (see below); E2B remains disabled until the operator has reviewed its required template and safety/billing controls.

## Fresh engineering baseline (2026-10-17)

- Re-inspected the checked-out `main` repository and current roadmap. The worktree is otherwise clean except for the pre-existing untracked `server/scripts/` directory; it was left untouched. No production services or live database were accessed during this baseline.
- `cd server && npm test`: **220 passed, 0 failed, 0 skipped** when local loopback access was enabled for the suite's temporary HTTP/provider mock servers. The restricted run initially reported failures in those same loopback-dependent tests; the rerun passed without source changes.
- `cd server && npm run test:client`: **8 passed, 0 failed**; `npm run check:project-runtime`: **passed**.
- `cd client && npm run build`: **passed**, verifying 14 HTML pages and 10 PWA/static files. `npm run check` is not a client script; the backend syntax-check command was started separately but did not return promptly and was interrupted, so it is **not counted as passed**.
- The test suite is still predominantly unit/route tests. Passing mocked E2B/Daytona tests does not prove a live sandbox, deployed configuration, generated-project dependency install, or a browser acceptance run.
- Existing implementation already includes model-free evidence extraction, persistent curiosity outcomes, configurable local-model routing and Cloudflare Access header support; the remaining local-inference bridge is an external Cloudflare Tunnel/Access setup, not a missing header adapter. Cloudflare Zero Trust setup was opened, but the Free-plan selection and tunnel/service-token provisioning have not been confirmed complete.

### Next verified work

1. Cloudflare tunnel setup is intentionally deferred at the owner's direction; do not continue provisioning Cloudflare or create a tunnel route while pursuing the remaining work.
2. Continue project lifecycle acceptance beyond the synthetic browser check: broaden responsive layouts, assets and navigation coverage; report full-stack/dependency-backed projects as unsupported unless an isolated runtime is explicitly configured and verified.
3. Repair the restricted/full-stack builder gap and poor/incomplete project output with deterministic acceptance fixtures and tests, without claiming execution where it was not run.
4. The local Ollama bridge is still unverified. Revisit alternate secure connectivity methods only when requested; never expose the local model port or put credentials in Git/chat.
5. Keep the engineering acceptance matrix open until each scenario has evidence; the browser smoke test does not complete the transformation mission.

## Synthetic project browser acceptance (2026-10-17)

- Added `npm run test:project-browser` and included the test in the standard backend suite and syntax gate. The test uses the installed local Chrome executable (override with `ZEARN_CHROME_PATH` on other machines); if Chrome is unavailable it records an explicit skip.
- Test flow: package a synthetic dependency-free project as a ZIP; reopen the ZIP with ZEARN's archive reader; run ZEARN static validation; create a short-lived owner-scoped preview; check response security headers; open the preview URL in headless Chrome at desktop and mobile widths; verify page rendering, responsive CSS behavior, a button interaction, and in-page navigation.
- Verification: local Chrome browser test **1 passed** across desktop and mobile viewports; the expanded full backend suite **221 passed, 0 failed, 0 skipped**; client source tests **8 passed**; project runtime syntax gate **passed**; backend syntax gate **passed**; client build **passed** (14 HTML pages and 10 PWA/static files verified).
- This is a real browser smoke test of the static preview path and artifact round trip, but only for synthetic dependency-free HTML. It does not test generated project model quality, external assets, screenshot/visual review, dependency-backed app execution, E2B/Daytona, production auth/database, or deployed code. Full acceptance items A, C and G remain **PARTIAL**; K is **PARTIAL** (two viewport layout checks, no screenshot review).
- Cloudflare remains paused by user direction; no tunnel, DNS route, or Access credentials have been created.
- Verification checkpoint `66c3831` was pushed to GitHub `main`. Post-push read-only probes returned Render `/health` = `healthy` with `db: ok`, and Cloudflare Pages HTTP **200**. Neither public endpoint exposes the deployed commit SHA, so availability is confirmed but rollout of this exact revision is **not independently confirmed**.

## Model connectivity and local bridge (2026-10-18)

- Inspected the current workspace before changes: `main` at `6ac8644`, two commits ahead of `origin/main` at `67f44c0`; pre-existing untracked `server/scripts/` preserved. Git ownership safeguard was retained by using a command-scoped safe-directory override; no global Git setting changed.
- User's local ZEARN desktop window showed project build failure and `tried: none configured`. The client uses the hosted Render backend, while `LOCAL_LLM_URL=http://localhost:11434/v1` on Render would target Render itself. Exact live Render provider configuration remains unverified: `/health` is healthy (version 4.0.0, revision absent) and unauthenticated `/api/providers` returns 401. No secret value was read.
- Ollama is running on the owner's PC and exposes five installed model IDs. ZEARN's real `callAI` text adapter to `qwen2.5:7b` returned the synthetic `ZEARN_LOCAL_TEST_OK` in 30.26s. A second end-to-end test sent one synthetic prompt through the existing authenticated loopback gateway to Ollama and returned `ZEARN_BRIDGE_TEST_OK` in 5.79s; unauthenticated gateway access returned 401. Gateway used a random in-memory key, an ephemeral loopback port and was stopped after the test. No Render call, external provider, user content, persistent credential or public tunnel was involved.
- Implemented clearer no-provider guidance, whitespace-only-key rejection, required environment-variable names in protected provider diagnostics, admin status guidance, regression tests, and `server/MODEL_CONNECTION_TROUBLESHOOTING.md`.
- Verification: `npm test` **230 passed, 0 failed, 0 skipped** with loopback permission; `npm run test:model-configuration` **3 passed**; `npm run test:local-model-gateway` **4 passed**; `npm run check:ai-diagnostics` passed; client production build passed and verified **14 HTML pages and 10 PWA/static files**; `git diff --check` passed. An initial restricted gateway run failed on local-socket `fetch` (`EACCES`); the same targeted suite passed when loopback access was enabled.
- Verified from source that chat, review, notebook, vision, admin tests, and project plan/code/review/repair stages call the same `callAI` adapter in `server/aiProviders.js`. No separate builder provider-selection path was found in those request handlers.
- Not done: production provider presence/authentication or live inference, public Render-to-PC connectivity, Tailscale/Cloudflare provisioning, UI model request to production, push, or deploy. Cloudflare stays deferred; public Tailscale Funnel requires the reviewed setup and approved installation/public-exposure step.
- Exact next: review the Tailscale Funnel setup and install/login prerequisites with the owner; only then establish a public token-protected route if confirmed. Afterward configure the gateway URL/key in Render without showing secrets and run the protected provider diagnostic. Do not claim cloud bridge success before an authorized remote request passes.

## Tailscale Funnel model bridge: live text acceptance (2026-10-18)

- Owner explicitly approved enabling Tailscale Funnel, a public HTTPS route, configuring the gateway secret in Render, and forwarding ZEARN prompts to Ollama on the PC. Cloudflare was explicitly deferred. The already-existing Funnel route to local port 3001 was preserved; a separate route was added to the model gateway. Raw Ollama remains loopback-only.
- Configured Render's masked local-model settings for the Funnel URL, `qwen2.5:7b`, gateway bearer credential, and `llama3.2-vision`; saved/redeployed existing remote source revision `67f44c0`. This was a Render environment redeploy, not a Git push and not deployment of current local source changes.
- Verified unauthenticated public gateway access returns HTTP 401 and an authorized synthetic gateway request returns HTTP 200. Then used the installed ZEARN desktop app with a harmless synthetic prompt; it returned exact `ZEARN_REMOTE_MODEL_OK`, with UI provider metadata `Local (qwen2.5:7b)`. This verifies the production text path Render -> Funnel -> authenticated loopback gateway -> actual local Ollama. First app response took approximately 50 seconds.
- Credential hygiene: earlier temporary gateway values were accidentally exposed in tool output, so they were invalidated by stopping/restarting with fresh random credentials and updating Render. The final fresh credential remains masked in Render and in the active gateway process environment; it is not included in Git or this log. Do not inspect or reproduce it.
- The gateway is currently a hidden standalone Node process, not a Windows service/startup task. Local PC sleep/reboot, gateway process exit, or Ollama shutdown will break the bridge. This must be resolved before calling the bridge operationally durable; ask before creating persistent startup configuration.
- `LOCAL_VISION_MODEL=llama3.2-vision` is configured but image inference is **NOT TESTED**. No user image/camera frame was transmitted. Render `/health` returned healthy/version 4.0.0 but no source revision; deployed source remains identified only by the Render UI SHA `67f44c0`.
- No local code was pushed. Worktree source at `6ac8644` contains uncommitted diagnostic/test/doc updates; pre-existing untracked `server/scripts/` was preserved. Earlier verification remains: backend suite 230/230, targeted model config 3/3, gateway mocks 4/4, client build (14 HTML + 10 static assets), diagnostics syntax, and `git diff --check` passed before this documentation update.

## 2026-10-18 — Gateway and vision release checks

- Changes: hardened local gateway with JSON-only requests and exact model allowlist; updated safe local vision fallback to `moondream:latest`; replaced retired Gemini 2.0 Flash defaults (including direct ZEARN vision fallback) with current Gemini 3.6 Flash; added synthetic local vision smoke script and regression coverage; updated model setup and shared handoff records.
- Commands/results: `npm test` with loopback permission — **232 passed, 0 failed**; `npm run check` — passed; `npm run build` — passed (14 HTML + 10 PWA/static files); `node test/localVisionSmoke.mjs moondream:latest` — HTTP 200; staged `git diff --check` — passed.
- Synthetic vision output identified a red apple and green leaf. Llama 3.2 Vision could not load in the installed local Ollama runtime due unsupported `mllama` architecture. No user images/camera frames or hosted-provider API calls were used.
- The Render env still explicitly selects the failing Llama vision model. Production image flow is therefore **NOT TESTED**. The backend and PC gateway configuration must be updated separately; the gateway's running process does not hot-load these source changes.
- Gemini model IDs were modernized based on official current Google docs; this selects a hosted provider only if the configured routing reaches Gemini. No token values or provider responses were inspected.
- Release decision: pushed as `6493c25794fbd0a92a84b226f33a26c5d909049b`. Public Render health reports that exact revision, `healthy`, DB `ok`; Pages `/admin` returns 200 and includes the new diagnostics copy. Backend/frontend deployment is **PASS**. Production vision remains **NOT TESTED** until the Render model variable and local gateway process are updated; preserve unrelated untracked `server/scripts/` and never stage it.

## 2026-10-18 — Local vision continuation

- Started the existing Ollama service after a read-only check found it stopped. The local API reports the installed `moondream:latest` and four other model IDs.
- Re-ran `node test/localVisionSmoke.mjs moondream:latest` with loopback permission: **HTTP 200**, actual model `moondream:latest`; generated synthetic illustration only.
- Local gateway on `127.0.0.1:11435` is still running and returned **401** to an unauthenticated probe. Its Node process predates the hardened source. Its key is not available in the current shell environment; did not inspect or print it, and did not stop the working listener.
- Render health still reports code revision `6493c25794fbd0a92a84b226f33a26c5d909049b` healthy with DB `ok`. Pages `/admin` returns the updated diagnostics copy. The documentation-only commit `b253a0c` is pushed but Render continues to report the application code revision, which is expected because no runtime code changed in that commit.
- Blocker/next: Render's masked `LOCAL_VISION_MODEL` must be changed from `llama3.2-vision` to `moondream:latest`; then arrange a secure gateway restart using its existing key without displaying it. The Chrome UI automation runtime stopped when it could not verify the active tab URL, so no dashboard setting was changed. After safe restart, test one synthetic image through ZEARN end-to-end.
- Owner requested downloading Llama 3.2 Vision and using the open Chrome. The model was already present (`ollama show`: 10.7B, Q4_K_M, `mllama`); a fresh synthetic-image attempt returned HTTP 500, `unknown model architecture: 'mllama'`. Official maintainer guidance says the recent runner build does not support it, re-pulling does not help, and suggests rollback to 0.24.0. No duplicate model download or software downgrade was performed; approval is pending for the runtime downgrade.

### Next acceptance actions

1. Exercise production vision once using a harmless synthetic image with no person; confirm model routing and unauthorized 401 without inspecting credentials.
2. Inspect a secure Windows startup/service strategy for the gateway; get owner approval before making it persistent and never put the key in plaintext scripts.
3. Rerun test/build checks and review uncommitted code; request explicit approval before pushing/deploying local changes.
4. Resume project-generation completeness/responsive-quality acceptance and keep sandbox execution explicitly gated.
