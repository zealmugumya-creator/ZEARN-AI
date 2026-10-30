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

## Phase 2b/2c — Cognitive core (2026-10-30)

Delivered on the chat path without replacing the provider engine or the context
engine: `promptBudget.js` (section budgeting + history trim), merged and reranked
retrieval from both candidate sources, a deterministic intent layer over the
existing agent registry, per-turn `turn_trace` SSE events, `GET /api/self`, and
knowledge provenance columns with a quarantine filter.

Measured: core suite 76/76; project suite 248 pass / 3 environmental failures
(browser not installed, two dependencies absent locally). No live provider or
database check yet.

Next in this phase: label a retrieval set from the production corpus (the current
benchmark is a curated pool), add embedding retrieval behind the same reranker,
feed self-model limitations into routing policy, and record per-task success rates
from the turn traces.

## Phase 2d — Control semantics (2026-10-30)

Added the layer that decides *what may influence a turn*, not just what can be
computed: a workspace with typed claim statuses and a budgeted admission step
(`workspace.js`), a deterministic grounding score reported per turn
(`grounding.js`), a frozen retrieval holdout that is reported separately from the
development benchmark (`eval/holdout.js`), and a promotion gate with a
hash-chained ledger for unverified knowledge (`promotionGate.js`,
`auditLedger.js`). `npm run test:core` now gates the deploy job in
`.github/workflows/deploy.yml`.

Measured: core suite 111/111; project suite 248 pass / 3 environmental failures
unchanged; holdout baseline recall@6 0.96, MRR 0.94, false returns 0.25.

Next in this phase: exercise the promotion routes against a real database,
decide whether `QUARANTINE_AUTOLEARN` should be enabled, and add a procedural
store only once a repeatable workflow exists to promote into it.

## Phase 2e — Examination fixes (2026-10-30)

Closed the P0/P1 items from `docs/audit/ZEARN_EXAMINATION_2026-10-29.md` that do
not need a database or a model call: one budget for the whole chat turn (F-01),
the PostgreSQL full-text ranking query and a visible fallback (F-02), prompt text
kept out of the fact store (F-04), `http_api` path validation with risk
escalation after untrusted web content (F-07), the dead agent import (F-06), a CI
gate that runs the project suite and the client build (F-10), and portable Chrome
discovery for the browser acceptance test (F-11).

Measured: core suite 130/130; project suite 252/252 with no skips; server boots
and answers `/health` without a database.

Still open from that report: F-03 (retrieval quality on a labelled production
set), F-05 (execution feedback in the build loop), F-08 (two-account memory
isolation), F-09 (dependency audit and upgrades), and executing the rewritten
query against PostgreSQL.

## Phase discipline

The Phase 3 database preflight is available as `cd server && npm run db:check`. It only inspects the configured PostgreSQL schema and emits missing table/column/index names; it does not print credentials or modify data/schema. Run it only in the Zearn backend environment after confirming `DATABASE_URL` is configured for the intended Zearn database. Do not point it at Agribridge.

For each phase: inspect → plan → implement → test → security review → document → deploy only when authorized and verified. Record files, actual commands/results, failures, security/performance notes and next phase. A failed gate blocks dependent work, not safe independent work.
