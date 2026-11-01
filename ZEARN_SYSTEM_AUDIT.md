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

## Interface redesign Stage H and the accessibility pass (2026-10-30, seventh pass)

The interface record is `docs/design/ZEARN_WORKSPACE_UX_REDESIGN.md` §10. System-level consequences
below: one dead capability found by reading a symbol, three found only by measuring in a browser, and
one number that turned out to be wrong.

| Item | Status | Evidence |
|---|---|---|
| F-13 `mcpGateway.execPostgres` called `new Pool()` with no `Pool` import | **Fixed, verified by test** | `import { Pool } from 'pg'`; `tests/mcpPostgresTool.test.js` (2 tests); fails with exactly `Pool is not defined` when the import is removed |
| F-14 two incompatible `mcp_audit_log` shapes; audit insert inside `catch {}` | **Open — blocked on read-only production schema inspection** | both `CREATE TABLE` shapes confirmed; production outcome unknown |
| F-16 opening a saved conversation destroyed the node `newChat()` depended on | **Fixed, verified by test + browser** | `WELCOME_MARKUP` snapshot, null-safe `hideWelcome()`; `clientScript.test.js` assertion 12 |
| F-17 the ≤900 px layout hid `.rail-foot`, which contains the Settings button | **Fixed, verified by browser at 390 px** | 8 rail buttons 47 × 52, Settings routes, `documentOverflowX:0` |
| F-18 the code-surface token and translucent accent tokens used as text colour | **Fixed, verified by browser** | `.ap-title` 1.15:1 → 16.73 dark / 16.53 light; `--text3` retuned in both theme blocks |
| F-19 the `:where()` focus ring had zero specificity and lost to `outline:none` | **Fixed, verified by real `Tab`** | 37 / 37 visible tabbables show a solid ring, `ringProblems:[]` |
| §3 Home must not show diagnostics, and must keep them reachable | **Done** | Home builder contains no `/health`, uptime, "facts in store" or pane state; the same data is behind lazy `<details>` sections in Settings → Advanced |
| §3 nav is exactly eight destinations | **Done; `deployments` demoted, not deleted** | `client/index.html:2951`; unknown view names fall back to Home |

**F-13 is the one that mattered.** A `ReferenceError` inside `execPostgres` was caught and converted
to an error *string*, so the model reported a tool failure while the code was simply undeployable —
and because the `Pool` was constructed before the read-only guard, the guard was unreachable too. The
whole postgres MCP capability was dead. `node --check` passes on it; only an executed call path finds
it, which is why the new test points at a closed loopback port and asserts the failure is a connection
refusal rather than a missing symbol.

### Verification for this pass

| Check | How obtained | Result |
|---|---|---|
| `node --test test/clientScript.test.js` | run in `server/` | **14 / 14** (11 → 14) |
| `npm run test:core` | run in `server/` | **141 / 141**, 6,784 ms |
| `npm test` | run in `server/` | **258 / 258**, 34,594 ms |
| `node --check` on every server `.js` | shell loop | syntax OK |
| `client/index.html` vs `server/index.html` | `cmp` | byte-identical (F-12 guard holds) |
| WCAG AA sweep | headless Chrome, gradient-aware compositing over the ancestor background chain, transitions disabled during sampling | 11 view/pane states × 2 themes, **0 failures**; worst dark 5.85, worst light 4.63 |
| Names / focus / mobile / desktop | headless Chrome, same-origin iframes at 390 × 844 and 1280 × 820 | 0 unnamed elements across 8 views; 37 / 37 focus rings; 8 rail buttons reachable at 390 px; `documentOverflowX:0` at both widths |
| Console | `list_console_messages` | 0 uncaught exceptions; 2 probe-only 404s (`/api/conversations/c2`, `/api/mcp/audit?limit=20`) |
| Non-vacuity of the new assertions | `assert-css.mjs` against `git show HEAD:client/index.html` | 5 / 5 fail at HEAD, 0 / 5 working copy |

**Corrected during this pass:** `.mode-btn.on` had been reported at 3.76:1. That measurement ignored
the element's own `linear-gradient`; measured correctly it is 5.85 dark / 6.33 light and **compliant**,
so no code was changed. An earlier dark sweep's ~13 "failures" were `transition:all .2s` still
interpolating at sample time. Both are recorded as measurement faults, not as defects or passes.

**Still unverified:** production `mcp_audit_log` shape (F-14), the CI `client` build job, real
authenticated/API/SSE/device behaviour, the service-worker update cycle, the 13 legacy page pairs from
F-12, `npm audit` (F-09), and whether `--text3`'s new values are too light for any surface not present
in the probe's mock payloads. Nothing was committed or pushed.

## Migration runner (2026-10-30, eighth pass)

Phase 6 depends on being able to change schema in a reviewed, recorded way. Until now the only paths
were a human pasting SQL because a file header said "run manually", and CI re-applying
`services/database/schema.sql`. This pass adds the first path; the second is left alone on purpose.

| Item | Status | Evidence |
|---|---|---|
| §6.2 "no migration runner" | **Closed** | `server/migrations.js`, `server/migrate.js`, `npm run db:migrate`; 14 tests in `server/test/migrations.test.js` needing no database |
| F-15 drift *detector* | **Closed** — `plan` returns a `schemaAudit` block from `compareDatabaseSchema` against live `information_schema` in the same command as the migration plan | code path; **not executed against any real database** (this machine has no local PostgreSQL and the only reachable one is production) |
| F-15 drift *authority* (`schema.sql` vs runtime-created tables) | **Open — owner decision** | §9.4 of the plan audit; blocks F-14 |
| **F-20** `deploy.yml:50` runs `psql $DATABASE_URL -f services/database/schema.sql` | **Documented, deliberately not changed** | grep of `schema.sql` and `schema_v4.sql` finds **0** `DROP`/`TRUNCATE`/`DELETE`/`UPDATE … SET` ⇒ it cannot destroy data, but it creates tables in the older shape first, which is the F-14 mechanism. A CI pipeline edit is shared-infrastructure work and the schema authority question is open |
| **F-21** `20261013_003_project_run_leases.sql` rewrites existing rows | **Blocked by the runner pending explicit approval — not a defect** | the classifier reports it as `mutating`, quoting `UPDATE public.zearn_project_runs SET lease_expires_at = … WHERE status = 'running' AND lease_expires_at IS NULL` — bounded and re-runnable, so it stays behind `--allow-destructive` rather than loosening the guard |

Posture taken from §15/§18 and encoded in the runner: filename contract so a `schema.sql` dropped into
the migrations folder is reported `ignored` instead of executed; each file inside one transaction owned
by the runner (all 10 files carried their own `BEGIN`/`COMMIT`, verified by grep — left in place, the
inner `COMMIT` would have ended the transaction before the runner recorded anything); destructive and
mutating statements refused by default; `apply`/`adopt` require `--yes`, and in production also
`ZEARN_ALLOW_PROD_MIGRATION=1`; `42P07` means "no history yet", every other ledger read error rethrows
rather than reporting an empty schema history; sha256 per file, so an edited-after-apply file shows as
`modified` and never re-runs silently.

**Measured this pass** (V unless noted): `node --test test/migrations.test.js` **14 / 14**;
`npm run test:core` **141 / 141**, 7,759 ms; `npm test` **272 / 272**, 37,198 ms (258 → 272 is exactly
the 14 new tests, confirming `migrations.test.js` is wired into the project suite that gates the
deploy); `node --check` on the three new files clean; real folder
→ 10 files discovered, 0 ignored, 9 pending, 1 blocked, all 10 idempotence-clean; CLI guard exit codes
`2` for no-`DATABASE_URL`, unknown command, `apply` without `--yes`, `adopt` without `--yes`,
production without the env flag, and an unreachable database (all against `127.0.0.1:1` or an empty
URL — **production was not contacted**, per the standing restriction on the schema probe).
Non-vacuity: **10 mutations of the runner, 10 caught** (transaction `BEGIN`, `ROLLBACK`, destructive
block, ledger insert, error swallow, comment stripping, `transactionalBody`, continue-after-failure,
`client.release()`, `adopt` executing), baseline 0 failures and `diff -q` clean afterwards. One
mutation-harness bug is recorded because it produced a false "0 failures" reading: a `sed`-style pattern
that did not match the source silently applied no mutation; the harness now compares a checksum before
and after each patch.

**R rather than V:** `ensureLedger`'s DDL, multi-statement simple-query execution and the `adopt`
baseline have never touched a real PostgreSQL instance. That is the honest remaining gap before Phase 6
relies on this runner.

## Universal tool registry (2026-10-30, ninth pass)

§4 asks for one registry in which every capability declares seventeen things, and warns that ZEARN
"must not depend exclusively on tools visible in its interface". The previous shape of this screen read
`GET /api/mcp/servers` and, when no MCP server was registered, returned early — so the seven
capabilities ZEARN actually ships never appeared at all. They now come from one place.

`server/toolRegistry.js` is code-derived, not a table: the declarations live beside the code that
implements them, so a capability cannot be listed as available after its implementation was removed.
A table was rejected on purpose — `mcp_audit_log` already has two incompatible shapes (F-14), and a
second schema would double that class of drift.

| Item | Status | Evidence |
|---|---|---|
| §4 seventeen fields | **Implemented** | `TOOL_FIELDS` (17 names), `validateTool` refuses any declaration missing one and names the field; 12 tests in `server/test/toolRegistry.test.js` |
| Availability is measured, never declared | **Implemented** | no spec may carry its own `availability`; `probeAvailability` calls the probe, caches 15 s, converts a thrown probe into `unavailable` with the message quoted, and maps an unrecognised health word to `unknown` plus the verbatim value |
| MCP tools inside the same registry | **Implemented** | `fromMcpTool` adapts them; fields an MCP server does not declare are reported as unknown (`outputSchema: {kind:'unknown'}`) instead of guessed |
| `GET /api/tools/registry` | **Implemented** | one enumeration, owned by the gateway — see F-24 |
| Tools screen shows the contract | **Implemented** | 14 rows per capability, verified in a browser — see the measurements below |
| **F-22** a deep link was destroyed before it was read | **Fixed** | `bootShell()` ran the narrow-viewport default `selectPane('ask')` before `applyRoute()`; `selectPane` calls `writeHash()`, so `#/tools` became `#/workspace?pane=ask` on arrival and the destination was never rendered. `applyRoute()` now runs first and the default is gated on `route.view==='workspace'` |
| **F-23** two §4 fields answered with a pointer, MCP tools listed twice | **Fixed** | a row read `['can','see the list above']` — a decorative string standing in for a declared field; it and every other row are now bound to the value the server declared. The advertised-tool grid rendered the same capability a second time under a second label (`Local postgres: listTables` beside `Local postgres.listTables`); that read is kept as a cross-check and reports agreement or names the disagreement |
| **F-24** the route re-derived the gateway's enumeration | **Fixed** | the route walked `MCP_SERVER_TYPES` itself, a second copy of `listAvailableTools`'s mapping. `listAvailableTools` now takes `{includeDisabled}` (default `false`, so both existing callers at `index.js:1929` and `mcpGateway.js:704` are unchanged) and returns `serverEnabled`; a disabled server's tools stay declarable as unavailable instead of vanishing |
| **F-25** MCP tool names broke the id contract | **Fixed, found by live output** | `listTables` violated `/^[a-z][a-z0-9]*(…)$/` and silently fell into the error path. Ids are now canonicalised (`mcp.local_postgres.listtables`) while the display name keeps the server's spelling |
| **F-26** a nameless server could mint a phantom capability | **Fixed** | `slug(undefined)` is the non-empty string `'undefined'`, so the guard on the *output* never fired; guards now read the *input* (`server.name`, `tool.name`) and an empty slug |

**Measured this pass** (V = headless-browser measurement on the loopback probe at `127.0.0.1:8733`;
R = read/derived statically; U = unverified here):

- V `#/tools` renders **9 registry cards + 1 server card**, notice reads *"9 capabilities are declared
  in one registry, 5 usable right now"*. Row labels in order: id, what it does, provider, cost,
  permissions, depends on, platforms, timeout, cancellation, audit, side effects, why not (only when
  unavailable), health, checked.
- V The four `unavailable` rows state a real reason (`no AI provider is configured`, and equivalents for
  vision / memory / sandbox) because the probe process has no provider keys and no `DATABASE_URL`.
  That is the registry answering honestly, not a defect — but it also means **the 5 "usable" figure is
  only true of this process**, and no provider-backed capability has been exercised end to end here (U).
- V Contrast, transitions disabled, composite over the ancestor background chain: light **129 samples,
  0 AA failures**, worst **5.08:1** (`.pill` "available", 11 px/600); dark **129 samples, 0 failures**,
  worst **5.87:1** (`.card-meta strong`, 11 px); the four notices 8.97:1 dark.
- V Deep links: all **8 destinations** land on their own view at 1280 px (`#/home` → "Build software",
  `#/knowledge` → Facts, `#/tools` → the registry notice …). **6 context cases × {390 px, 1280 px}**
  behaved correctly: `#/workspace` gains `pane=ask` only at 390 px, `#/workspace?pane=files` is honoured
  at both widths, `#/tools` is no longer rewritten at either. `#/projects?project=p1` drops the id
  because `p1` is not in the returned list — the URL reports real state rather than echoing input.
- V Console: one error only, the expected `404` for `/api/mcp/audit` from the probe's own mock, which
  the screen renders as the permission-boundary notice. No horizontal overflow at 531 px.
- V Provider wording after the fix reads `model gateway v1` and
  `mcp:Local postgres — no version declared`; no gateway code path sets a server version, so
  `'unknown'` is the truthful value (R).
- R `node --test test/toolRegistry.test.js` **12 / 12**; `node --test test/clientScript.test.js`
  **16 / 16** (14 → 16); `npm run test:core` **141 / 141**, 9,184 ms; `npm test` **286 / 286**,
  52,286 ms. 272 → 286 = the 11 registry tests that were not in the project suite at the eighth pass,
  +1 (the disabled-server test), +2 client tests. `npm run check` clean;
  `cmp client/index.html server/index.html` → identical (F-12).
- Non-vacuity: **20 client mutations, 20 caught** and **6 route/gateway mutations, 6 caught**, both
  harnesses restoring byte-identical files. The first client round was 11 mutations with **one
  survivor**: neutering `['cancellation', …]` to a constant still passed, because the assertion
  grepped for the *label*. Every field assertion now binds label → declared source value, and the
  re-run catches all 20. That survivor is recorded because "assertion exists" and "assertion bites"
  are different claims.

**Honest limits of this pass.** The probe serves the real `buildRegistry` but mocks the HTTP layer, so
the route's new composition (F-24) is proven by unit and source assertions, **not** by a browser
measurement — it needs a database to execute. `document.generate` reports ok here because docx,
exceljs, pptxgenjs, pdfkit and jszip resolve in this checkout; on a machine where they do not, the same
probe degrades it by naming the missing packages. Nothing was committed or pushed.

---

## Preview repair, stage 1 of the advanced brief (2026-10-31, tenth pass)

Brief J asks for the preview failure to be repaired. The diagnosis (`docs/plan/ADVANCED_WORKSPACE_REQUIREMENTS_MAP.md` §2)
found four causes; this pass closes two of them and narrows a third without touching configuration,
credentials or spend.

| Item | Status | Evidence |
|---|---|---|
| **F-27** the delivery message asserted a rule it never tested | **Fixed** | `server/index.js` set `preview_reason` to a hardcoded sentence about dependency-free `index.html` files while an isolated runtime object sat in the same module. The reason is now composed by `describePreviewFailure({ stack, staticError, isolated: e2bProjectPreviewRuntime.inspect() })`, and the old string exists in no source file |
| **F-28** no framework detection existed | **Fixed for reporting, not for execution** | new `server/projectPreviewRouting.js` classifies `next / vite / python / node / static / unrecognized` from root-level markers and cites the marker it matched. No non-Vite adapter exists yet, so detection changes what ZEARN *says*, not what it can run |
| **F-29** the isolated preview rejected projects blind to their stack | **Narrowed** | `server/e2bProjectPreview.js` still builds Vite only, but now says `…Vite projects only; ZEARN detected a Next.js application (package.json declares "next")` |
| Six preview gates (P-3) | **Deliberately unchanged** | enabling them is paid provider usage; §18 reserves that for the owner |
| Secret scanning of generated files before export | **Missing in this pass** | delivered in the eleventh pass, below |

**Verification for this pass.**
- R A real run against this machine's `server/.env` (values never printed) shows all six preview gates
  absent and `inspect()` returning `{available:false, reason:"Interactive project previews are disabled
  by the operator."}`. A representative React+Vite project now reports the detected stack, what the
  browser-only preview does, and the exact missing gate. The same run exposed a doubled full stop when
  a gate reason already ended in one — fixed with a `sentence()` helper and pinned by a test, in the
  same way F-25 was only findable by looking at live output.
- V `node --test test/projectPreviewRouting.test.js` **10 / 10**; `node --test test/e2bProjectPreview.test.js`
  unchanged count with the new stack assertion added inside the existing rejection test;
  `npm test` **296 / 296**, 38,455 ms (286 + 10 new tests, arithmetically accounted);
  `npm run test:core` **141 / 141**, 7,206 ms; `npm run check` clean including the two new files;
  `cmp client/index.html server/index.html` → identical (F-12).
- V The local probe served the edited client: shell boots, 8 rail destinations, console carries no
  error (only the service-worker registration log).
- Non-vacuity: **9 preview mutations, 9 caught** — reverting the delivery composition, reordering
  detection, stripping the gate reason, promising an auto-started sandbox, extending the sandbox
  promise to static sites, dropping the cited marker, un-anchoring the Python manifest pattern,
  hiding `preview_stack` in the client, and restoring the stack-blind rejection.
- Method: the first harness run left `server/index.html` holding a mutation because it snapshotted only
  the file it edited. The restore check caught it (`RESTORE MISMATCH: HTML copies differ`), the copies
  were re-synced, and the harness now snapshots both before mutating. One mutation needle also failed
  to apply silently through shell escaping; the harness now reports `MUTATION-DID-NOT-APPLY` instead
  of letting a non-mutation count as a pass.

**Honest limits of this pass.** The production deployment's environment is not readable from here, so
whether its preview gates are set is **unverified** — the message will name whatever is actually
missing. The new note is exercised by source and unit assertions, not by a browser render of a
streamed project build, because no SSE build mock exists; the static-preview path itself remains
browser-verified with real Chromium by `test/projectBrowserAcceptance.test.js`. Nothing was committed
or pushed, and no provider was contacted.


## Advanced brief stages 1b and 2 (2026-10-31, eleventh pass)

Two increments that needed no owner decision. Stage 1b completes brief J's last line; stage 2 builds
the unified execution surface brief A and §K require, inside the existing Progress pane.

| Item | Status | Evidence |
|---|---|---|
| **F-30** generated files were never scanned for secrets, and some were published | **Fixed** | new `server/projectSecretScan.js`; `server/index.js` records `archive.secret_scan` and appends a factual sentence; `assertNoSecretsForHosting` is called by both preview paths before anything is served |
| **F-31** the runtime validator and the preview kept separate credential rules | **Fixed** | `server/e2bProjectRuntime.js` imports `SECRET_PATH`/`SECRET_CONTENT` from the scanner; one enumeration governs both |
| **F-32** persisted run history existed only as API rows; the UI showed live events and forgot them | **Fixed** | `#evi-runs` in the Progress pane reads `GET /api/projects/:id/runs`; each row expands to phase, deliverable, review, checks, criteria, preview, failure and run id |
| **F-33** nothing stopped a partial record from being read as `Verified` | **Fixed structurally** | `runStateOf` grants `Verified` only for `review === 'approved' && checks.status === 'passed' && acceptance_criteria_status === 'verified'`. Today's server always writes criteria as `unverified`, so the best honest label is `Completed`; the branch is tested for the day the server verifies criteria |

**State ladder, as implemented.** `queued → Planned`; `running → Executing`; `paused/blocked →
Awaiting approval`; `cancelled → Cancelled`; `failed → Failed`; `completed` with no passed check →
`Implemented`; passed check without an approved review → `Tested`; passed check + approved review +
verified criteria → `Verified`; passed check + approved review + unverified criteria → `Completed`.
Every row also states *why* it holds that state, from the recorded fields only.

**Verification for this pass.**
- V `npm test` **308 / 308**, 39,344 ms — 296 from the tenth pass + 10 `projectSecretScan` tests + 1
  isolated-preview refusal test + 1 new `clientScript` test. `npm run test:core` **141 / 141**,
  7,473 ms. `npm run check` clean, including the two new modules. (Measured before merging the parallel
  remote work; on merged `main` the same suite is **502 / 502**, 56,818 ms, and `test:core`
  **194 / 194**, 15,410 ms.)
- V `cmp client/index.html server/index.html` → identical; md5 equal (`1d9049b9…`) after the edits (F-12).
- V The secret-scan tests assert the planted value appears in no finding, summary or refusal sentence,
  and that a JWT — which the build normalizer does not catch — blocks hosting before the sandbox is
  called (`fake.calls.length === 0`).
- V The stage-2 test executes `runStateOf` in isolation across every transition, including
  approved+passed+unverified → `Completed` (not `Verified`), verified criteria + missing review →
  `Tested`, and a failed check outranking completion.
- Non-vacuity: **10 secret-scan mutations caught** across two rounds, **12 stage-2 client mutations
  caught** — dropping the criteria or review condition from `Verified`, disabling the failed-check
  branch, mislabelling no-check runs as `Tested`, removing terminal invalidation, refetching on every
  paint, making Refresh decorative, ignoring runs in the idle-note rule, removing the row cap, reading
  a non-existent `/run` route, painting a previous project's response, and claiming a queued run is
  executing. Both harnesses snapshot every touched file, report `MUTATION-DID-NOT-APPLY`, restore, and
  verify the HTML copies again.
- Method note: the first secret-scan mutation round reported three `MUTATION-DID-NOT-APPLY` because the
  needles contained `\n` while the target files are CRLF; the re-run applied the same edits line-wise
  and all three were caught.

**Honest limits of this pass.**
- The rendered run-history layout at 1280 px and 390 px is **unverified**: interactive browser
  automation was blocked in this environment. The surface is proven by executed state logic, source
  assertions and mutations, not a screenshot.
- Secret detection is pattern-based; a credential that matches no rule is not detected. The ZIP is
  still written (with a warning) — only public hosting is refused, because the owner may need to
  inspect the package.
- Runs recorded before `review`, `checks` and `acceptance_criteria_status` were added render
  `Not recorded`; nothing is inferred from their absence.
- **`Verified` is unreachable with today's server.** That is the honest outcome of the anti-self-report
  rule, not a missing view: no server code promotes acceptance criteria to `verified`.
- The production deployment's environment was not read, no provider was contacted, and no paid
  sandbox was started.

**Merge and ship (2026-10-31).** `origin/main` had advanced by twelve commits of parallel work
(credential encryption, MCP hardening, page pairs, safe deploy, a portable test runner). The merge
kept both sides: `server/mcpGateway.js` imports the `pg` `Pool` and `secretBox.js`; `package.json`
keeps the remote test runner plus this tree's migration, registry, preview-routing and secret-scan
suites, and the remote `safe-deploy.mjs`; `server/index.js` merged without conflict. Two defects in the
incoming tree surfaced only on this Windows host and were repaired rather than skipped:
`tests/runTests.test.js` asserted POSIX separators while `path.join` emits `\` (now host-neutral), and
`client/{admin,vision-panel,zearn-monitor}.html` differed from their server copies by one line ending
each (client copies synced to the authoritative server copies, which `fix.cjs` would overwrite at
deploy). Full suite after the merge: **502 / 502**, 56,818 ms; `test:core` **194 / 194**, 15,410 ms;
`npm run check` clean; both HTML copies identical. Commits `a653fae` (increments) and `72bcdf7`
(merge) were pushed to `origin/main`, which triggers the existing CI deployment. **Not verifiable from
here:** the CI run, because `gh` is unauthenticated; production health was not contacted.

## Work presentation and one panel (2026-11-01, twelfth pass)

The owner supplied screenshots of the target: an answer finishes with a short summary and a file card, the download
control appears when the cursor comes near it, and tapping the card opens one flexible panel on the right carrying
✕, Copy, Expand, an eye for the finished preview and a code toggle. ZEARN had three surfaces competing for that job.
This pass keeps one and deletes two.

| Item | Status | Evidence |
|---|---|---|
| **F-34** one build, three surfaces: the 5-tab workpane, a right slide-over drawer (`#ap`) and a `<dialog>` source modal | **Merged into one panel** | the drawer's 176-line script block plus its markup, and the modal's function, `<dialog>` and CSS, are gone; `.wp-tabs` is now Progress / Files / Brain, Ask is the closed state reached from `#wp-close` (`server/index.html:1058`), and Preview is opened by the card itself |
| **F-35** every answer holding a fenced code block offered two dead buttons | **Fixed** | one called `openArtifact()` with no argument, the other `artifactDownload()`, which exists nowhere in the page; both replaced by `codeBlockSpec` and a real card (`server/index.html:3051`), and the suggestion row now opens the panel or saves the file |
| **F-36** generated HTML was previewed with `allow-same-origin`, so a srcdoc frame could reach this app's origin | **Fixed** | `renderStaticBuild` frames `sandbox="allow-scripts allow-forms"` only (`server/index.html:2976`), and the notice states ZEARN built, installed and served nothing |
| **F-37** the file switcher vanished whenever the panel was in Preview mode | **Fixed** | `renderBuildPreview` calls `buildSwitcher(host)` (`server/index.html:3010`), guarded so a repaint cannot stack a second bar |
| **F-38** download was a permanent control, so each card read as a toolbar | **Fixed** | `.art-dl` starts at `opacity:0` and reveals on hover or `:focus-within` (`server/index.html:606-607`); keyboard reachability survives because the button is a sibling of the row rather than nested inside it |
| **F-39** the new panel state collided with an existing top-level `let buildMode` | **Caught before any browser ran it** | a duplicate `let` in a classic script is a whole-page SyntaxError; the panel's copy is now `panelMode` (`server/index.html:2808`) |
| **F-40** the panel painted generated markdown into this document, so a README carrying markup would gain this site's origin | **Fixed** | `renderBuildMarkdown` (`server/index.html:2985`) renders in a frame with `sandbox="allow-forms"` — no scripts at all — through `srcdoc`, so the frame is cross-origin. Proven live: `contentWindow.location` throws `SecurityError`, `contentDocument` throws `TypeError`, `window.__pwned` stayed `undefined`, and no `img`/`script` appeared in the app document |
| **F-41** the panel header claimed "Static render of X" for a file the pane was showing as source | **Fixed** | the header now asks the same `buildKind(file.path)` test the pane uses (`server/index.html:2826`) and reads `Static render of` / `Formatted render of` / `Table of` / `Source of … no visual preview for jsx, so this is the source` — measured per kind in the browser |
| **F-42** byte counts rounded to one decimal, so a 45-byte file read "0.0 KB" | **Fixed** | one `artSize` helper (`server/index.html:3070`) serves the card meta and the old `fileBytes`; measured `0 B / 45 B / 8 B / 1.2 KB / 48 KB`, and `fileBytes` now calls it instead of keeping a second formatter |

**Guard tests retargeted, not silenced.** Four assertions in `server/test/clientScript.test.js` pinned the retired
surfaces — `openProjectSourceWorkspace`, the `.ap-title` legibility rule, the `tab-ask`/`tab-preview` markup, and a
boot-body text scan that tripped on the new Escape handler. They now assert the new contract: `openArtifact` →
`openBuild(item,'preview')`, the ✕ control, both Preview/Code toggles, and the same `--code-fg`-on-chrome rule
re-applied to the surviving text classes (`.art-name`, `.art-meta`, `.wp-title`, `.wp-sub`, `.file-card-name`). A new
guard fails if any retired name returns to the page. The Escape handler moved out of `bootShell` into
`bindPanelChrome` (`server/index.html:2894`) so the "boot must not call selectPane" guard still means what it says:
the listener is registered at boot, but nothing runs it until the user presses a key.

**Verification for this pass.**
- V `npm test` **574 / 574**, 114,238 ms on the final tree (574 / 574 in 113,077 ms at the first mirror);
  `npm run test:core` **237 / 237**, 42,805 ms; `npm run check` clean. All ran on this host against the existing
  `node_modules`; nothing was installed, because `npm ci` deletes the tree first and the npm registry is
  TLS-intercepted here.
- V `cmp server/index.html client/index.html` → identical. `client/sw.js` `SW_VERSION` moved from
  `zearn-v5-brainmerge1` to `zearn-v5-claudepanel1`, because Pages serves `client/` raw and the stamp is the only
  cache invalidation.
- V `git diff --numstat`: the page itself is **477 insertions / 500 deletions — a net −23 lines**, two surfaces
  removed against one card and one panel added; `server/test/clientScript.test.js` is +45/−8 for the retargeted and
  new guards. Whole changeset, including this record: 1,083 / 1,009 across 5 files.
- V Browser automation (browser-use MCP against a local static server) confirmed in the panel: tap-to-open, ✕ close
  with the header tools disabling and the head text stating what is open, reopen, Preview ↔ Code, the per-kind
  readings (html in a static frame, markdown, CSV, and the honest "no visual preview for js" fallback), the file and
  Recent switchers, the deep link `#/workspace?pane=preview&file=…`, Expand/shrink writing `data-wp="wide"` and
  `z_wp_wide`, Escape returning to Ask, and Copy refusing with the browser's own reason.
- V Desktop wide mode was then **measured at desktop width** by loading the page inside a 1100 × 700 frame, whose
  media queries resolve against its own viewport. Before expanding: `#main` is `flex`, the panel is 460 px. After
  `setPanelWide(true)`: `#main`, `#sidebar` and `#pane-split` are all `none`, the panel measures 1032 px, the button
  reads `Shrink` and `z_wp_wide` is `1`. Shrinking restores `flex` and 460 px, and writes `0`.
- V A fresh boot with `z_wp_wide=1` restores the expanded panel — `data-wp="wide"`, label `Shrink`, stored value still
  `1`. An earlier probe seemed to show no restore; that was my own script racing its own `reload()` and reading the new
  document before it had booted. The clean re-test is what is recorded here.
- V The download path was exercised with the anchor click intercepted: `saveTextFile` produced a live `blob:` href with
  `download="zearn-062356.jsx"`, the card button moved `Download → Downloaded`, stayed enabled and restored its title,
  and `saveTextFile('')` refused with "There was no text in this file to save."
- V The phone header was measured at 389 px: `.wp-head` wraps (`flex-wrap: wrap`, 102 px tall), the ☰ control is
  `display:flex`, the tool row sits at 14 px with the title and sub-line wrapped below it at 60 px, Expand is disabled
  with the honest title "The panel already fills this screen", and the file switcher lists both open files.
- V Three guard assertions were added for F-40 to F-42 and each was checked by mutation, failing with the intended
  message: painting markdown with `innerHTML` → *"generated markdown is never painted into this document"*; pinning the
  header verb to `Static render of` → *"a file with no visual reading is called Source, not a static render"*;
  reinstating the one-decimal formatter → *"no byte count rounds to one decimal KB"*. The first mutation round for the
  last two was thrown out because the edits broke the script and only the `new Function` guard failed; the re-run
  applied whole-expression mutations that still parse.
- S Hover-reveal is still a CSSOM reading, not a photograph: the rule `.art-card:hover .art-dl,
  .art-card:focus-within .art-dl` is present and top-level, and the transition reports
  `CSSTransition:opacity:running:0` in an unfocused tab — the same unfocused state is why Copy reported
  `Document is not focused.` instead of writing the clipboard.
- S No screenshot exists for any of the above: the in-app browser refused a visible surface
  (`NATIVE_BROWSER_VIEWPORT_UNAVAILABLE`), so every layout claim in this pass is measured geometry and computed
  style, not an image.

**Honest limits of this pass.**
- The download was proven up to the browser's own handling: the anchor carries a live `blob:` href and the right
  filename, but the click was intercepted, so **the write to the user's disk was not observed**.
- No `file_generated` card was exercised against the live backend; that needs a running server and a provider call,
  so it was not touched. The card it renders is the same `artifactCard` the code-block path was tested with.
- Real-device touch and the on-screen keyboard remain **unverified**. The 389 px header was measured inside a frame,
  not on a handset, and no photograph of any state exists (see the S bullet above).
- A desktop `z_wp_wide=1` is rewritten to `0` when the next visit starts narrower than 700 px, because
  `setPanelWide` re-tests the width and reports the result. So the expanded reading state does not survive a phone
  visit. Self-healing (Expand is one tap away), but not preserved — **reasoned from the code path, not measured.**
- Only the three new F-40 to F-42 guards were mutation-tested. The four retargeted assertions are proven to match the
  shipped page (every anchor grepped in place), not proven to catch every future regression.
- `gh` is still unauthenticated, so the CI run cannot be read directly from here.

**Merge and ship (2026-11-01).** `origin/main` had advanced by four merged pull requests (page-pair
reconciliation, npm audit lockfile fixes, the Autonomous Learning workflow diagnostics, and the Ultron HUD
voice stage). None of them touched `server/index.html`, `client/index.html` or `client/sw.js`, so the merge
was clean and no surface was lost from either side.

The merged tree then failed four `pageSync` assertions for `network.html`, `zearn-console.html`,
`zearn-home.html` and `command-center.html` — on this host only. `git rev-parse HEAD:server/<p>` and
`HEAD:client/<p>` returned **the same blob hash for all four pairs**, so the repository was never out of sync;
`core.autocrlf=true` had converted one side of each pair at checkout (byte 63 held `CR` against `LF`) and
`git diff` after normalising the working copies reported **zero content change**. No commit was needed to fix
it and none was made. Full suite on the merged tree: **589 / 589**, 115,113 ms; `npm run check` clean.

V Pushed `e69cc1a..69559f5` to `origin/main`. Read back after the deploy:
- V `GET /health` → `{"status":"healthy","db":"ok","revision":"69559f5ba6b9c27f93e87b203feee959c1db8812","uptime":20,"node":"v20.20.2"}` — the backend is running this merge commit.
- V `GET https://zearn-frontend.pages.dev/sw.js` → `SW_VERSION = 'zearn-v5-claudepanel1'`; `GET /` → 200,
  296,755 bytes, containing `wp-close`, `codeBlockSpec` (×2), `panelMode` (×8) and `art-dl` (×6). The
  first attempt to read `index.html` returned `308` with a zero-byte body (Pages redirects `/index.html`
  to `/`), which is a probe artifact, not an undeployed page.
- S CI job status is still **not readable directly** (`gh auth status` → "You are not logged into any GitHub
  hosts"). What can be said from the repository: `.github/workflows/deploy.yml` line 158 makes `deploy`
  depend on `[test, client]`, and the `test` job runs `npm run test:core` then `npm test`. Because the
  deployed revision is mine, the test job cannot have failed — that is an inference from the workflow file
  plus the observed health response, not a log reading.
- Not verified: the running page was not opened in a browser after deploy, and no chat turn, project build or
  artifact card was exercised against production.

## MCP audit trail honesty — F-14 (2026-11-01, thirteenth pass)

The oldest open defect claimed two incompatible `mcp_audit_log` definitions. **That half is already gone**:
`grep` over `server/` finds exactly one `CREATE TABLE … mcp_audit_log` (plus `mcp_servers`,
`mcp_permissions`, `mcp_pending_approvals`), one `INSERT` and one `SELECT`, and no migration touches them —
the duplicate died in the earlier merge. What survived is worse in kind: every path that could report the
audit trail's health was written to be unable to fail.

| id | defect | how it was found | fix |
|---|---|---|---|
| F-43 | `setupMCPTables()` swallowed its own DDL error into `console.error` and then logged `✅ MCP tables ready` unconditionally, so a server with no usable database printed a readiness it never had | read `mcpGateway.js:75-76`; `db.js:27-30` returns a **null** pool when `DATABASE_URL` is unset, so `pool.query` throws every time and the old `.catch` ate it | the DDL runs inside `try`, `schemaState.status` becomes `ready` only after it resolves, and the failure is re-thrown so `index.js:617-635`'s existing `Promise.allSettled` handler logs it |
| F-44 | `logAudit()` was `try { INSERT } catch {}` — a lost audit row left no trace in the log, no counter and no response | read `mcpGateway.js:458-466` | the writer now counts `attempted / written / failed`, keeps `lastError`, and prints `[MCP] audit write FAILED … this call left no record` on every loss |
| F-45 | the Tools screen reported **any** audit-read failure as "administrator-only … a permission boundary, not a failure", so a 500 (table missing) and a 503 (admin unconfigured) were both presented as benign | read the pane source; `auth.js:112-123` shows requireAdmin answers 403 **and** 503, and the route 500s on a query failure | `fetchJson` now attaches `err.status`; only 401/403 keeps the boundary wording, everything else renders `could not be answered (HTTP nnn): <reason> … it is not an empty log and not a permission boundary` and takes the `warn` style |
| F-46 | the audit notice sat **after** two early `return`s in the Tools screen, so the common case — a session with no MCP server registered — never stated whether the audit trail worked | rendered the real screen in a browser: with `servers: []` the pane stopped at "No MCP server is registered" and emitted no audit notice at all | the block became `executionAuditNotice(host)`, called right after the registry section and before the servers read |
| — | `toolRegistry.js:24-27` still described `mcp_audit_log` as carrying "disputed siblings" and named F-14 as unresolved | the grep above | the comment now states the actual reason the registry is not persisted: the table records that a tool ran, not what it declares |

`GET /api/mcp/audit` answers `{log, audit:{schema, writer}}`, so the screen reports what the process knows
instead of inferring health from an empty list.

**Verified (measured, not asserted).**
- V New `tests/mcpAuditHonesty.test.js`: **5 / 5** pass against the fixed gateway, in a process with no
  `DATABASE_URL` (so the pool is null and the DDL really does fail).
- V Four mutations, each reverted after checking: restore `catch {}` → fails "an empty catch is how the audit
  trail went silent"; restore the swallowed setup → fails "setup rejected, so the status must say failed" and
  "a rejected setup is recorded as failed"; strip `err.status` from `fetchJson` → fails "fetchJson keeps the
  status code"; restore the unconditional boundary claim → fails "only an authorisation status is called a
  permission boundary". The first attempt at the fourth mutation produced `Unexpected token 'new'` and failed
  four unrelated assertions, so that round was **discarded as invalid evidence** and re-run as whole-expression
  mutations that parse.
- V The inline `.catch` guard was also checked against `git show HEAD:server/mcpGateway.js`: the committed
  original matches the pattern the new assertion rejects, so the assertion is about the old behaviour, not
  about a string I invented.
- V All seven branches rendered in the shipped page (`client/index.html` served on 127.0.0.1, `fetch` stubbed
  per case, `SCREENS.tools()` invoked into a detached host). Row counts and text measured, not paraphrased:
  clean → `all 3 audit write(s) … landed`; 3-of-4 lost → `notice warn` + `left no record`; zero writes →
  `does not prove nothing ran` + `setup reported "unknown"`; setup failed → `"failed" (Cannot read properties
  of null…)`; 403 → boundary wording, `notice`; 500 → `HTTP 500 … not a permission boundary`, `notice warn`;
  503 → same, with its own reason. Each rendered exactly once, at child index 2, **before** the server list.
- V Console after reload: no script errors from the page (only CORS refusals, see limits).
- V Full suite **595 / 595** (75,147 ms), up from 589 by exactly the six new guards; `npm run check` exit 0.
- V `client/index.html` re-mirrored with `cmp` identical; `SW_VERSION` bumped to `zearn-v5-mcpaudit1`.

**Honest limits.**
- S The writer counters never left zero offline: `executeTool` fails at the server lookup before any audit
  write, so `attempted === written + failed` was proven as a **shape** test and the counting itself only by
  source guard plus the mutation above. No test wrote to any database.
- S The live production backend was not queried for its audit state; the seven branches above are stubbed
  responses, chosen to cover the shapes the gateway can return, not observations of Render.
- S Side-effect to disclose: loading the shipped page locally let its own boot code fetch
  `https://zearn-backend.onrender.com/health`, `/api/projects`, `/api/conversations` and
  `/api/mcp/approvals`. Every one was refused by CORS before leaving the browser (`No
  'Access-Control-Allow-Origin'`), no credential was sent and no write was attempted — but the requests were
  made, so this pass is not "production untouched".
- S No screenshot was taken; the browser viewport is still unavailable, so all rendering evidence is DOM text.

**Ship (2026-11-01).** Committed as `9b06681` ("fix: stop the MCP audit trail from reporting a health it
cannot prove"), 9 files, 304 insertions / 49 deletions; the four `core.autocrlf` phantom working-tree entries
were left unstaged because their blob hashes still match `HEAD`. `git fetch` first: `origin/main` held no
incoming commits, so the push was a fast-forward `ebca1f0..9b06681`.

V Read back after the deploy window:
- V `GET /health` → `{"status":"healthy","db":"ok","facts":14843,"revision":"9b06681ad9e187eb6fbd5203fb2099579e71dab8","uptime":62}` — the backend runs this commit (the first poll, ~30 s earlier, still reported
  `69559f5`, so the CI window was observed rather than assumed).
- V `GET https://zearn-frontend.pages.dev/` → 200, 298,597 bytes, containing `executionAuditNotice` (×2),
  `could not be answered`, `err.status=r.status` and `left no record`; `/sw.js` → `SW_VERSION = 'zearn-v5-mcpaudit1'`.
  Two consecutive reads returned byte-identical bodies.
- S CI job status is still not readable from here (`gh` unauthenticated). The deployed revision is this commit,
  so the workflow's `test` job cannot have failed — an inference from `.github/workflows/deploy.yml` plus the
  observed `/health`, not a log reading.
- Not exercised: no MCP tool was executed against production, so the production writer counters were never
  read (the endpoint is admin-gated and no authenticated production call was made). A docs-only follow-up push
  will move `/health`'s revision to a commit that changes no server code.

## The same lie in four more startup logs (2026-11-01, fourteenth pass)

After fixing F-43 the pattern itself was grepped across `server/`, because a defect class is more useful than
one defect. Four more startup functions carried the identical shape — swallow the DDL error into
`console.error`, then print a green line on the next line regardless:

| id | module | the pair that could not fail |
|---|---|---|
| F-47 | `analyticsEngine.js:77-78` | `).catch(e => console.error('[Analytics] Setup:'…))` then `✅ Analytics tables ready` |
| F-48 | `auth.js:56-57` | `).catch(…[Auth] Table setup…)` then `✅ Auth tables ready` |
| F-49 | `networkMonitor.js:90-91` | `).catch(…[Network] Setup…)` then `✅ Network monitor tables ready` |
| F-50 | `securitySystem.js:126-127` | `).catch(…[Security] Table setup…)` then `✅ Security tables ready` |

Each now runs its DDL inside `try`, logs the green line only after it resolves, names the consequence on
failure (`login, sessions and security events cannot be stored`, etc.) and **rethrows**, so the existing
`Promise.allSettled` handler in `index.js:631-635` reports it as it already does for the other setups.
`webCrawler.js`, `memorySystem.js`, `curiosityEngine.js` and `zearnVision.js` were read and were already
honest: they await the DDL directly, so a failure rejects and their ✅ only runs on success.

V New `tests/startupHonesty.test.js`, **3 / 3**, run in a process with no `DATABASE_URL` (so `getPool()` is
  null and `pool.query` throws for real):
- V Test 1 imports and calls all **five** setup functions — analytics, auth, network, security and MCP —
  captures `console.log`, and asserts each one rejects, carries a non-empty reason, and prints **no** ✅ line
  while rejecting. This is behavioural, not a string match: the old code printed its ready line here.
- V Test 2 scans `server/` plus `brain`, `cognition`, `neural`, `scripts`, `test` and `tests` for the
  anti-pattern and asserts the offender list is empty; it also asserts the scan reached more than 40 files
  (it read 100+), so an empty list cannot come from scanning nothing.
- V Test 3 pins the two invariants per module: the setup rethrows, and its DDL string is not closed straight
  into a `.catch(`. The first version of that regex was lazy-but-unbounded and matched an unrelated
  `setImmediate(…).catch(…)` 70 lines later, so it was tightened to require the closing backtick — and then
  checked against `git show HEAD:server/<module>.js`: **4 / 4 of the committed pre-fix sources match the
  guard**, which is what proves the assertion describes the old behaviour rather than a string I invented.
- V Full suite **598 / 598** (68,803 ms) — 595 plus the three above; `npm run check` exit 0. No page changed,
  so `client/` was not re-mirrored and `SW_VERSION` stays `zearn-v5-mcpaudit1`.

**Reported, deliberately not changed.**
- S `setupAuthTables` (`auth.js:34`) has **no caller anywhere** in the repository — the startup list never
  invokes it, so `auth_users` / `auth_sessions` are created by some other path. Wiring it in would add a
  `CREATE TABLE` to production boot, so it is left as a finding for the owner rather than a silent fix.
- S `analyticsEngine.js:105-108` keeps two fire-and-forget `setImmediate(…).catch(() => {})` metric writes.
  No status is claimed from them, so they are outside this defect class and were left alone.
- S No database was contacted. Every rejection observed here is the null-pool `TypeError`, not a real DDL
  failure against Neon/Supabase; on production the DDL succeeds and the ✅ line is then earned. The Render
  startup log for these four modules was not read.

**Ship (2026-11-01).** `c3a8623` ("fix: four more startup logs claimed ready tables they never created"),
6 files, pushed as a fast-forward `5d6188d..c3a8623` after a fetch that showed no incoming commits.
V Read back: `GET /health` → `{"status":"healthy","db":"ok","facts":14843,"revision":"c3a86232b0a35ec8b394fc6547d7fe99f327d5a4","uptime":14}` — the first poll ~30 s earlier still reported `9b06681`. The backend
is running this commit and still answers `db: ok`, so the reworked DDL path succeeds against the real
database rather than only rejecting in tests.
S The Render startup log itself was not read, so the four green lines appearing (or not) on production boot is
still an inference from `/health`, not an observation.
