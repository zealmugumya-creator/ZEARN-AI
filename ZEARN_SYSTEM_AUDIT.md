# ZEARN System Audit

## Audit refresh (2026-10-13)

- Current source baseline before this repair was clean `main` at `62fef9b`, matching `origin/main`. No hosted credentials or Supabase data were accessed. The repair was pushed as `6326f64`; afterward, the live Pages admin HTML showed the new security-metric labels and Render `/health` returned 200 with `db: ok`. GitHub Actions metadata was not publicly readable, and the exact Render deployed SHA was not confirmed.
- The admin screenshot showed 39 `SESSION_FINGERPRINT_MISMATCH` events. Source inspection confirmed that validation compared a fingerprint containing IP address and `Accept-Encoding` on every authenticated request, logged each mismatch as `high`, and counted every high/critical row as a threat. Those values can change during normal use; this was not reliable evidence of 39 compromises.
- A local repair now checks stored/current User-Agent only for the session anomaly, rate-limits that heuristic to one event per session per 15 minutes, classifies new anomalies as medium, normalizes historical fingerprint events to medium in the summary, and excludes these heuristic events from the high/critical KPI. It does not rewrite or delete historical rows.
- Verification on this checkout: `npm run check` passed; client production build and static verification passed (14 HTML pages and 10 PWA/static files). The configured server suite passed 131/131 with loopback access enabled; security-signal tests passed separately 3/3; Vision conversation ownership/persistence tests (5) are included in the 131.
- User screenshot is evidence that an admin token was entered and the page rendered backend counts; the token itself was masked. No credential was read or transmitted in this audit. The screenshot alone does not verify which deployment SHA served the page or whether displayed counts are current after this local repair.
- The code changes are committed and pushed in `6326f64`. Pages content is verified; backend health is verified, but deployment SHA and authenticated Vision persistence are not.
- Vision Q&A previously kept its conversation only in the client page array and did not persist the question/answer text. It now uses the existing owner-scoped conversation tables, reloads server-owned history, and omits image bytes from persistence. Five helper tests cover ownership and transcript behavior. A deployed authenticated browser/database round trip remains unverified; text from pre-fix Vision sessions was not stored and cannot be reconstructed.

**Audit date:** 2026-10-13 (refresh; original source map below was completed 2026-10-06)
**Scope:** Checked-out `main` source in `ZEARN-AI`, plus official God’s Eye View and selected upstream documentation. This is a source-and-test audit, not a live production penetration test. Render dashboard settings/secrets and the live Pages deployment were not inspected.

## Audit refresh (2026-10-12)

The sections below include an older source snapshot. This current-checkout delta supersedes any conflicting commit/test/gesture status below; the user's screenshots/logs remain user-provided evidence rather than direct production access.

### Current-checkout delta (2026-10-12, after `ee24d81`)

- `main` includes pushed commits `9354acb` (uploads/memory/operational persistence) and `ee24d81` (local MediaPipe gesture control). At this refresh, the working tree starts clean and matches `origin/main`; no Render, Pages, or Supabase production settings were inspected or changed.
- `server/npm run check` passes. The full configured `server/npm test` suite passes **88/88** after a Phase 1 broad-learning fix. The newest test verifies intent detection and prompt assembly only; no real model answer was generated in this test.
- Broad-learning prompt behavior now recognizes requests such as “I want to learn everything about finance” and instructs the model to give a subject map, sequenced curriculum, and first lesson before an optional question. Actual answer quality remains unverified.
- Vision gesture source now pins `@mediapipe/tasks-vision` 1.1.0, runs recognizer plus hand-landmarker inference on live frames in the browser, requires an explicit metrics/privacy acknowledgement, shows tracking diagnostics, and opt-ins any in-app snapshot action. Mock runtime/lifecycle/stability tests pass. Webcam access, CDN/model download, browser performance, actual gesture accuracy, and deployment remain NOT TESTED.
- The [MediaPipe Tasks Vision package](https://www.npmjs.com/package/@mediapipe/tasks-vision) is Apache-2.0 per its package metadata; this does not automatically settle the separate model asset, data, or distribution terms. Review those before commercial redistribution.
- Supplied database screenshots/logs remain the latest direct evidence in this task: conversation messages/crawl cache/analytics have rows while several workflow-triggered tables are empty. No rows were fabricated and no migration or query was run against production during this refresh.
- New tracking deliverables are `ZEARN_PROGRESS.md` and `ZEARN_ACCEPTANCE_TESTS.md`; both deliberately mark production/device/provider workflows partial or untested.

- Local `main` was at `843a207` and one commit behind `origin/main` (`17f385f`). The remote commit adds a terminal `/api/vision/ask` handler, but also raises public auth limits from 8 to 30 attempts per 10 minutes and registration checks from 3 to 20 per hour. Do not merge that commit blindly. The local route chain already has a terminal handler in `serverPatch.js`, behind `requireVisionSession` and `validateVisionPayload`; client and route response contracts still need an HTTP-level test. Verify the deployed SHA before concluding that the remote handler caused or fixed the screenshot's text-only response.
- `aiProviders.js` has an image-specific provider path that only calls configured multimodal providers; it does not intentionally fall through to the ordinary text-only provider chain. If no compatible vision provider is configured or all fail, it returns an explicit warning. This is source evidence, not proof that Render has a valid vision model/key or that captured image bytes arrived.
- User-provided Supabase screenshots show `conversation_messages` populated (152 rows) and `chat_turns` (7), while `curiosity_log`, `conversation_summaries`, `episodic_memory`, `evidence_chain`, `goods_ledger`, and `analytics_alerts` are empty. `analytics_daily` (28), `analytics_events` (157), and `crawl_cache` (285) are populated. These tables have different write triggers; an empty table is not by itself evidence that its feature should have generated rows. In particular, crawl cache records fetched URLs, artifacts are ZIPs created through the build flow, and goods/evidence rows require their respective inventory/security workflows.
- Render logs supplied by the user show one curiosity cycle saving 2 facts, and a later cycle ending with “No usable HTTPS sources”; this supports an intermittent source/search failure, not a continuously successful crawler. The current local change records no-source/model/error outcomes, but it has not been deployed or checked against the live database.
- Local edits include additive curiosity/crawl/artifact and memory migrations, startup diagnostics, file text extraction using declared `mammoth`/`pdf-parse` dependencies, and chat continuity changes. None of these SQL migrations has been applied to production by this audit.
- Added a shared consent gate for both episodic memory and long-term profile/fact extraction: ordinary conversation, even if long or code-heavy, is no longer persisted as user memory unless the user explicitly asks ZEARN to remember/save it. The exact “for this test, remember …” request remains supported. Curiosity persistence and multipart parsing were split into dependency-free helpers. The complete configured server suite now passes **82/82**; `npm run check` passes. The server's `node_modules` is still absent, so this does not verify starting Express or running live DB/provider integration tests. Online npm install remained silent/hung and offline install failed because `docx` is not in the local npm cache.
- Found and fixed a concrete upload defect: the shared browser header helper set `Content-Type: application/json` on a `FormData` upload, preventing the browser from adding the multipart boundary. The upload now removes that header, and the extractor rejects missing/invalid multipart boundaries instead of treating raw multipart bytes as readable text. Multipart parsing is isolated and has tests for browser boundaries, short code files, path stripping and empty uploads; the form-to-live-backend extraction path still needs end-to-end verification.
- The previous Vision screenshot's assistant statement (“text-based AI … cannot visually observe”) is inconsistent with current source's multimodal-only routing. Likely causes to distinguish with production evidence are a stale deployed SHA, missing/invalid model configuration, a failed capture/empty frame, or a non-vision response contract. No live endpoint or Render environment was inspected here.

### Updated capability status

| Capability | Current source evidence | User-facing evidence | Verified status |
| --- | --- | --- | --- |
| Chat transcript persistence | Owner-scoped message persistence and server-loaded history; local continuity edits exist | 152 message rows and recent `What is Node.js` conversation | Partially verified; older rows and 4 rows in that specific conversation are visible, but user reports recent displayed history is missing; live endpoint/UI test open |
| Turn/idempotency ledger | Separate `chat_turns` table | 7 completed rows | Exists, but it is not a mirror of every message; reconcile semantics and stuck-turn behavior |
| Vision image Q&A | Authenticated `/api/vision/ask` middleware + terminal patch route; multimodal-only provider router | Screenshot showed text-only claim | Not accepted as working until an authenticated valid image reaches a vision provider and grounded output is shown |
| Curiosity | Scheduled loop and fact writes; local patch adds attempt outcomes | Logs show one successful 2-fact cycle then a no-source cycle; Supabase table screenshot shows 0 rows | Deployment/schema mismatch or runtime write failure remains possible; test after migration/deploy |
| Web crawl/cache | HTTPS fetch/cache code; rows written on actual URL fetches | 285 cached rows, last crawl timestamp shown in screenshot | Cache has data; this does not prove each search call or freshness/expiry handling works |
| Upload/document reading | Browser/backend paths; DOCX/PDF extraction dependencies declared | User reports uploads/read-code failing | Not verified; full deps/tests unavailable, file type and image OCR paths need separate end-to-end tests |
| ZIP artifacts | Owner-scoped ZIP catalog and build flow | No artifact rows shown | Expected empty until a ZIP build succeeds; generic uploads are not artifacts |
| Gesture recognition | Current source has local MediaPipe recognizer + hand-landmarker loop, consent and diagnostics | No user-provided evidence of an actual successful webcam run | Unit-tested mock runtime; actual browser, camera, models and deployed build remain NOT TESTED |

## Executive finding

ZEARN is a working Node/Express + PostgreSQL product with a static browser client, account/chat persistence, multiple model-provider adapters, retrieval, browser image capture, document generation, and a project ZIP generator. It is not yet the persistent, project-centered agentic workspace described in ZEARN 2.0. Several agent and frontend implementations coexist; canonical server-loaded chat history and thread summaries are implemented, and owner-scoped project/task records and database-backed project ZIP artifacts now have additive schema migrations and basic APIs. These latest project/task/artifact slices still need live database/deployment verification. Durable agent runs, isolated code execution, a real Git workspace, and a production-ready MCP client remain absent.

At the Phase 1 baseline, the highest-priority issue was production authentication and API tenant ownership. Phase 2 has since enabled production login by default and explicitly in the Render blueprint, then hardened selected routes. This does not yet constitute a full API authorization review: all-route owner checks, HTTP-level cross-account tests, live Render/Pages behavior and device credentials remain open. See the dated Phase 2 delta below.

## 1. Current architecture

```text
Browser → Cloudflare Pages static client (`client/`)
        → HTTPS API/SSE → Render Node 20 service (`server/index.js`, Express)
                           ├─ chat/context/web search/office generation
                           ├─ AI provider adapters + task/model routing
                           ├─ memory, knowledge/RAG, learning and background jobs
                           ├─ vision and security validation
                           ├─ document/project ZIP generation
                           ├─ custom in-process MCP-like gateway
                           └─ business/security/analytics/network routes
                                ├─ PostgreSQL (`DATABASE_URL`, shared pool)
                                ├─ configured model providers
                                └─ local/compatible inference if reachable
```

### 2. Frontend

- The primary Render-served client is the static vanilla-JS app under `client/`, with separately served HTML panels. Express serves `CLIENT_DIR` as static content.
- `client/src/` contains a React/Vite app and API service, but `client/index.html` is a separate hand-authored page and does not mount `src/main.tsx`. This is a dual-frontend maintenance risk: fixes to one implementation may not reach the served app.
- Visible modes and buttons do not establish that a durable workspace, execution engine or fully implemented agent exists.

### 3. Backend, database and persistence

- `render.yaml` configures the Render service: Node, `server/` root, `npm install`, `node index.js`, `/health`, auto-deploy. `server/db.js` creates one shared PostgreSQL pool from `DATABASE_URL` (max 8); without it, only limited local/in-memory operation is possible.
- The account screenshot shows a separate Supabase project named `zearn` in `eu-west-1`, distinct from `agribridge`. The screenshot does not reveal its schema or prove that Render's `DATABASE_URL` targets it. `cd server && npm run db:check` now provides a read-only check of the chat tables/indexes against the configured database; it does not reveal the URL or modify schema/data.
- Newer Supabase screenshots show `knowledge`, `conversations` and `conversation_messages`, but no `chat_turns` in the visible alphabetical list. Render Shell is unavailable on the shown free compute plan. Both base schema files now declare `knowledge_fact_unique UNIQUE (fact)`, matching `knowledgeLoader.js`; prefix-based dedupe/index SQL from the pasted material does not match runtime behavior. A safe additive chat-ledger migration exists locally but requires checking the existing column types and has not been applied.
- Startup creates tables with `CREATE TABLE IF NOT EXISTS`; SQL schema files also exist in `services/database/`. No single enforced migration runner/version ledger was found in the inspected startup path.
- `conversations` and `conversation_messages` persist per owner key. List/read/delete check ownership. In the local Phase 3 change set, chat loads recent owner-scoped rows from PostgreSQL, ignores browser history, saves each turn before inference/completion, and uses UUID request IDs with transactional de-duplication, exact-payload checks, replay for completed requests, and a per-conversation active-turn guard. A same-page manual retry reuses the original request ID. The unit/fake-store tests still need database-backed migration, two-account and concurrent-turn integration tests; retry recovery after reload is also missing.
- An initial owner-scoped project/task/artifact domain exists: `zearn_projects`, nullable `conversations.project_id`, `zearn_tasks`, and `zearn_artifacts`. Generated project ZIPs can be stored as bounded `BYTEA` data, listed, downloaded and deleted through owner-scoped APIs; the sidebar displays the current owner's saved packages. Tasks currently have title, description, priority and status only; dependencies, assignments, runs, checkpoints and general document artifact indexing are not implemented. The schema and endpoints are source/unit-test verified but have not been verified against the live configured PostgreSQL database.

### 4. Authentication and tenancy

- Two auth implementations exist: `securitySystem.js` (used by main account routes) and a separate `auth.js` JWT/table implementation. Keep one canonical account/session contract to avoid divergent semantics.
- Chat/conversation routes use `resolveConversationIdentity` and `getConversationOwnerKey`, supporting a verified account or high-entropy guest session. Conversation ownership is checked in SQL.
- Production `REQUIRE_LOGIN` now defaults to true and `render.yaml` explicitly enables it. Signup, login and OAuth callbacks are the only public API auth paths. The live Render environment and account flow were not inspected.
- Several routes visibly use `x-session-id` directly (including memory and MCP APIs); their safety depends on the global gate and unforgeable session IDs. Establish a verified principal on every protected route and scope all database operations to it. Guest routes need an explicit, bounded allowlist.
- Evidence for organization/workspace RBAC, universal MFA enforcement or tenant isolation across every feature was not found. Treat these as missing until route-by-route tests prove otherwise.

### 5. AI providers and models

- `aiProviders.js` has a replaceable provider cascade: compatible/local inference, Together, Mistral, Cohere, OpenRouter, OpenAI, Grok, Anthropic and Gemini. Multiple key slots/cooldowns exist for selected providers. Availability depends on server configuration and provider health.
- `taskRouter.js` classifies work and selects environment-driven provider ordering/task-specific model names. Render blueprint defaults selected coding/planning/review/document tasks to OpenRouter Auto; other providers are fallbacks only when configured.
- Vision uses a separate provider path (configured compatible/local vision, Gemini, Grok, Anthropic, OpenRouter, Together). The selected model must accept image content. No live credentials or end-to-end provider call were tested.
- `modelRouter.js` has a registry and in-memory success/latency tracking. Capability scores are source-defined, not Zearn benchmark results; telemetry is not a durable evaluation system. Hardware-aware local selection, persisted evaluations, explicit cost/privacy policy and capability discovery remain unbuilt.
- Do not copy model weights or third-party source code into the app as a shortcut. Integrate serving APIs/runtimes and review code license, weight license, hardware, model terms and provider policy separately.

### 6. Conversation memory and knowledge

- `memorySystem.js` stores profiles, user memories and summaries in PostgreSQL. The chat path calls `buildMemoryContext()` and injects profile, selected saved memories and recent summaries into its system prompt. Memory therefore reaches inference; it is not just a panel.
- Current-thread messages are now used as canonical model history in the local Phase 3 change set. Active-thread rolling summaries are loaded only for the matching owner and conversation, are carried forward when updated, and use saved database rows. Topic, unresolved-question and decision records are not yet maintained as structured fields; the update is not deployed.
- Knowledge/RAG is separate from conversation memory: a loader, retrieval/search and source-aware web learning exist. Prior Render logs in the conversation reported a file-count warning followed by only 30 knowledge files selected; recheck the deployed loader against those logs before claiming the whole corpus was ingested.
- Automatic memory extraction and web learning should be data-minimized and user-controllable; retrieved text is untrusted and must never authorize tools.

### 7. Agents and orchestration

- `agentRouter.js` has task/agent classification and specialized prompt paths. A separate `server/Agents/` tree contains another agent implementation; `server/orchestrator.js` is a third path. `index_integration.js` contains integration instructions/examples; that alone does not prove it is the production chat path.
- Main `/api/chat/:conversationId` makes a routed model call, injects context and may parse MCP-like calls from the completed model response. It does not create a durable task graph, agent-run records, checkpoints, pause/resume state or isolated workspaces.
- `/api/agent/build` does plan → generate files → model review → static validation → ZIP. This is a bounded project generator, not a filesystem/terminal coding agent: it does not install dependencies, execute generated code, run the test suite, preview an app or repair based on observed build/test results.

### 8. Tools and MCP

- `mcpGateway.js` supports configured PostgreSQL, filesystem, calendar, cloud-storage and HTTP adapters, audit rows, risk levels and approval records.
- This is a custom in-process adapter, not a complete MCP client connecting to external stdio/HTTP MCP servers. Tool calls are represented as textual `mcp_tool_call` blocks and parsed from model output. Processing occurs after the response; low-risk tools may run automatically, higher-risk calls can await approval.
- MCP server configurations are stored in JSONB. Listing masks several credential fields, but the source calls config “encrypted-ready”; application-level encryption/secret vaulting is not evident here. Review auth, URL/SSRF policy, secret storage, schemas, owner scoping and approvals before expanding access.

### 9. Files, coding, artifacts and Git

- `docAgent.js` creates documents/spreadsheets/presentations and project ZIPs. The project builder rejects unsafe paths/secrets and checks JSON plus JavaScript syntax with `node --check`, without executing generated code. Project ZIPs can now be copied to an owner-scoped PostgreSQL artifact catalog (6 MiB per file) and revisited from the sidebar; ordinary generated documents still use temporary local files.
- A project-archive artifact lifecycle exists, but there is no persistent project file workspace, diff/version history, source restore workflow, object-storage adapter, aggregate storage quota, or durable catalog for all document formats.
- The React API client explicitly says code execution is disabled. No sandboxed generated-code runner, terminal, package manager workflow, Git branch/worktree/checkpoint or repository-aware edit loop was found in the active backend.

### 10. Vision and God’s Eye View

- `client/vision-panel.html` captures a browser camera frame with permission, downsizes it and sends it on demand; it does not continuously stream video to an AI. Backend checks include account session, MIME/signature, payload size and rate limit, followed by a multimodal provider route. This is snapshot analysis, not continuous surveillance or movement tracking.
- Existing vision restrictions exclude face identity/biometric identification and inference of intent/authorization. Preserve those boundaries. Any camera capability should be explicit, consent-based, visible and locally controlled, with a narrow retention/deletion policy.
- God’s Eye View is a separate local-first geospatial visualization/public-data MCP tool, not an image model, CCTV connector or replacement for ZEARN’s vision path. Its policy describes it as an exploration/demo/learning client, not a hardened production service. Do not expose its local MCP endpoint publicly or proxy arbitrary GEV tools from Render.
- GEV’s software license does not cover every bundled/runtime dataset; its license calls out third-party data restrictions, including non-commercial terms for some bundled material. Review each dataset/feed before shipping or commercial use.

### 11. Deployment and duplication

- Render is configured for the Express backend; Cloudflare Pages publishes the `client/` assets. Root Vercel/Railway configuration and old copies of client HTML under `server/` add deployment ambiguity. Verify both deployed commits when changing code.
- Consolidation targets: (1) vanilla client vs React client, (2) auth/session systems, (3) `agentRouter`, `server/Agents` and `orchestrator`, (4) duplicate static HTML, and (5) in-code DDL vs SQL schema files.

## 12. Capability matrix

Legend: **✓** source/test verified; **◐** partial, conditional or not end-to-end verified; **—** absent/not found. “Working” is stricter than “UI exists.”

| Capability | UI | Backend | Correct model/data path | Tool/runtime | Working status |
|---|---:|---:|---:|---:|---|
| Chat | ✓ | ✓ | ◐ configured provider; local change uses owner-scoped DB history | SSE + retrieval/web | ◐ server-authoritative history implemented locally; deployment and DB integration unverified |
| Private chats | ✓ | ✓ | ✓ | owner-scoped conversation SQL | ◐ strong chat-route checks; whole-API tenant audit remains |
| Memory | ✓ | ✓ | ◐ user profile plus local active-thread rolling summary | PostgreSQL memory functions | ◐ local thread summary wired; decisions/tasks and integration tests remain |
| Knowledge/RAG | ◐ | ✓ | ✓ evidence injected | PostgreSQL/local retrieval | ◐ old Render logs show corpus-count discrepancy |
| Web research | ✓ | ✓ | ✓ search evidence injected when triggered | DuckDuckGo/Wikipedia/platform lookup | ◐ source-aware; external availability/coverage varies |
| Coding answer | ✓ | ✓ | ✓ text model | prompt-based response | ◐ code help exists; no repository editing |
| Build project/ZIP | ✓ | ✓ | ✓ planning/code/review calls | path/secret checks, syntax/JSON checks, ZIP | ◐ real generator; app not executed or tested |
| Terminal/sandbox | ◐ scaffold | — | — | execution explicitly disabled in client API | — |
| Git/worktrees | — | — | — | none found in deployed path | — |
| Vision/image Q&A | ✓ | ✓ | ✓ routed only to configured multimodal provider | browser capture, MIME/size/rate/session guards | ◐ snapshot path exists; provider config/E2E unverified |
| Continuous camera tracking | ◐ camera UI | — | — | no continuous stream/tracking engine | — |
| Document generation | ✓ | ✓ | ✓ text model output | DocAgent + temporary download | ◐ generated files work; most formats remain temporary |
| Project ZIP artifacts | ✓ | ✓ | model-produced source | PostgreSQL `BYTEA`, owner-scoped list/download/delete | ◐ implemented in source; DB/deployment not live-verified |
| Agents/orchestration | ✓ mode UI | ◐ multiple implementations | ✓ routed calls | no durable task/run scheduler | ◐ prompt routing, not full observable runtime |
| MCP integrations | ✓ panel | ◐ custom adapters | ◐ textual model tool marker | DB/filesystem/calendar/cloud/HTTP | ◐ not protocol-complete MCP; auth/secrets need hardening |
| Coworking/RBAC | ◐ sharing-like UI | — | — | no project role/ACL workflow found | — |
| God’s Eye View | separate project | — in ZEARN | — | separate local MCP/globe | — not integrated; keep optional/local until secured |

## 13. Key gaps and risks

1. **P0 — Production API identity is not declared in Render blueprint.** Code defaults to guest-friendly mode. Confirm the live setting and test unauthenticated/cross-account requests.
2. **P0 — Session-header tenancy is broader than conversation tenancy.** Make principal verification and owner scoping uniform before adding tools.
3. **P1 — Conversation continuity has partial local fixes but lacks deployment-grade verification.** Server history, active-thread summaries, request de-duplication and turn ordering are wired locally; DB integration tests, recovery UX and durable decision/task state remain.
4. **P1 — Frontend and agent duplicates create drift.** The React scaffold and vanilla served page, plus multiple orchestrators, make feature ownership unclear.
5. **P1 — Project generation is not agentic execution.** It packages source after static checks; no sandboxed build/tests/preview.
6. **P1 — MCP needs a security review.** JSON configs, session identity, URL/file/database reach and model-text parsing require strict schemas, secret protection, ownership checks and approval tests.
7. **P2 — Durable project ZIPs are an initial slice only; no source workspace, aggregate storage quota, artifact retention controls or Git checkpoints.**
8. **P2 — Model scores are not evidence-based benchmarks.**
9. **P2 — Vision is on-demand capture, not live tracking.**
10. **P2 — Historical learning-loader logs need reconciliation.** Previous Render logs said 572 files were found then only 30 selected.

## 14. Recommended target architecture

```text
One UI → authenticated Workspace API → project/thread/task/run/artifact services
                                      → orchestrator with persisted state/approvals
                                      → capability-aware model gateway
                                      → permissioned tools (sandbox, Git, web, vision, MCP)
                                      → memory/context (canonical messages + thread/project state)
                                      → PostgreSQL migrations + tenant ownership
                                      → durable artifact storage and authorized downloads
```

Foundational constraints: backend-derived identity; server-canonical messages; structured and separately authorized tool calls; isolated/resource-limited code execution; provider secrets server-side; explicit approval for production/destructive actions; and execution claims backed by recorded evidence.

## 15. Upstream research notes

- [Qwen3-VL](https://github.com/QwenLM/Qwen3-VL) is a candidate image/video/spatial vision-language backend. Integrate via a serving endpoint/runtime and validate model size, license and hardware; do not copy its weights into the web service.
- [God’s Eye View security policy](https://github.com/bilawalsidhu/gods-eye-view/blob/main/SECURITY.md) describes a local-first, non-hardened service and loopback-limited HTTP MCP. Its [changelog](https://github.com/bilawalsidhu/gods-eye-view/blob/main/CHANGELOG.md) documents local stdio MCP; use as a future local integration, not public exposure.
- [God’s Eye View license](https://github.com/bilawalsidhu/gods-eye-view/blob/main/LICENSE) distinguishes source licensing from third-party datasets.
- [OpenHands releases](https://github.com/OpenHands/OpenHands/releases) show active upstream development as of this audit; study its isolated development workflow rather than duplicate its entire product.
- [LangChain Deep Agents documentation](https://docs.langchain.com/oss/javascript/deepagents/overview) describes planning, filesystem-backed context, subagents, memory, permissions and human approval as patterns to evaluate. It does not solve ZEARN tenancy by itself.
- Qwen3-Coder, Kimi open models, Aider, Mistral Vibe, SWE-agent, llama.cpp, Ollama, vLLM, SGLang, LiteLLM and Open WebUI remain candidates for comparative evaluation in later phases. Recheck official repositories, model/weight licenses, runtime compatibility, hardware and cost at implementation time.

## Audit boundary

Phase 1 source mapping and local regression checks are complete. This does **not** certify Render/Pages settings, provider credentials, production database contents, all-route tenant security, camera-device access or generated projects as runnable.

## Phase 2 implementation delta (2026-10-06)

- Production `REQUIRE_LOGIN` now defaults to true and `render.yaml` sets it explicitly; local non-production remains guest-friendly unless overridden. Only register/login and OAuth callback routes bypass the gate.
- Memory, MCP, analytics, project-build and generated-file routes use resolved owner identity; generated artifacts carry owner sidecars and foreign-owner file reads fail closed.
- System metrics, incident records/actions, alert dispatch/stream and RootNet routes now require the administrator guard until device/service identities are implemented.
- Notebook URL fetching now requires HTTPS, rejects private/reserved DNS results and redirects, pins the validated IP, and applies time/response-size limits.
- A hardcoded monitor-page password was removed from both the active served page and duplicate source. Preview URLs remain expiring high-entropy bearer links and are served with a restrictive CSP sandbox.
- Seven authorization tests, two URL-safety tests, three upload-safety tests and 31 regression tests passed locally (43 total). These exercise helper policies and file ownership logic, not a live HTTP cross-account attack matrix.
- Query-string credentials are no longer accepted by the API login gate. The legacy MFA send/verify endpoints now fail closed with `501` until a secure delivery/challenge flow is implemented; the current login UI already reports MFA as unsupported. Admin page shells are not treated as a data boundary; protected API routes remain admin-gated. The alerts SSE route still needs a safe short-lived-ticket design because `EventSource` cannot attach an admin header.
- Admin learning/knowledge-write and user-list routes now use the shared admin middleware. Credentials are header-only (including the existing GitHub workflow's `x-admin-key` header); JSON-body and URL credentials are not accepted.
- CORS now uses exact origin allowlist matching; chat/notebook streams and file downloads no longer override the shared middleware with reflected or wildcard `Access-Control-Allow-Origin` headers.
- Multipart notebook extraction is capped at 12 MB, in-memory HTML previews at 1 MB and generated temporary text files at 2 MB; oversized requests are rejected with HTTP 413.
- The active `server/index.js` and `server/serverPatch.js` route families have now been inventoried. This is a source review; dynamic/plugin routes and deployed configuration still need live verification.

### Active HTTP route access inventory

| Route family | Access control in source | Data scope / remaining note |
| --- | --- | --- |
| `/health`, `/genesis/status` | Public | Health and aggregate knowledge/capability metadata only; keep responses free of secrets and user data. |
| `/api/auth/register`, `/api/auth/login`, `/api/auth/oauth/:provider` | Public + rate limits | Account entry points; registration assigns ordinary `user` role server-side. |
| `/api/auth/mfa/*` | Login gate; endpoints return `501` | No configured secure delivery/challenge flow; users with MFA enabled cannot currently finish login. |
| `/api/projects/*`, `/api/conversations/*`, `/api/memory/*`, `/api/analytics/track`, `/api/analytics/user`, `/api/agent/build` | Account/validated guest identity; owner-scoped where persistent | Projects and conversations use the same verified owner key; attaching a conversation verifies project ownership in SQL. Continue with cross-account HTTP tests. |
| `/api/files/*`, notebook extract/fetch, preview creation | Account/validated guest identity | Files are owner-checked; preview retrieval is an expiring 192-bit bearer URL and remains intentionally viewable by anyone holding that URL. |
| `/api/vision/*` | Verified vision session and payload validation | Account-required; live provider behavior and retention still need deployment testing. |
| `/api/mcp/*` | Resolved conversation identity; audit is additionally admin-only | MCP records are keyed to the resolved owner; the feature remains an in-process gateway, not a production sandbox. |
| `/api/search/*`, `/api/notebook/ask`, `/api/notebook/studio`, `/api/template/*` | Global account login gate | Request-scoped, non-persistent operations; provider/API cost and request-size limits need separate review. |
| `/api/admin/*`, knowledge writes, system metrics, network, RootNet, incidents, alerts, business/staff reports | Shared admin middleware | Header credential only; supported headers are `x-admin-token`, `x-zearn-token`, and `x-admin-key`. |
| `/api/providers`, `/api/knowledge/stats`, `/api/thoughts`, `/api/brain/state`, `/api/router/stats` | Global account login gate | Shared operational metadata, not per-user private data. Review individual response fields before exposing more telemetry. |

`server/Agents/index_integration.js` declares an additional set of routes but no active import/mount was found during this source scan. Treat those routes as inactive; if the module is mounted later, add authentication and ownership middleware before enabling it.
- Phase 2 remains **in progress**. The complete route inventory, two-account HTTP integration coverage, live account creation/login, migration/recovery behavior and deployed Pages/Render check still need to be completed before claiming tenant isolation.

## Phase 4 initial project-container delta (2026-10-07)

- Added an additive migration for `zearn_projects` and nullable `conversations.project_id`; existing chats remain intact and unassigned.
- Backend startup creates/ensures the same schema. Project create/list/detail APIs are scoped by the verified account/guest owner key, and conversation creation checks that a selected project belongs to that owner.
- Sidebar now supports project creation/selection, filters the conversation list to the selected project, and attaches new conversations to it. The selected project name and description are included in model context as user-provided data, explicitly not system instructions.
- Unit/browser-script tests pass locally. No production SQL migration, HTTP integration test, or live Render deployment has been performed for this delta. Task graphs, workspace membership, files, decisions, artifacts, and project restore remain unimplemented.

## Cognitive core v1 delta (2026-10-30)

This delta merges the cognitive-core work into the branch that had advanced 188
commits ahead. The earlier merge commit `aa3afa6` was pushed **with unresolved
conflict markers** in ten files; that commit is broken and must not be treated as
a release. It is repaired by the commit that adds this section — history is not
rewritten, so `aa3afa6` remains in the log as a known-bad intermediate.

**What is now in the tree**

| Concern | Module | State |
|---|---|---|
| Prompt size | `promptBudget.js`, `aiProviders.js` | provider cap raised from 3,200 chars (head+tail) to a 30,000-char middle-truncation safety net; history trimmed via `trimHistory` (10 turns / 4,000 chars per turn / 12,000 total) |
| Retrieval ranking | `retrieval.js`, `retrievalRank.js`, `index.js` | both candidate sources merged, deduplicated, then BM25-style reranked before `contextEngine` assembly; vector hits are preserved when the reranker finds no lexical evidence |
| Intent routing | `queryClassifier.js`, `agentRouter.js` | deterministic keyword + orchestrator signal layer added on top of the existing `AGENTS` registry; model classification only for unrecognised text |
| Failure fallback | `aiProviders.js#runProviderChain` | the single-key provider walk now runs through one tested pure function; vision, local-only and pinned-probe paths unchanged |
| Observability | `turnTrace.js`, chat SSE | each turn emits a `turn_trace` event with ids, stage timings, counts and truncated errors — no query text, response text or secrets |
| Self-model | `selfModel.js`, `GET /api/self` | capabilities and limitations derived from provider status, available model catalogue, knowledge provenance, a live benchmark run and uptime |
| Knowledge provenance | `knowledgeLoader.js` | `verified` / `evidence` columns added by the existing self-healing migration; retrieval excludes `verified = false`; `getKnowledgeStats` reports total/verified/quarantined |

The server's real provider status vocabulary (`configured`, `tested-ok`,
`test-failed`, `cooldown`) is what the self-model consumes; a provider is only
counted ready when it can serve a request now.

**Verification actually performed**

| Check | Result |
|---|---|
| `node --check` on `index.js`, `agentRouter.js`, `aiProviders.js`, `knowledgeLoader.js`, `selfModel.js` | pass |
| `npm run test:core` (`node --test tests/`) | **76/76 pass** |
| Project suite (`npm test`, 43 files) | **248 pass, 3 fail, 1 skipped** |
| Conflict markers remaining in tracked files | 0 |

The three project-suite failures are environmental, not merge regressions:

- `projectBrowserAcceptance.test.js` requires a browser that is not installed here.
- Two `taskRouter.test.js` cases fail with `Cannot find module 'pptxgenjs'` and
  `Cannot find module 'archiver'`. Both are declared in `package.json`; they are
  absent from the local `node_modules`, and `npm install` could not run because
  the registry request failed TLS verification (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`)
  in this environment.

**Not verified** — no live provider call, no database write, and no deployed
check of `/health` or `/api/self` was performed. The push that accompanies this
section may trigger a Render deploy; verification of that deploy is outstanding.

## Control-semantics layer (2026-10-30, second pass)

Built on top of the cognitive-core commit, following the ZCDA documents in
`F:\` (see `ZEARN_Cognitive_Development_Architecture.md` and the review memo).
The work targets control semantics — what enters the prompt, what is admitted
as evidence, and what may be promoted — rather than new components.

**What was added**

| Concern | Module | Behaviour |
|---|---|---|
| Deploy gate | `.github/workflows/deploy.yml` | `npm run test:core` now runs in the `test` job; `deploy` is `needs: test`, so a failing assertion blocks the release. Previously only a syntax pass and a `/health` probe gated a deploy. |
| Frozen holdout | `eval/holdout.js`, `tests/holdout.test.js`, `GET /api/self` | 24 labelled cases plus 4 no-evidence cases on topics disjoint from the development benchmark. A test asserts no query or fact is duplicated from it, so tuning cases cannot be copied in. Reported separately from the dev benchmark in the self-model. |
| Workspace and admission control | `workspace.js`, chat route | Retrieval candidates become claims with an explicit status (`verified`/`observed`/`inferred`/`hypothesis`/`disputed`/`superseded`), contradictions and supersession are recorded rather than overwritten, and a 4,000-char budgeted `admit()` decides what reaches the prompt. Every excluded claim carries a reason (`status:*`, `low-confidence`, `unsupported`, `budget`), summarised into the turn trace. |
| Grounding metric | `grounding.js`, chat route | Deterministic content-word overlap between the final answer and the admitted claims. Code fences and hedged refusals are excluded from the denominator. Recorded in the trace as a `grounding` step; it never blocks a reply. |
| Promotion gate | `promotionGate.js`, `auditLedger.js`, admin routes | `verified = false` facts are excluded from retrieval; promotion requires a reviewer, a reason of at least 8 characters and recorded evidence. Each decision appends a hash-chained row to `promotion_ledger`; `GET /api/admin/promotions` returns the chain and its verification result. |
| Quarantine source | `curiosityEngine.js` | Web-derived facts can be stored unverified with `QUARANTINE_AUTOLEARN=true`. **Default off**, so the change is inert until deliberately enabled — turning it on will remove auto-learned facts from retrieval until they are promoted. |

**Deliberate behaviour change:** when the reranker finds at least one lexical
match, candidates with no lexical support are no longer padded into the prompt.
Before this change, `rankKnowledge` returned up to ten rows including zero-score
fillers; now those are dropped with reason `unsupported`. When no lexical match
exists, the previous fallback (merged order) still admits them, so vector-only
retrieval behaves as before.

**Frozen holdout baseline** (measured 2026-10-30, holdout version `2026-10-30.1`,
`evaluateHoldout(rankKnowledge, { k: 6 })` on the checked-in corpus):

| Metric | Dev benchmark | Holdout |
|---|---|---|
| recall@6 | 1.00 | 0.96 |
| MRR | 0.97 | 0.94 |
| precision@6 | 0.17 | 0.16 |
| no-evidence false returns | 0.00 (4 cases) | 0.25 (4 cases) |

The one holdout false return is "How do I replace a bicycle chain?" matching a
fact containing "certificate chain". A lexical system cannot distinguish a
compound noun from a shared word; that is recorded as a known limitation for the
embedding/cross-encoder stage, not tuned away. `tests/holdout.test.js` gates on
recall ≥ 0.90 and false returns ≤ 0.25.

**Verification actually performed**

| Check | Result |
|---|---|
| `node --check` on `index.js`, `knowledgeLoader.js`, `workspace.js`, `grounding.js`, `auditLedger.js`, `promotionGate.js`, `curiosityEngine.js` | pass |
| `npm run test:core` | **111/111 pass** (was 76; +35 new) |
| Project suite (`npm test`) | **248 pass, 3 fail, 1 skipped** — the same three environment-only failures as before |
| Frozen holdout scored | yes, numbers above |
| Admin DB routes exercised | **no** — no database write was performed from tests or from this environment |

**Deployment state checked before this change:** `GET /health` returned HTTP 200
with `revision = 9eb5ce994e8adf57cf073cb7aeed789b935ba3e3` (Render's own
`RENDER_GIT_COMMIT`), `db = ok`, 14,752 facts, uptime 23,216 s. `GET /api/self`
returned 401 `Login required`, which is the login gate working, not a fault — its
body was therefore not verified live.

**Not verified:** the promotion routes against a live database, the effect of
`QUARANTINE_AUTOLEARN=true` on retrieval quality, any browser-side rendering of
the new trace steps, and the deploy of this commit. Pushing to `main` triggers a
Render deploy and must be authorised separately.

## Examination fixes (2026-10-30, third pass)

Scope: the eleven findings in `docs/audit/ZEARN_EXAMINATION_2026-10-29.md`.
Status labels here match that report: **Verified** means observed by a command
recorded below; **Unverified** means not measured in this environment.

| Finding | Status now | Basis |
|---|---|---|
| F-01 prompt truncated at 3,200 chars | **Fixed, verified by test** | `promptBudget.js`, `index.js`; worst-case turn test |
| F-02 full-text query always fails | **Fixed at query-shape level, not executed on PostgreSQL** | subquery rewrite; injected-pool test |
| F-03 retrieval quality / no evidence | **Open** | only the frozen holdout gate exists; no benchmark rerun |
| F-04 instruction text in the fact store | **Partly fixed** | filtered at load and at retrieval; no prompt store |
| F-05 build cannot learn from execution | **Open** | out of scope this pass |
| F-06 multi-agent layer disconnected | **Closed as a decision** | dead import removed; modules kept unwired, documented |
| F-07 MCP `http_api` path escape | **Fixed, verified by test** | path validator, origin check, risk raised |
| F-08 memory isolation unproven | **Open** | needs a two-account test |
| F-09 dependency vulnerabilities | **Unverified** | `npm audit` blocked by TLS interception here |
| F-10 CI does not test, deploys on push | **Fixed** | project suite + client build gate the deploy job |
| F-11 Windows-only browser test | **Fixed, verified** | the test now runs and passes on this machine |

### F-01 — one budget for the whole turn

The route used to build `systemPrompt` by string concatenation: the context
engine's output, then project, mode, earthquake, memory, MCP tools, web evidence
and a template. The provider then cut the finished string to 3,200 characters
from the start, so everything appended after assembly was at risk.

Now every append becomes a named block (`project`, `mode`, `knowledge`,
`evidence`, `memory`, `tools`, `style`) and the turn is fitted once by
`composeTurnPrompt()` against `CHAT_BUDGET` (24,000 characters). Blocks with the
same name are merged first, so one name maps to one allocation. Knowledge is no
longer buried inside the context engine's text: `contextEngine.formatKnowledgeBlock`
is used both inside `assembleContext` and by the route, so the retrieved facts
form their own budgeted section. The trace step `compose` records per-section
kept/original sizes and anything dropped.

Worst case measured by `tests/promptBudget.test.js` (agent 9,005, project 7,000,
mode 3,000, knowledge 4,936, evidence 12,000, memory 4,000, tools 5,000,
style 3,000 — 45,000 characters of input):

| Section | Input | Kept |
|---|---|---|
| agent | 9,005 | 9,005 |
| project | 7,000 | 1,573 |
| mode | 3,000 | 1,509 |
| knowledge | 4,936 | 4,936 |
| evidence | 12,000 | 3,855 |
| memory | 4,000 | 2,019 (tail preserved) |
| tools | 5,000 | 744 |
| style | 3,000 | 345 |
| **total** | **45,000** | **24,000** |

Tests: budget never exceeded, no section dropped, every section header present,
all six facts intact, memory tail intact, duplicate names merged.

### F-02 — the full-text query

`knowledgeLoader.js` now computes `ts_rank_cd` in a subquery and orders the outer
query by `rank * (0.5 + confidence)`, which PostgreSQL accepts. The retrieval
path is recorded (`getLastRetrievalPath()` → `vector`, `full-text` or
`keyword-fallback`) and the fallback logs a warning instead of failing silently.

Tests: `tests/retrievalPath.test.js` injects a fake pool and asserts the subquery
shape, the warning plus fallback on error, and instruction filtering. **Not
verified:** the query has not been executed against PostgreSQL in this
environment — there is no local server, and the production database is not
written to from tests. The failure mode being fixed was PostgreSQL-specific, so
this remains the one confidence gap in the fix.

### F-04 — prompt text is not a fact

`factSafety.js` flags entries that open with a system label (`ZEARN IDENTITY:`,
`RULES:`, `SYSTEM PROMPT:`) or that open by addressing the model (`You must…`,
`Always write…`, `I am Zearn…`). Detection is anchored to the start of the entry:
an early version matched anywhere in the text and removed 25 real facts, including
`Central banks … act as lender of last resort` and
`Always include: user profile …` inside a context-management fact. Measured over
the corpus with the tightened rules: **3 of 12,412 entries flagged**, all three
genuine prompt text from `01_core_intelligence.json`; zero false positives.

The filter runs when files are loaded (so prompt text stops entering the store)
and again on every retrieval result (so rows stored before this change cannot be
served as evidence). Known limitation: those older rows remain in the table and
are hidden rather than deleted; there is still no separate prompt store, no
per-fact URL/date, and confidence is still a loader default for most facts.

### F-07 — `http_api` could be pointed at another host

`buildHttpApiUrl()` requires the path to start with a single `/`, and rejects
`\`, whitespace, `:`, `@`, `..` segments, `//` prefixes and percent-encoded
separators; after construction it asserts the resolved origin equals the
configured origin. `http_api.get` is no longer `low` risk (it sends the stored
auth header). On a turn where web search ran, `processMCPToolCalls` passes
`untrustedTurn`, and any credential-bearing tool (`http_api.get/post`,
`postgres.query/listTables/describeTable`) is escalated to high risk and must be
approved even if the user previously auto-approved it.

Tests: `tests/mcpHttpApiPath.test.js` — 13 hostile paths rejected, non-http base
rejected, stubbed `fetch` proves no off-host request is made and the auth header
is unchanged.

### F-06, F-10, F-11 — process

- F-06: the unused `{ AGENTS, routeToAgents, routeWithTimeout }` import is gone.
  `agentRouter.js` and `orchestrator.js` stay in the repository but nothing
  imports them; the decision (single call with budgeted context is the baseline
  until a benchmark shows otherwise) is recorded where the import used to be.
- F-10: `.github/workflows/deploy.yml` now runs `npm test` (252 tests) after the
  core suite, has a separate `client` job that installs and builds the client,
  and the deploy job `needs: [test, client]`. The `deploy` npm script now runs
  `npm run test:core` first and uses `git commit -am` instead of `git add -A`, so
  untracked files can no longer be swept into a release commit.
- F-11: the browser acceptance test probes the usual Chrome/Chromium locations
  for Windows, macOS and Linux, still honouring `ZEARN_CHROME_PATH`, and skips
  with a message naming the platform when none exists.

**Verification actually performed**

| Check | Result |
|---|---|
| `node --check` on every modified file | pass |
| `npm run check` (backend + vision modules) | pass |
| `npm run test:core` | **130/130 pass** (was 111; +19) |
| `npm test` (project suite) | **252/252 pass, 0 skipped** in 64 s |
| Boot with `DATABASE_URL=""`, `GET /health` | HTTP 200, `{"status":"degraded","db":"error"}`, Node v20.19.0 — expected with no database |
| Corpus check for the instruction filter | 3/12,412 flagged, all genuine prompt text |
| `npm audit --omit=dev` | **failed**: `UNABLE_TO_VERIFY_LEAF_SIGNATURE` from the registry |
| `cd client && npm install && npm run build` | **failed**: the same TLS interception blocked package downloads, so the client build could not be run here |

The 3 project-suite failures recorded in the previous entry were missing local
dependencies, not code defects: after installing them, the suite is 252/252 with
no skips.

**Not verified**

- The rewritten PostgreSQL query against a real server (no local PostgreSQL; no
  production writes from tests).
- Dependency vulnerabilities (F-09): the audit endpoint is unreachable here, so no
  upgrade was attempted. `multer ^1.4.5-lts.1` is still declared.
- The client build, locally and in CI (CI has not run these changes yet).
- The workflow YAML: no YAML parser is available in this environment, so the edit
  is structurally reviewed only.
- A live chat turn end to end: no provider call was made, so the composed prompt
  has not been observed at a provider.
- Memory isolation (F-08), retrieval quality (F-03) and execution feedback (F-05)
  are unchanged and still open.

**Deployment:** pushing `main` triggers a Render auto-deploy. Nothing was pushed
as part of these fixes without separate authorisation.

## Document requests from Project mode (2026-10-30, fourth pass)

**Reported:** a long pasted text plus "turn this into a document" failed in
Project mode with *"task must be a non-empty string up to 8000 characters"* and a
hint about duplicate builds.

**Cause (three defects, one symptom):**

1. `client/index.html` routed every message from Project mode to
   `/api/agent/build`, which builds a software ZIP; document generation lives
   only on `/api/chat/:conversationId`. `isProjectBuildRequest` also switched
   Project mode on automatically for any text containing an action verb and a
   software noun such as *platform* or *dashboard*, which long architecture
   notes contain.
2. `docAgent.detectFormat` required a creation verb and did not treat "turn
   … into" as one, and `\bdoc[x]?\b` never matched "document". "Turn this into
   a document" therefore produced no file even on the chat path.
3. The build route rejected the whole task at 8,000 characters with a message
   that named no limit context, and the client appended the duplicate-build
   hint to every failure, including 4xx validation rejections.

**Change:**

- `docRequest.js` (new, dependency-free): the format trigger table, an intent
  list that now includes `turn` and `save`, `document`/`write-up` mapped to
  DOCX (negative lookahead excludes "document generator/builder/app"), and
  `pickDocumentContent`, which keeps the user's pasted body when it survives
  stripping an instruction line (≥200 chars) or is long on its own (≥1,200).
  `docAgent.detectFormat` now delegates to it; `cleanDocumentContent` moved here.
- `index.js`: both DocAgent call sites use `pickDocumentContent(trimmedMsg,
  fullResponse)`; `/api/agent/build` splits the task validation and names the
  received length and the remedy.
- `client/index.html`: `isDocumentRequest` routes conversions to the chat
  endpoint even with Project mode on (and keeps Project mode from
  auto-enabling on them), a pre-flight length check explains the 8,000/32,000
  limits with the actual count, the thinking label states the switch, and the
  duplicate-build hint is suppressed for 4xx responses.

**Deliberate behaviour change:** "create a document …" and "save this as a
PDF" in plain chat now generate a file where they previously produced prose
only. Conversion requests are answered by the chat route instead of the project
builder whenever the phrase is explicit.

**Verification actually performed**

| Check | Result |
|---|---|
| `node --check` on `docRequest.js`, `docAgent.js`, `index.js`, `tests/docRequest.test.js`, `test/clientScript.test.js` | pass |
| `npm run test:core` | **139/139 pass** (was 130; +9) |
| `npm test` (project suite) | **252/252 pass, 0 skipped** in 44 s |
| Client predicate executed in Node (extracted from `index.html`) | 5 cases correct: conversion phrasings true; "document generator app" and "sales dashboard" false |
| Real DOCX from a 5,690-character pasted body | generated, **7,881 bytes**, body preserved byte-for-byte, file deleted after the check |
| Local server (`DATABASE_URL` unreachable), `POST /api/agent/build` with a 9,000-character task | HTTP 400 naming `9000` and pointing to Chat; `/health` reported `degraded` |

**Not verified**

- The browser flow end to end: no live provider call and no production download.
- The PWA picking up the new `index.html`; the service worker is network-first
  for documents, so a reload should suffice, but that was not observed.
- Auto-file generation on ordinary chat messages: adding `document` widens the
  trigger, and the false-positive rate on real conversations is unmeasured.
- Deployment: nothing was pushed, so Render still serves `6eb9fcd`.

## Interface redesign Stage A (2026-10-30, fifth pass)

`docs/design/ZEARN_WORKSPACE_UX_REDESIGN.md` holds the audit and the staged plan; §8 of that file
is the Stage A record. Summary of what actually changed and what it cost.

**Changed.** `client/index.html` only, plus two colours in `client/manifest.json`. A dual-theme
token layer (`:root[data-theme="dark"]` / `[data-theme="light"]`), a pre-paint theme boot script,
system font stacks replacing `Syne`/`Orbitron` and the Google Fonts request, focus-visible rings,
a `prefers-reduced-motion` block, an 11 px text floor, and the conversion of 14 mouse-only
`div`/`span` controls into real `<button>`s. `client/sw.js` caches JS cache-first, so every byte of
the new stylesheet stays inline in the `no-store` document rather than becoming a cached file.

**Fixed as a side effect.** Four CSS variables (`--bg2`, `--s2`, `--bhi`, `--green`) were read by
the stylesheet but never defined, so those declarations resolved to nothing. A second
`<meta name="theme-color">` with a stale value was still in `<head>`. `loadConvs()` assumed the
history payload was an array and threw inside `renderConvs()` when it was not; the check now sits
at the fetch boundary.

**Measured.** Core `139/139`, project `252/252` with 0 skipped, `clientScript.test.js` `8/8` with
no assertion edited or removed. Zero undefined variables, zero literal colours outside the theme
blocks, zero sub-11 px font declarations. WCAG AA on 18 text/background pairs per theme with
alpha compositing and per-stop gradient evaluation: light 4.64–16.67, dark 4.68–16.79, no failures.
Two light-theme pairs failed first (3.97 and 3.84) and were fixed by darkening the light
`--purple` and `--accent-2`. 86 interactive elements now all carry an accessible name; a real
`Tab` press produces the focus ring.

**Not verified.** Rendering on a real device or on Cloudflare Pages with the API behind it — the
numbers come from a headless browser at a 720 px viewport against a loopback static server, with no
authenticated session, SSE stream or project build exercised. No service-worker install/update
cycle was observed. 27 of the 71 tokens are defined but unused, so they are unproven rather than
verified. The other **13 pages still carry the old single-theme stylesheet**; this stage was one
page, and the token layer has not been shared.

**Open decisions before Stage B.** (1) Keep the no-build inline client or adopt the orphaned
React/Vite app. (2) Consolidate or keep the 13 legacy pages. (3) Whether to authorise Stage D's
project file-write and diff endpoints. Nothing was committed or pushed.

## Interface redesign Stages B–G and first ship (2026-10-30, sixth pass)

The interface work is recorded in `docs/design/ZEARN_WORKSPACE_UX_REDESIGN.md` §9. This section is
the system-level consequence: one new finding, and what changed in the delivery path.

### F-12 — the deploy script reverts the interface it is deploying

| Item | Status | Evidence |
|---|---|---|
| F-12 `fix.cjs` copies stale `server/*.html` over `client/*.html` | **Fixed for the two shipped files, verified by test; 8 pages still diverged** | `clientScript.test.js` pair-identity test; byte comparison of all 12 copied files |

`npm run deploy` is `npm run test:core && node fix.cjs && git commit -am … && git push origin main`.
`server/fix.cjs` treats `server/` as the source of truth and copies `index.html`, `manifest.json`
and ten other pages into `client/` **before** the commit. That means the last step of shipping the
redesign would first overwrite it. It was already true before this session: at the previous commit
`server/index.html` held 107,568 bytes against `client/index.html`'s 164,112, so running the deploy
script would have shipped a five-month-old page over the current one. The CI `test` job runs
`node fix.cjs` too, but as its final step in an ephemeral workspace, and the `client` and `deploy`
jobs check the repository out again — so CI never published a reverted page. The backend serves
`CLIENT_DIR = ../client` for both static assets and the SPA fallback (`server/index.js:370,3126`),
so `server/*.html` has exactly one consumer: `fix.cjs`.

**Fixed.** `server/index.html` and `server/manifest.json` now equal their `client/` counterparts, and
`test/clientScript.test.js` asserts the pairs stay identical. Verified negatively: appending one
space to `server/index.html` makes that test fail with the explanatory message, and restoring it
returns the file to 11/11.

**Not fixed, by choice.** Eight further pairs are out of sync and the size difference runs both
ways — `notebook.html` (server 59,032 / client 58,969), `vision-panel.html` (35,657 / 54,284),
`zearn-monitor.html` (41,281 / 41,381), `command-center.html` (29,657 / 29,545),
`admin.html` (15,161 / 24,675), `network.html` (15,361 / 15,253), `zearn-home.html`
(1,533,376 / 1,530,923), `zearn-console.html` (18,359 / 18,375) — so no mechanical rule says which
copy is newer, and picking a direction per page would risk discarding real work. The owner should
either delete `server/fix.cjs`'s copy list or reconcile these pages one at a time.

### Verification for this pass

| Check | How obtained | Result |
|---|---|---|
| `node --test test/clientScript.test.js` | run in `server/` | **11 / 11** (8 → 11) |
| `npm run test:core` | run in `server/` | **139 / 139**, 7,044 ms |
| `npm test` | run in `server/` | **254 / 254, 0 skipped**, 37,159 ms |
| Client build gate (`npm ci` + `npm run build` in `client/`) | attempted twice, then `--offline` | **could not run here** — `UNABLE_TO_VERIFY_LEAF_SIGNATURE` on every registry fetch, `ENOTCACHED` offline (F-09's cause). `client/node_modules` was left incomplete by `npm ci`, which deletes before installing; it is gitignored and CI installs fresh |
| Endpoint honesty | set of every `API+'/…'` literal in `client/index.html` vs routes parsed from the five route-owning server modules | **118 routes registered; every endpoint the page calls exists** |
| Browser behaviour | headless Chrome against a loopback static server that rewrites the API base to a mock and refuses to serve a page it cannot rewrite | desktop **61/61**, mobile **58/58**, 0 uncaught errors, 0 AA failures (lowest measured pair 4.63:1), 0 sub-11 px text, 0 undefined CSS variables |

**Unverified after this pass:** the CI `client` job running against this markup for the first time;
any authenticated session, real SSE stream or real project build; rendering on a physical device;
the service-worker update cycle; and the 13 legacy pages.

