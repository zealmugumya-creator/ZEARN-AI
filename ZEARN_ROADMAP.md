<<<<<<< HEAD
# ZEARN Roadmap

**Baseline:** audit dated 24 October 2026 (`ZEARN_SYSTEM_AUDIT.md`), commit `74fd7a4`.
**Rule:** a phase is complete only when its acceptance test passes against the deployed build. A button existing is not completion.

---

## Phase 0 — Stabilise the delivery path (current)

**Goal:** one frontend, one backend, one build that is verifiably the thing users run.

- [ ] Choose the canonical backend (`server.js` has the features; `index.js` is what Render runs).
- [ ] Port missing routes into the chosen backend or remove their UI entry points.
- [ ] Fix route ordering so the 404 middleware is last.
- [ ] Delete or deliberately revive `client/src` (currently dead code).
- [ ] Replace the hardcoded production API URL with a build-time value.
- [ ] Rotate the GitHub token embedded in the git remote; move admin password out of the client.
- [ ] Add a CI job that runs `npm test`, `node --check` and the client build on every push.

**Acceptance:** a single `npm run build` + `npm start` pair reproduces production; every UI panel has a live endpoint; CI is green.

---

## Phase 1 — Identity, ownership and safety

**Goal:** user data cannot be read or written by another user.

- [x] Derive session identity from the verified JWT; reject body/header identity for signed-in users. Guests are limited to `g_…` ids so a forged header cannot claim a user UUID.
- [x] Scope rating writes to the conversation owner.
- [ ] Scope conversations, messages, uploads and artifacts to an owner id enforced in every query.
- [x] Add per-identity rate limits: signed-in users are limited by account, guests by IP (chat 500/15 min, admin 100/15 min).
- [x] Validate image MIME and size on the vision route; other upload routes do not exist yet.
- [x] Add an audit log for admin actions and conversation deletion, readable at `GET /api/admin/audit` (never stores the admin token).
- [x] Add security headers (`nosniff`, frame denial, referrer and permissions policy, HSTS in production).
- [ ] Restrict CORS to a configurable allow-list (the current CORS still accepts any origin with credentials).
- [ ] Store user files privately with signed URLs once upload routes exist.

**Acceptance:** automated tests prove user A receives `403/404` for every user-B resource; a forged session header cannot read another user's chat.

---

## Phase 2 — Memory that holds a conversation ✅ (implemented, pending deployment)

**Goal:** "Continue" resumes the right project and the right topic.

- [x] Load authoritative DB history before generating a reply.
- [x] Summarise turns that fall outside the verbatim window.
- [x] Carry working-memory topics and the previous message into the prompt.
- [x] Reuse the active specialist for short follow-ups.
- [ ] Deploy and verify with a scripted continuity test: "Build a store called Alpha" → "Add payments" → "Make the payment button blue" → "Continue".
- [ ] Add conversation-scoped summarisation for very long threads (token budget, not a fixed 24-message window).

**Acceptance:** the scripted continuity test passes against production with no repeated clarifying question.

---

## Phase 2b — Measured knowledge retrieval (started)

**Goal:** retrieval quality is a number, not an impression.

- [x] Merge the keyword (ILIKE) and full-text (tsquery) retrievers and de-duplicate facts before prompting.
- [x] Add BM25-style reranking with exact-phrase, category and confidence signals (`server/retrievalRank.js`).
- [x] Add an evidence floor so a query with no lexical support returns no facts instead of a weak guess.
- [x] Add a labelled benchmark (`server/tests/fixtures/retrievalCorpus.js`, `server/eval/retrievalEval.js`): 40 facts, 23 queries (19 answerable, 4 no-evidence).
- [x] Baseline recorded at k=6: recall 1.00, MRR 0.97, no-evidence false-return 0.00. **Curated-pool result, not a production claim.**
- [ ] Run the same benchmark against the production corpus with human-labelled queries.
- [ ] Add embedding retrieval so paraphrases without shared words can be found.
- [ ] Add a CI check that fails when recall@6 or MRR drops by more than 5 points.

**Acceptance:** the benchmark runs in CI against a versioned dataset; a retrieval change is accepted only with a recorded before/after delta.

---

## Phase 2c — Self-model (started)

**Goal:** the system reports what it can do from telemetry, not from self-description.

- [x] `GET /api/self` returns provider readiness, model capabilities, knowledge provenance counts, retrieval benchmark and uptime.
- [x] Limitations are derived from data: no ready provider (critical), cooling providers, unconfigured providers, missing vision, quarantined facts, retrieval below target or unmeasured.
- [ ] Add per-task success rates from recorded turn traces.
- [ ] Add resource and latency budgets to the limitations list.
- [ ] Feed the self-model into routing and planning decisions.

**Acceptance:** disabling every provider key makes `/api/self` report `healthy: false` with `no-ready-provider`, and no capability is reported without a configured model that declares it.

---

## Phase 3 — Project workspace and artifacts

**Goal:** Zearn returns a project, not a wall of text.

- [ ] Introduce `projects` as the core object (owner, name, status, stack, timestamps).
- [ ] Link conversations, files, tasks, runs and artifacts to a project.
- [ ] Add a workspace view: overview, files, tasks, runs, artifacts.
- [ ] Persist generated artifacts (code bundles, documents, images) with a stable URL.
- [ ] Add ZIP export with a real manifest (`ZEARN_PROJECT.json`), README and setup instructions.
- [ ] Add a task table with status, dependencies and the agent that owns each task.
- [ ] Show an execution timeline (planner → builder → tester → reviewer) from recorded runs.

**Acceptance:** "Build me a small expense tracker" produces a downloadable ZIP that contains a runnable project and a manifest; the artifact survives a page reload.

---

## Phase 4 — Real coding agent and sandbox

**Goal:** build, run, test and repair inside an isolated workspace.

- [ ] Workspace filesystem rooted outside the source tree, one directory per project.
- [ ] Tool layer with explicit permissions: read, write, delete, execute, network.
- [ ] Sandboxed command execution with CPU/memory/time limits and no host secrets.
- [ ] Run → observe → fix loop with a configurable attempt cap (3–5).
- [ ] Diff-first review before applying changes; checkpoints for restore.
- [ ] Git integration: branch per task, commit per checkpoint, PR creation behind approval.

**Acceptance:** the agent fixes a seeded failing test in a sample project inside the sandbox and presents the diff; a rejected change leaves the workspace untouched.

---

## Phase 5 — Vision and perception

**Goal:** an uploaded image is always analysed by a vision model or an explicit error is shown.

- [x] Route images only to vision-capable models.
- [x] Rotate Gemini keys; never substitute a text-only answer.
- [ ] Structured vision output (layout, text, defects) for UI review.
- [ ] Screenshot → critique → fix loop for generated websites.
- [ ] Persist uploaded images with the message (currently they disappear on reload).
- [ ] Add a second vision provider for failover.

**Acceptance:** a screenshot of a broken layout returns structured findings and a proposed fix; an invalid key returns a clear, non-deceptive error.

---

## Phase 6 — Model gateway and routing

**Goal:** models are replaceable workers.

- [x] Model registry: capabilities, cost, latency, availability (`server/modelRegistry.js`, read-only `GET /api/models`).
- [x] Task-based ordering wired into the chat path (code / reasoning / long-context / general) with full fallback preserved.
- [x] Rotate across numbered provider keys (`GROQ_API_KEY_1…4`, `GEMINI_API_KEY_1…2`) instead of only the bare key name.
- [ ] Context window and licence metadata; embeddings task.
- [ ] Per-request policy overrides from the client and cost accounting.
- [ ] Health checks, cooldowns and context-preserving fallback (partially present).
- [ ] Token and cost accounting per task.
- [ ] Local runtime adapters (Ollama / llama.cpp) with hardware detection and safe defaults.
- [ ] Prompt/response logging that never stores secrets.

**Acceptance:** disabling the primary provider mid-conversation produces a completed reply with the same context; the UI shows which model answered.

---

## Phase 7 — Learning with evidence

**Goal:** improvement is measurable, not asserted.

- [x] Every learned fact carries provenance (`source`, `evidence`), confidence and a review state (`verified`).
- [x] Quarantine model-generated and web-derived facts until an admin promotes them; both RAG paths read verified rows only.
- [ ] Dataset of real task outcomes with pass/fail evidence.
- [ ] Benchmark harness per task type (coding, debugging, retrieval, vision).
- [ ] Versioned evaluation results; no model swap without a benchmark delta.
- [ ] Rollback for any promoted change.

**Acceptance:** a new model or prompt version is promoted only with a recorded benchmark comparison; poisoned input cannot enter trusted memory without review.

---

## Phase 8 — Coworking and deployment

**Goal:** humans and agents share a project safely.

- [ ] Project roles: owner, developer, designer, reviewer, viewer; server-enforced.
- [ ] Comments on files, tasks and artifacts converted into tasks.
- [ ] Deployment adapters with preview-first flow and explicit approval for production.
- [ ] Background runs with pause/resume/stop and completion notification.
- [ ] Uptime, error tracking, latency and failed-payment alerting for hosted users.

**Acceptance:** two accounts collaborate on one project with correct permissions; a production deploy requires an explicit approval event recorded in the audit log.

---

## Non-negotiables carried from the mandate

1. Never claim a capability that the deployed build does not implement.
2. Never answer an image request with a text-only model.
3. Never let a user read another user's data because a header said so.
4. Never mark a phase complete without an executable acceptance test.
5. Prefer one maintained implementation over two drifting ones.
=======
# ZEARN 2.0 Roadmap

**Status date:** 2026-10-13 (refreshed against pushed `main` at `6326f64`). This roadmap is evidence-led: source/tests, user screenshots/logs, and live production state are separate. The mission remains open.

## Current delivery state

- Latest pushed commit: `6326f64` on `main`. The live Pages admin HTML contains the updated security-metric labels; Render `/health` returned 200 with `db: ok`. Exact Render deployed SHA, GitHub Actions result, and production Supabase state remain unverified.
- Latest local verification: `server/npm run check`, Vite client production build, static verification (14 HTML pages and 10 PWA/static files), configured server suite 131/131 with loopback access enabled, and focused security-signal tests 3/3. The security tests are a separate script and are not included in the 131-test suite. The broad-learning test asserts prompt construction, not an actual provider-generated answer.
- Highest remaining release blockers: live authenticated image-to-vision-provider round trip; route-wide tenant authorization tests; production DB/schema and deployment verification; end-to-end upload/code/image reading; gesture recognition on an actual webcam; and isolated coding execution.
- Next implementation order: evaluate the broad-learning response on an available configured provider, then verify the image pipeline with controlled provider tests, then tackle live deployment/database evidence when the correct connections are available. Continue the sandboxed coding-engine design only after durable state and safety gates are demonstrated.

See `ZEARN_PROGRESS.md` for the current status ledger and `ZEARN_ACCEPTANCE_TESTS.md` for repeatable gates and evidence.

**Charter crosswalk:** The phases named in the Transformation Charter are the mission-level sequence. Older numbered sections below preserve earlier implementation planning and are historical workstreams, not a conflicting claim that the charter's later phases are complete.

## Immediate verification gate

1. `6326f64` is pushed to `main`; review any future local changes before committing or releasing.
2. Current local repairs pass the syntax, 131-test configured suite, focused 3-test security suite, and client build/static verification; rerun relevant checks after each code change and update the evidence matrix.
3. Keep the live vision round trip open until an authenticated real image is confirmed to reach a configured multimodal model and the result is visibly grounded in that image.
4. Run any database preflight only after confirming the backend targets the correct ZEARN Supabase project. No production SQL has been run in this refresh.
5. After any upload, compare the deployed commit SHA and test the actual client; a successful build alone is not feature verification.

## Phase 1 — Architecture audit (complete)

- Map active frontend/backend/database/auth/provider/agent/tool/data paths and test existing behavior.
- Deliverable: [`ZEARN_SYSTEM_AUDIT.md`](ZEARN_SYSTEM_AUDIT.md).

## Phase 2 — Identity, tenant boundaries and route inventory (in progress; blocking foundation)

1. Confirm Render production `REQUIRE_LOGIN`; make secure behavior explicit without breaking public signup/login.
2. Inventory each API route: auth middleware, principal, owner predicate, rate limit, data class and write risk.
3. Consolidate the two auth systems behind one principal/session contract with migration compatibility.
4. Replace raw `x-session-id` identity on private routes with account-derived owner or explicitly scoped guest token.
5. Add unauthenticated and cross-account tests for chat, memory, MCP, files, analytics, vision, incidents, downloads and approvals.
6. Verify CORS/origin/session behavior from the real Pages app and test deployed services without exposing secrets.

**Completed locally so far:** production login defaults/Render setting, explicit public auth paths, header-only API and admin credentials, fail-closed placeholder MFA endpoints, exact CORS origin validation, upload/artifact size limits, resolved-owner scoping for memory/MCP/analytics/build/download routes, generated-file owner filtering, shared admin guards on knowledge writes/user listing/incident/alert/RootNet/system metrics, SSRF-hardened URL fetching, and focused helper/file-isolation tests. See [`ZEARN_PHASE_REPORT.md`](ZEARN_PHASE_REPORT.md).

**Still required:** full route inventory and HTTP cross-account tests, device/service credential design, Render/Pages live verification, and guest-session hardening. The phase gate is not yet met.

**Gate:** private reads/writes are denied to another account; signup/login work; no secret/config is returned to clients.

## Phase 3 — Canonical conversation memory and continuity

**Progress (code pushed; Render not verified):** chat history is loaded from owner-scoped PostgreSQL rows; browser-provided history is ignored; user/assistant turns are persisted around inference; rolling summaries are tied to the active conversation. UUID request IDs provide transactional duplicate detection and replay for completed requests, with a per-conversation active-turn guard. A same-page manual retry reuses its original request ID; reopening a chat now restores progress for active turns. Automatic POST retries remain disabled. Live PostgreSQL migration/concurrency and cross-account tests, durable retry of failed requests after reload, and structured decisions/tasks remain.

**Additional continuity progress:** the conversation endpoint now includes owner-checked active/failed turn metadata; reopening a chat polls active saved turns, shows progress, and reloads the canonical transcript on completion. Unit/browser-script coverage passes, but production PostgreSQL/HTTP integration and durable retry of failed requests remain open.

1. Load canonical recent messages by `(conversation_id, verified_owner)` before inference; browser history becomes cache only.
2. Persist user input before inference and assistant output after; make writes idempotent and surface persistence errors.
3. Scope summaries to a thread; keep profile and long-term user memory separate.
4. Assemble recent turns + active-thread summary + relevant project notes + explicitly retained profile memories.
5. Persist topic, active task, unresolved questions and decisions; add edit/forget memory controls.
6. Test: “build Alpha” → “add payments” → “make its button blue” → “continue”, with concurrent threads and two accounts.

**Gate:** server history is authoritative; compaction retains decisions; cross-user/project leakage tests pass.

## Phase 4 — Project/workspace domain and migration strategy

**Initial project/task/artifact slices implemented:** owner-scoped `zearn_projects`, `zearn_tasks`, and `zearn_artifacts`; project/task list/create/status APIs; conversation-to-project linking; authenticated artifact list/download/delete; project ZIP persistence in PostgreSQL; and a minimal project/task/artifact sidebar. Selected-project metadata and compact task state reach chat and build prompts as untrusted user context. Additive migrations preserve existing records. Durable agent runs, task dependencies/assignment, automatic planning, project source files, Git, and coworking remain unimplemented. Live migration/API behavior still needs verification against ZEARN's configured PostgreSQL database.

1. Add versioned migrations and a migration ledger for new domain state.
2. Introduce owner-scoped workspace/project/thread/task/run/artifact IDs and foreign keys.
3. Migrate conversations into default workspaces without losing messages; provide rollback.
4. Store project requirements, decisions, stack, task state, file index and verification evidence.
5. Select one production frontend and one build/deploy path; retire duplicates incrementally.

**Gate:** existing users retain history; migration is reversible and tenant-scoped.

## Phase 5 — One orchestrator and observable tasks

1. Compare `agentRouter.js`, `server/Agents/` and `orchestrator.js`; select one production path and port useful behavior before removing duplicates.
2. Persist task graph, run, model/provider, tool approvals, status, files, outputs, errors and evidence.
3. Implement bounded plan/execute/observe/retry/review with pause/resume/cancel and checkpoints.
4. Model agents as roles + capabilities + permissions, not unbounded personalities.
5. Stream concise progress from persisted state; expose technical evidence on demand.

**Gate:** reconnect/restart shows accurate run state; cancellation stops tool use; retry limits prevent loops.

## Phase 6 — Secure coding workspaces and execution

1. Start with read-only repository indexing and proposed diffs; do not let a public SaaS agent edit the host machine.
2. Add ephemeral per-task workspaces/branches and filesystem allowlists.
3. Run code only in container/remote sandboxes with CPU, memory, time, disk, process and network controls.
4. Add explicit file, test, build and Git tools with validated schemas; keep secrets out of agent workspaces.
5. Add bounded build/test/fix loops (max attempts configurable); gate destructive/external/production actions on approval.

**Gate:** adversarial tests block traversal, secret access, network escape and cross-workspace reads; project code only executes in sandbox.

## Phase 7 — Durable artifacts and honest delivery

1. Store ZIPs/documents in owner/project-scoped persistent storage with checksums, retention and authorized download; do not depend on Render local disk.
2. Generate manifest, README and setup instructions; scan secrets and exclude temporary files.
3. Present artifacts, previews, diffs and actual checks as the primary result.
4. Add Artifact Center and project restore/version support.
5. Test archive contents, secrets, permissions, expiry and restoration.

**Gate:** artifacts remain retrievable securely; “tested” requires attached sandbox evidence.

## Phase 8 — Provider/model registry and evidence-based routing

1. Normalize existing provider functions behind text/vision/stream/tool/health interfaces without breaking fallback behavior.
2. Track modality, context, tool support, license, privacy/region, cost and hardware per model.
3. Replace guessed scores with reproducible ZEARN evaluations for coding, debugging, continuity, vision, latency, cost and failure rate.
4. Add `LOCAL`, `LOW_COST`, `BALANCED`, and `BEST_AVAILABLE` policies and record actual provider/model per run.
5. Compare Qwen3-Coder/Qwen3-VL, available Kimi open models and compatible APIs at implementation time.
6. Evaluate Ollama/llama.cpp for user-local inference; use vLLM/SGLang only on suitable GPU infrastructure; adopt LiteLLM only if it reduces real maintenance.

**Gate:** routing tests are deterministic; provider status does not leak keys; fallback is observable.

## Phase 9 — Vision and optional spatial intelligence

1. Add end-to-end image contract tests from upload/capture through multimodal provider to structured result/UI; never silently use text-only inference.
2. Keep capture user-initiated/visible and define consent, retention and deletion before scheduled processing.
3. Make screenshot/UI review distinct from actual browser testing.
4. Prototype Qwen3-VL through compatible serving and evaluate model size, latency, license and hardware.
5. Prototype God’s Eye View as an optional **local MCP integration**. Keep it out of Render; restrict queries to user-requested public spatial data, and audit dataset/feed terms.

**Gate:** image reaches a capable model; unavailable capability is clearly reported; no non-consensual identity/biometric tracking.

## Phase 10 — Coworking, RBAC and sharing

1. Add workspace membership/roles and backend permission checks.
2. Add invitations, revocation, scoped expiring links and audit logs.
3. Separate human/agent identities; agents cannot exceed task/project permissions.
4. Add comments on tasks/files/artifacts with explicit conversion to task.

**Gate:** least-privilege, revocation and cross-tenant tests pass.

## Phase 11 — Deployment, health and UX

1. Add deployment adapters only after sandbox verification, security review and artifact provenance.
2. Require confirmation for production/destructive/external actions; provide preview deployments first.
3. Make all UI modes views of the same project/task state; mobile prioritizes chat/progress/preview/artifacts, desktop adds files/diffs/terminal.
4. Present result, changed files, real test evidence, warnings and next action; hide raw logs by default.
5. Show evidence-based build/test/security/dependency/docs/deployment health.

**Gate:** deployment claims match live service evidence; tasks resume correctly after navigation/reload.

## Phase discipline

The Phase 3 database preflight is available as `cd server && npm run db:check`. It only inspects the configured PostgreSQL schema and emits missing table/column/index names; it does not print credentials or modify data/schema. Run it only in the Zearn backend environment after confirming `DATABASE_URL` is configured for the intended Zearn database. Do not point it at Agribridge.

For each phase: inspect → plan → implement → test → security review → document → deploy only when authorized and verified. Record files, actual commands/results, failures, security/performance notes and next phase. A failed gate blocks dependent work, not safe independent work.
>>>>>>> origin/main
