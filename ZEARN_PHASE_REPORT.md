# ZEARN Phase Report — Phase 2: Identity and tenant-boundary hardening

**Date:** 2026-10-06
**Status:** Partial; selected high-risk routes hardened. Full API inventory, HTTP-level cross-account tests and production verification remain open.

## Follow-up audit and continuity repair (2026-10-12)

- Added additive source/migration repairs for legacy curiosity and crawl-cache columns and explicit attempt-outcome logging. These changes are local and have not been applied to Supabase or deployed.
- Fixed episodic writes so they require direct retention language, and applied the same consent gate to AI-driven long-term profile/fact extraction. The user’s explicit “for this test, remember …” phrasing remains accepted.
- Improved server startup and history-load errors so database failures are observable instead of silently appearing as empty conversation lists. Added targeted persistence and migration tests.
- Expanded chat attachment support in source for text/code/CSV/PDF/DOCX and improved actual PDF/DOCX text extraction. This remains unverified end-to-end because `server/node_modules` is absent and npm restore is blocked (network install hung; offline cache lacks `docx`). Scanned PDFs still need OCR/vision.
- Fixed the upload request's multipart header: it previously inherited the shared `application/json` header, so browser FormData requests had no correct boundary. The server now rejects missing boundaries clearly; the client-script regression check covers the request contract. A live upload round trip has not yet been run.
- Confirmed source routes vision image requests through only configured multimodal providers; an unavailable/broken vision provider should return an explicit warning rather than deliberately falling back to a text-only provider. The reported text-only response remains unexplained without deployed SHA, live configuration and request-level logs.
- Checks after upload-parser extraction: the complete configured server suite passed **82/82**, including chat turns/history, client script, curiosity persistence/migration, explicit memory consent, multipart parsing, vision security and upload safety. Syntax checks pass. Live database/deployment checks remain open; `server/node_modules` is absent, so actual Express startup and provider/database integration were not run locally.
- No production database, Render/Cloudflare configuration, GitHub push or deployment was changed. Local branch was one commit behind `origin/main`; the fetched upstream commit also weakens auth rate limits, so it is not safe to merge wholesale.

## What changed

- Production now requires a logged-in account by default; Render explicitly sets `REQUIRE_LOGIN=true`. Only signup, login and OAuth callbacks bypass the login gate. Local development remains guest-friendly unless explicitly configured.
- Narrowed public-auth exemptions and added tests for the environment policy and exact public routes.
- Bound memory, MCP, analytics, project-build and generated-file operations to a verified account or validated high-entropy guest session. Chat rate limits now key on resolved identity rather than a client-chosen header.
- Protected global incident, alert, RootNet and system-metrics operations with the administrator guard while device-level identity is not implemented.
- Hardened the server-side URL fetcher against common SSRF paths: HTTPS/default-port only, rejects local/private/reserved DNS answers, pins the selected public address for the request, refuses redirects and caps response size/time.
- Restricted shared notebook learning to administrators to reduce global knowledge-base poisoning risk.
- Added generated-document owner metadata; file lists and downloads now filter by owner. Generated names are collision-resistant; legacy files lacking owner metadata fail closed.
- Added ownership checks and unguessable identifiers to temporary generated-file downloads; sandboxed HTML previews with a restrictive CSP.
- Removed a hardcoded monitor password from the served-page source and its duplicate; monitor access now validates an administrator token against the backend. Fixed the standalone MCP/notebook session headers and ensured downloads carry authentication.
- Removed query-string credentials from API authentication and stopped suggesting admin tokens in page URLs. Operator page shells are served without privileged data; their protected API routes still enforce admin authorization.
- Disabled the legacy MFA send/verify endpoints with explicit `501` responses: there is no configured SMS/email delivery, the old implementation accepted caller-supplied user IDs, and it logged generated codes. MFA login remains unsupported and is documented as such in the existing UI.
- Routed bulk knowledge seeding, learning triggers and user-list access through the shared admin guard. Admin credentials are accepted via the supported headers only; secrets in JSON request bodies are ignored.
- Fixed credentialed CORS origin matching to require an exact allowlist match and removed route-level wildcard/reflected-origin headers from chat, notebook streaming and authenticated file downloads.
- Bounded manual multipart notebook extraction to 12 MB and capped generated HTML previews at 1 MB and temporary text files at 2 MB to reduce memory-exhaustion risk.

## Files changed

- `server/index.js`, `server/serverPatch.js`, `server/docAgent.js`, `server/authUtils.js`, `server/urlSafety.js`
- `server/package.json`, `server/test/authorization.test.js`, `server/test/urlSafety.test.js`, `render.yaml`
- Served page sources and synced client copies: `server/index.html`, `server/notebook.html`, `server/mcp-panel.html`, `client/index.html`, `client/notebook.html`, `client/mcp-panel.html`
- `ZEARN_SYSTEM_AUDIT.md`, `ZEARN_ROADMAP.md`, `ZEARN_PHASE_REPORT.md`

## Tests performed

- `npm run check`: passed, including server patch, auth middleware and new authorization test syntax.
- `npm run test:authorization`: 7 passed, including owner-isolated document creation/list/download checks, MFA route policy, query-token rejection, header-only admin credential checks and exact CORS origin matching.
- `npm run test:upload-safety`: 3 passed for bounded streaming reads, 413 handling and UTF-8 byte-size checks.
- `npm run test:url-safety`: 2 passed, covering URL scheme, local/private IP, DNS and port rejection.
- Regression tests: router 15, vision 4, learning 3, web 2, local-auth 2, world-data 5 passed.
- Total configured automated tests executed: **43 passed, 0 failed**.
- `git diff --check`: passed (only Git line-ending normalization warnings were reported).

## Security considerations and limits

- This is not a complete authorization certification. The global production login gate authenticates accounts, but some remaining multi-tenant features still need route-by-route owner predicates and HTTP-level cross-account tests.
- URL fetches pin a DNS-validated public IP, reject redirects and enforce limits. This reduces SSRF risk; it is not a substitute for a general outbound network egress firewall.
- Guest sessions are browser-held bearer capabilities; accounts are required in production for all private API access. Anyone who steals a guest session value can act as that guest.
- Preview URLs are intentionally short-lived bearer links with 192-bit random IDs and a restrictive browser sandbox CSP; anyone possessing a preview URL can view that preview until it expires.
- Generated files without sidecar owner records are hidden/undownloadable. Render-local generated files are not durable across service replacement unless a persistent disk is configured.
- The global knowledge-import action now requires the admin credential. No per-user private notebook-learning store has been introduced yet.
- MFA delivery/verification is deliberately unavailable until a real delivery provider and a login-bound, short-lived challenge flow are implemented. Accounts with MFA enabled remain unable to complete login in the current UI; this was already unsupported and must be addressed before claiming complete account recovery/authentication behavior.
- Admin page shells are not authorization boundaries; all sensitive data/actions must remain behind protected APIs. The SSE endpoint currently requires an admin header; native `EventSource` cannot set one, so live SSE needs a short-lived ticket design before it can be considered usable.
- Changes are local only. No Render dashboard mutation, push, deployment, paid-provider call, or production database access was performed.

## Remaining work / next phase

1. Finish route-by-route review of every `/api/*` handler, especially incident/device workflows, RootNet enrollment, status/metrics and admin integrations; add HTTP integration tests across two accounts.
2. Verify production account creation/login and authorization from the live Pages app and Render service; confirm the deployed service uses the expected environment.
3. Replace guest bearer IDs with a server-issued signed/rotatable guest credential and address CSRF/session storage where applicable.
4. Continue Phase 2 until the full authorization gate passes. Then begin Phase 3: canonical server-loaded conversation history and thread-scoped summaries.

---

# ZEARN Phase Report — Phase 3: Server-canonical conversation continuity (initial slice)

**Date:** 2026-10-06
**Status:** Partial; implemented locally and not deployed. The Phase 3 gate is not met yet.

## What changed

- Chat inference now loads up to 12 recent messages from PostgreSQL using both the conversation ID and verified owner. Browser-supplied `history` is ignored, and only bounded `user`/`assistant` rows are admitted as context.
- The user turn is saved before model inference; the assistant turn is saved before the response stream is marked complete. Summarization uses the saved transcript rather than browser state.
- Added UUID-v4 request IDs, payload hashing, and a PostgreSQL `chat_turns` ledger. The transactional claim checks ownership, rejects key reuse with a different payload, prevents parallel active turns in one conversation, replays completed responses, and makes stale/failed turns reclaimable. Message rows are uniquely linked to a request ID to prevent duplicate turn rows.
- Rolling summaries are scoped to the active conversation, carried forward across summary updates, and injected into that same conversation's later prompts. Other recent summaries remain separate user-level context.
- The backend refuses temporary unsaved conversation IDs. The chat UI reports conversation-save failures instead of silently creating an unsaved `tmp` thread; voice and monitor chat use saved conversations too.
- Removed automatic repeated POST attempts in chat: an ambiguous connection failure should not silently append duplicate user turns or trigger duplicate model work.
- Added a user-triggered “Retry same request” action for failed chat submissions/streams. It retains and resends the original payload, conversation URL, and UUID request ID, allowing the server ledger to replay a completed response instead of creating a second turn. Partial streamed assistant text is removed before retry. This retry handle currently lives only in the page session; reload recovery is not implemented.
- Fixed a browser parser issue: a literal `</script` inside a regex could close the page's only inline script early. The escaped form preserves the regex while keeping the HTML script intact.
- Added focused tests for chronological/safe history normalization and main inline-script parsing.
- Added `npm run db:check`, a read-only PostgreSQL schema preflight for the conversation tables and indexes. It prints no connection string or credentials and performs no DDL or data writes.
- Aligned both checked-in base schemas with the runtime knowledge loader by using its required `knowledge_fact_unique UNIQUE (fact)` constraint instead of the obsolete unique index on the first 120 characters. Added an additive conversation-turn ledger migration for Supabase/PostgreSQL; it does not delete/rewrite messages or facts. It has not been run against production.
- Corrected the backend's existing knowledge cleanup to keep the newest row only when the entire `fact` text is identical. Similar facts sharing a 120-character prefix are preserved. This cleanup is part of backend startup and will run against the configured DB after deployment, so it remains undeployed pending review.

## Files changed

- `server/index.js`
- `server/memorySystem.js`
- `server/conversationHistory.js` (new)
- `server/chatTurnStore.js` (new)
- `server/test/conversationHistory.test.js` (new)
- `server/test/chatTurnStore.test.js` (new)
- `server/test/clientScript.test.js` (new)
- `server/package.json`
- `server/databaseSchemaAudit.js` and `server/checkDatabaseSchema.js` (new; read-only schema preflight)
- `server/test/databaseSchemaAudit.test.js` (new)
- `client/index.html`
- `ZEARN_SYSTEM_AUDIT.md`
- `ZEARN_ROADMAP.md`
- `ZEARN_PHASE_REPORT.md`

## Tests performed

- `npm run check`: passed.
- `npm run check:continuity`: passed as a focused syntax gate for chat-turn storage and memory code.
- `node --check memorySystem.js`: passed.
- `npm test`: 57 automated tests pass, including fake-transaction-store coverage for duplicate claims, active-turn conflicts, replay and changed-payload rejection; a client assertion that retry reuses its original request key; and schema/cleanup safety checks. The live network check is separated as `npm run test:smoke`; it failed before reaching the service because this environment could not resolve `zearn-backend.onrender.com` (`ENOTFOUND`).
- `npm run test:client`: passed; main inline script parsed.
- `npm run db:check`: not run because no database URL is configured in this local environment; direct Supabase Studio inspection was unavailable. The user reports that the exposed Render database password has been rotated, but rotation and the target project have not been independently verified here.
- `npm run test:conversation-history`: 3 passed.
- `git diff --check`: passed (Git reported line-ending normalization warnings only).
- Live Render or Pages behavior was not verified from this environment.
- The supplied Supabase screenshots show a distinct `zearn` project (eu-west-1), separate from `agribridge`, and list `knowledge`, `conversations`, and `conversation_messages`; the visible alphabetical list does not show `chat_turns`. The supplied DDL confirms `conversations.id TEXT`, `session_id TEXT`, and `updated_at TIMESTAMPTZ`; the messages view showed `conversation_id TEXT` and `id BIGINT`. These types match the additive migration. The screenshots do not prove Render's `DATABASE_URL` points to this project. No Supabase project was changed.
- Render Shell is blocked on the displayed free plan. The additive migration matches the supplied table types but has not been run against production.

## Security and performance considerations

- This removes browser role injection from the primary chat history path and keeps reads/writes owner-scoped. It does not replace a full HTTP-level authorization test suite.
- User content is persisted before inference. If the provider fails, that user turn remains without an assistant response; the same-page retry reuses its request ID. Reopening a chat now detects recent failed/active turns and polls active work, but it does not reconstruct and resend a failed request payload after reload.
- The transcript is bounded to 12 recent rows and each row to 8,000 characters. PostgreSQL reads/writes add latency to chat turns; production timing has not been measured.
- The database-ledger behavior is unit-tested against a fake transaction store, not an actual PostgreSQL instance. A retry button handles failures while the current page remains open; manually submitting a new message after losing that page can still create another turn.
- Summaries are model-generated content and are labeled as saved context, not instructions. Memory edit/forget controls and structured task/decision state remain missing.

## Remaining work / next phase

1. Run `npm run db:check` in the Zearn backend environment with its existing `DATABASE_URL`; inspect the missing-object report before applying any migration. This check does not change the database.
2. Confirm Render's `DATABASE_URL` targets ZEARN's Supabase project, then apply the additive migration only after review; do not point it at Agribridge.
3. Verify the additive PostgreSQL DDL and claim/replay behavior against a disposable PostgreSQL test database; add owner-isolation, refresh, summary-compaction, and parallel-thread HTTP tests.
4. Extend recovery with a durable retry payload/status policy (without storing image secrets in browser storage) and an end-to-end HTTP test against PostgreSQL.
5. Add explicit topic, active-task, unresolved-question and decision state, plus user memory controls.
6. Continue Phase 2's route-by-route authorization gate in parallel; do not claim the full workspace is complete.
7. After continuity tests pass, build the durable project/workspace/task/artifact domain (Phase 4), then the sandboxed coding/runtime workflow.

The prior continuity and new-chat progress fixes are pushed as `cc1c982`; the active-turn recovery fix is pushed as `0e69b67`. Render deployment is not verified. No production database mutation was performed.

## Phase 3 follow-up — Supabase verification and mobile send feedback

- User-provided Supabase SQL Editor output confirms `chat_turns` exists, `conversation_messages.request_id` exists, and all four expected migration indexes exist. The additive migration is therefore not needed for the current Zearn database state.
- User-provided Render Deploys screenshot confirms commit `4cd8d40` reached Live. User-provided conversation screenshots show successful same-thread recall, and the ledger query shows three completed turns with one user and one assistant row each.
- The user then reported a later send appeared stuck, with no thinking indicator, and subsequent sends were blocked. The frontend showed progress only after new-conversation creation completed, and that create request had no timeout. This was a plausible source of silent waiting; this diagnosis does not establish the exact cause of that particular production request.
- The first follow-up fix renders progress before creating a conversation and bounds that request with a 20-second timeout, restoring the send control with an explanatory error on timeout. A further local fix keeps the thinking indicator mounted until the first streamed reply text arrives, avoiding a blank assistant bubble while the provider is still working.
- The same-page checks assert that new-chat progress appears before the save request, conversation save has a timeout, and stream headers alone do not clear the thinking state. The latest full suite passed: 57 tests, 0 failures; `npm run check:continuity` and `git diff --check` also passed.
- The first-token progress fix is pushed as `cc1c982` (`fix: keep thinking state until first token`). The earlier new-chat progress fix is `f7a7661`. This confirms GitHub received the code, not that Render completed a deployment.
- A subsequent recovery slice adds owner-scoped in-progress/failed turn metadata to conversation loads. Reopening a chat with an active turn restores a visible progress row, polls the canonical conversation, refreshes the saved assistant reply when it completes, and releases the composer when the turn ends or exceeds the five-minute recovery window. Failed turns show a clear message instead of an unexplained blank transcript. The change is pushed as `0e69b67`; Render deployment and live behavior are not yet verified.
- The latest test run after this recovery slice passed **59 tests, 0 failures**, and `npm run check:continuity` passed. The recovery helper is unit-tested for owner isolation and pending-turn query scope; browser tests verify visible recovery and composer locking. No live PostgreSQL/Render integration test has been run.
- This recovery slice changes `server/chatTurnStore.js`, `server/index.js`, `server/test/chatTurnStore.test.js`, `server/test/clientScript.test.js`, and `client/index.html`, in addition to this report.

## Phase 4 — Initial owner-scoped project containers

**Date:** 2026-10-07
**Status:** Implemented locally; tests pass. Not yet pushed or deployed.

### What changed

- Added `zearn_projects` with owner key, name, description, and timestamps, plus nullable project links on conversations. Existing conversation rows are preserved.
- Added project create/list/detail APIs with validated lengths and owner predicates. Conversation creation only accepts a project owned by the current verified account/guest identity.
- Added minimal sidebar project creation/selection, per-project conversation filtering, and project assignment for newly created chats.
- Active project name/description is passed into model context as quoted user data with explicit prompt-injection boundaries.

### Files changed

- `server/projectStore.js` and `server/test/projectStore.test.js`
- `server/index.js`, `server/chatTurnStore.js`, `server/databaseSchemaAudit.js`
- `server/test/chatTurnStore.test.js`, `server/test/clientScript.test.js`, `server/test/databaseSchemaAudit.test.js`
- `server/package.json`, `client/index.html`
- `services/database/migrations/20261007_001_projects.sql`
- `ZEARN_SYSTEM_AUDIT.md`, `ZEARN_ROADMAP.md`, `ZEARN_PHASE_REPORT.md`

### Tests and security notes

- `npm test`: **63 passed, 0 failed**.
- `npm run check`: passed. `npm run check:continuity`: passed.
- Project helper tests assert owner-scoped SQL and bounded input. Browser-script tests confirm project fetching and project attachment; migration tests confirm the migration is additive.
- `git diff --check`: passed. No production database or Render changes were made. PostgreSQL/HTTP cross-account tests are still needed.

### Remaining work / next phase

- Add project settings/update controls, structured decisions/tasks, durable artifacts and workspace membership/roles.
- Run the new additive migration against the verified ZEARN database (or confirm the startup DDL created the same objects) and run `npm run db:check`.
- Verify project isolation with two real accounts and confirm Render deployment before relying on the sidebar feature.

## Phase 4 follow-up — Durable project task tracking

**Date:** 2026-10-07
**Status:** Implemented and locally verified; deployment/database state not verified.

### What changed

- Added additive migration `20261007_002_project_tasks.sql` for owner-scoped tasks related to a project. Existing records are not rewritten.
- Added project task list/create/status APIs. All SQL predicates require the verified owner and project; task fields and status transitions are bounded.
- Added a small sidebar task list for the selected project with create and status controls. This is manually managed task tracking; it does not imply automatic planning or agent execution.
- The chat context now includes the selected project's identity and a compact list of task titles/statuses/priorities from owner-scoped database reads. If task context cannot load, ordinary chat continues without it; the model is told not to claim task completion without evidence.
- Extended the read-only schema audit and browser/store/migration tests.

### Files changed

- `server/taskStore.js`, `server/index.js`, `server/databaseSchemaAudit.js`, `server/package.json`
- `server/test/taskStore.test.js`, `server/test/clientScript.test.js`, `server/test/databaseSchemaAudit.test.js`
- `services/database/migrations/20261007_002_project_tasks.sql`, `client/index.html`
- `ZEARN_SYSTEM_AUDIT.md`, `ZEARN_ROADMAP.md`, `ZEARN_PHASE_REPORT.md`

### Verification and security

- Focused client-script test and continuity syntax check passed.
- The first full-suite attempt exposed one overly specific client-source assertion; it was corrected. Final checks passed: `npm test` (**68 passed, 0 failed**), `npm run check`, and `npm run check:continuity`.
- Owner scoping is asserted in task-store SQL tests. No live PostgreSQL migration, two-account HTTP integration, Render deploy or Pages verification was performed.
- No production database changes were made.

### Remaining work / next phase

- Run the full test suite and general syntax checks; then push the verified source changes.
- In Render, confirm the deployment and run the read-only `npm run db:check`; apply the additive project/task migrations to the verified ZEARN Supabase database only if the audit reports them missing.
- Add HTTP-level cross-owner tests, task dependencies/assignments and structured project decisions before describing this as an orchestrated task graph.
- Continue with persistent agent runs and safe sandboxed coding only after those foundations are verified.

## Phase 4 follow-up — Durable project ZIP artifacts

**Date:** 2026-10-07
**Status:** Implemented locally; unit/client/migration tests pass. Live PostgreSQL, storage capacity, and deployment are not verified.

### What changed

- Added an additive `zearn_artifacts` migration and startup DDL. Project build ZIPs up to 6 MiB are stored in PostgreSQL as `BYTEA`, with owner, optional project, filename, format, size and creation time.
- Added owner-scoped list, download and delete operations. A foreign project ID is rejected during save; an artifact from another owner is not returned.
- Project builds now attach to the selected project, receive its name/description/task summary as untrusted context, and are saved in the artifact table. The sidebar can retrieve, download and explicitly delete saved packages after navigating away or reloading.
- Every packaged project receives a generated `ZEARN_PROJECT.json` manifest with detected stack/dependencies/commands and explicit `tests.status: not_run`; a temporary server-side ZIP copy is removed after database storage succeeds.
- The database stores generated ZIP bytes, so this path no longer depends on Render's ephemeral local disk. Other document formats still use the existing temporary-file path.

### Files changed

- `server/artifactStore.js`, `server/index.js`, `server/databaseSchemaAudit.js`, `server/package.json`
- `server/test/artifactStore.test.js`, `server/test/clientScript.test.js`, `server/test/databaseSchemaAudit.test.js`
- `services/database/migrations/20261007_003_project_artifacts.sql`, `client/index.html`
- `ZEARN_SYSTEM_AUDIT.md`, `ZEARN_ROADMAP.md`, `ZEARN_PHASE_REPORT.md`

### Security, capacity and remaining work

- Artifact bytes and metadata are served only after matching the verified owner key; downloads use authenticated fetch. Artifact deletion requires an explicit user confirmation in the UI.
- Each ZIP is capped at 6 MiB. No aggregate per-user quota, retention policy, object-storage adapter, or general document artifact catalog exists yet; PostgreSQL capacity should be monitored before broad use.
- No production database mutation or live deployment verification was performed. Startup DDL is additive, and the matching SQL migration is checked in.
- Verification: `npm test` **72 passed, 0 failed**; `npm run check`, `npm run check:continuity`, focused client/migration tests, and `git diff --check` passed.
- Next: push this slice, then verify Render deploy + `npm run db:check`; after live verification, move artifact bytes to a private object-storage bucket if growth warrants it and build the durable agent-run/sandbox layer.

## Transformation Charter refresh — audit and broad-learning response

**Date:** 2026-10-12
**Status:** Phase 0 deliverables refreshed; first Phase 1 prompt-contract slice implemented and locally verified. Provider output and production behavior remain unverified.

### Findings and changes

- Read the active Transformation Charter and compared its required deliverables with the checked-out `main` source, current tests, and supplied Render/Supabase evidence. Existing system audit, roadmap, and phase reports predated the two latest commits and had stale gesture/test claims; the current-checkout delta now supersedes those historical snapshots.
- Added `ZEARN_PROGRESS.md` as a dated progress ledger and `ZEARN_ACCEPTANCE_TESTS.md` as a PASS/PARTIAL/FAIL/NOT TESTED matrix. Production state is explicitly separated from source/unit-test evidence.
- Fixed the specific Phase 1 prompt gap: `analyzeIntent` now recognizes broad learning requests such as “I want to learn everything about finance” and instructs the model to begin with a subject map, sequenced curriculum, and first lesson before any optional question.
- Added a regression test for that intent and assembled-prompt contract. This does not prove that every configured provider generates a sufficiently helpful lesson; that needs provider-level evaluation.

### Verification

- `cd server; npm run check` — passed.
- `cd server; npm test` — **88 passed, 0 failed**.
- `git diff --check` — passed after removing Markdown trailing whitespace.
- No live provider request, Render/Pages deployment, or Supabase query/migration was made in this stage.

### Files changed

- `server/contextEngine.js`, `server/test/taskRouter.test.js`
- `ZEARN_SYSTEM_AUDIT.md`, `ZEARN_ROADMAP.md`, `ZEARN_PROGRESS.md`, `ZEARN_ACCEPTANCE_TESTS.md`, `ZEARN_PHASE_REPORT.md`

### Next gate

Evaluate this learning response with a configured model and record a reproducible acceptance case. Then implement controlled vision-provider contract tests and proceed to authenticated live verification only when the correct deployment/database targets are confirmed.
