# ZEARN-AI Current Architecture Audit

**Audit date:** 2026-10-22
**Repository:** `C:\Users\HP\Downloads\files (16)\ZEARN-AI`
**Branch / HEAD:** `main` / `8c8a99f736fb50ca3cf0bf3c72ef5957a11eb8d9` (`feat: allow Qwen3-VL in local vision gateway`)
**Working tree:** one local commit ahead of `origin/main`; pre-existing untracked `server/scripts/` preserved. No application files were changed during this audit.

## Executive summary

ZEARN is a Node.js/Express control-plane and static multi-page browser application, backed by PostgreSQL and optional hosted/local model adapters. There are substantial implemented building blocks for chat, owner-scoped projects/artifacts, bounded code validation, opt-in isolated execution, image analysis, and sourced knowledge retrieval. The repository does **not** establish that every provider credential works, that a generated full-stack project can be built end-to-end in production, that local Qwen vision inference completes, or that the UI and deployed revision are synchronized.

The architecture currently combines several generations of overlapping components: the live chat route calls `callAI` directly; a separate agent router selects one prompt and calls the same router; `orchestrator.js` has its own standalone one-shot pipeline; and `modelRouter.js` contains model scoring/status logic separate from the task/provider path. These are maintenance and observability risks until callers and ownership are consolidated.

## System map

```text
Browser
  ├─ static HTML pages under client/ (chat, vision, admin, etc.)
  └─ separate React/Vite scaffold under client/src/
       │ HTTPS JSON/SSE
       ▼
Express control plane: server/index.js
  ├─ auth, identity, rate limits, routing, orchestration, artifacts
  ├─ aiProviders.js ─ hosted provider APIs / optional local OpenAI-compatible gateway
  ├─ PostgreSQL ─ conversations, projects, tasks, runs, ZIP artifacts, knowledge,
  │                auth, selected memory and vision metadata
  ├─ E2B / Daytona adapters ─ opt-in disposable project checks and previews
  └─ browser-only static preview ─ ephemeral in-process map; no package install/server
       │
       ├─ Render service (render.yaml; health path /health; autoDeploy true)
       └─ Cloudflare Pages configuration for client static assets
```

### Entry points and build/deploy

| Area | Evidence | Finding |
|---|---|---|
| Backend | `server/index.js`, `server/package.json` | ES modules on Node 20; Express owns the API and serves `client/` static files. |
| Main browser UI | `client/*.html`, scripts such as `client/vision-panel.html`, `client/vision-page.js` | Multi-page HTML/JS UI is present alongside the React app. Do not assume a React component change affects deployed static pages. |
| React scaffold | `client/src/`, `client/package.json` | React 18 + Vite + TypeScript build; separate from several production HTML pages. |
| Backend tests | `server/package.json` | Explicit `node --test` allowlist; `npm test`, `npm run check`; no backend coverage script was found. |
| Frontend build | `client/package.json` | `npm run build` runs Vite and `scripts/verify-build.mjs`. |
| Hosting | `render.yaml`, `client/wrangler.toml`, `.github/workflows/deploy.yml` | Render backend health check `/health`, `autoDeploy: true`; CI deploy workflow can deploy on `main` push. These configs do not prove current production revision or provider secrets. |
| Risky convenience script | `server/package.json` | `npm run deploy` runs `fix.cjs`, `git add -A`, commit, and push; do not use for a scoped release without review. |

Existing architecture/progress records were reviewed: `docs/architecture/WORKSPACE_ARCHITECTURE.md`, `docs/architecture/PROJECT_RUNTIME_DECISION.md`, and `docs/ZEARN_{MASTER_GOALS,CURRENT_STATE,DECISIONS,TASKS,PROGRESS,HANDOFF}.md`. This audit is additive; it does not replace those operational records.

## Request-to-result paths

### Chat and model inference

`client` submits to `POST /api/chat/:conversationId` (SSE). `server/index.js` resolves a conversation owner, claims an idempotent chat turn and server-owned history, loads project/RAG/context data, determines task type, calls `callAI`, streams response chunks, optionally performs a second critique call, then handles MCP/document steps and persists turn results. See `server/index.js` around `resolveConversationIdentity`, the chat route, `callAI` at the “AI call with SSE streaming” section, and `server/chatTurnStore.js`.

`server/taskRouter.js` chooses task/provider order and configured model IDs; `server/aiProviders.js` registers adapters only when the corresponding environment configuration is present, sends requests, retries/falls back, records provider attempts and resolved model metadata, and returns offline/error results. `GET /api/providers` exposes a compatibility summary; detailed diagnostics and active provider tests are admin-protected (`server/index.js`, `/api/admin/ai/diagnostics` and `/api/admin/ai/test`). A configured label/model is not a successful inference check.

Other overlapping components: `server/agentRouter.js` keyword-selects a single specialist prompt then calls `callAI`; `server/orchestrator.js` classifies/builds a one-shot prompt and calls `callAI`; `server/modelRouter.js` contains separate legacy scoring and health-stat functions. The main chat route explicitly says the orchestrator is not a pre-step. Consolidation is recommended.

### Projects, generated code, checks, preview and artifacts

Project CRUD/tasks/runs are routed through owner-key-aware modules (`server/projectStore.js`, `taskStore.js`, `projectRunStore.js`, routes registered from `server/index.js`). The project-build handler plans/generates/reviews files, validates manifests/paths, may run a requested check through `runRequestedProjectChecks`, persists a ZIP artifact, optionally produces a constrained static preview, emits explicit execution/preview status, and persists the run checkpoint (`server/index.js` project build flow; `server/projectBuilder.js`; `server/projectRuntimeExecution.js`).

The checks are opt-in and require configured runtime readiness. `server/projectRuntimeSelector.js` supports E2B, Daytona, and a guarded local config, but `server/index.js` currently wires only the E2B and Daytona adapters. The declared monthly budget is a readiness value, not a provider-enforced spending cap. Project runtime tests are mocked; no live sandbox execution/cleanup was established by this audit. Static preview (`server/projectPreview.js`) serves a limited set of dependency-free static files in the browser; it is ephemeral, process-local, and is not a full-stack application runtime.

Artifacts use owner-scoped database storage and download/delete routes (`server/artifactStore.js`, `server/index.js`). This provides a real ZIP retrieval path, but a ZIP existing does not imply build/test success. The response code reports static validation, independent review availability, execution status, preview support, and artifact persistence separately.

### Memory, knowledge and learning

`server/memorySystem.js` defines profile, memory, summary, and episodic tables. Read/write calls are keyed primarily by `session_id`; the chat route passes the resolved conversation owner key into memory context. The schema also has `user_id`, but the inspected memory CRUD queries generally scope by `session_id`, so account/session lifecycle and migration consistency need dedicated cross-user tests before claiming durable account-level memory isolation.

`server/knowledgeLoader.js` imports normalized local JSON knowledge and retrieves relevant entries using optional vector search, otherwise Postgres lexical ranking. `server/curiosityEngine.js` searches external public sources, stores source-validated facts, logs bounded cycles, and has a daily cap. This is retrieval-augmented knowledge accumulation, not training or fine-tuning model weights. At the audit snapshot, supplied Render logs reported 572 knowledge files processed and 12,432 normalized/already-present facts, with zero new insertions in that startup load; logs also showed a curiosity query with no usable HTTPS source, so that cycle learned nothing. Those are historical user-supplied logs, not a fresh production inspection.

### Vision and sensory input

`client/vision-panel.html` captures a still frame from browser webcam, phone camera, screen capture, or user upload after user action. The UI privacy notice says video is not recorded by this page and an image is sent only for analysis. Local OCR/gesture scripts exist (`client/vision-ocr.js`, `client/vision-gesture.js`, `client/vision-page.js`). `POST /api/vision/analyze` requires an active account session, rate limits, validates JPEG/PNG/WebP magic bytes and payload limits (`server/visionSecurity.js`), then routes the image through shared `callAI` (`server/zearnVision.js`). Scan metadata and conversation history have persistence modules.

The legacy direct Hikvision snapshot/probe/test routes deliberately return HTTP 410; accepting arbitrary camera URLs/credentials was disabled as an SSRF/secret risk. No evidence supports continuous camera streaming, cross-frame tracking, phone sensor streaming, or a working authorized RTSP/ONVIF relay. Local vision provider enablement and the model allowlist do not establish model load/inference. Current worktree evidence: Ollama 0.40.6 rejected `llama3.2-vision` (`mllama` not supported); `qwen3-vl:4b` was downloaded and added to an allowlist, but a local smoke request timed out at 180 seconds. Therefore local Qwen vision is **implemented but unverified**, and the observed inference attempt failed by timeout.

### Tool and external integrations

`server/mcpGateway.js` and authenticated owner-scoped `/api/mcp/*` routes support configured server/tool records, permissions, approvals, execution, and admin audit retrieval. `server/webCrawler.js`/web search utilities and analytics/security/network modules provide additional integrations. Presence of a route/tool record does not prove a connected live provider, successful external API, or end-user permission flow; live integrations require separate provider-backed acceptance checks.

## Security posture observed in code

- Production refuses startup without an admin credential; `REQUIRE_LOGIN` can gate `/api` while public auth and health/static delivery remain available (`server/index.js`).
- Conversation/project/artifact endpoints generally resolve an owner key and call owner-scoped storage functions; login/password handlers and tests exist. Admin routes are credential-protected. MFA endpoints explicitly return 501 because delivery is unconfigured.
- CORS is an explicit allowlist, security headers and global/auth/chat/vision/provider-test rate limits are present. Rate buckets are in-memory, so they are not shared across instances. Request logging currently logs method/path, not body, in the inspected middleware.
- Vision rejects oversized/mismatched image content, requires account authentication and disables unsafe direct camera relay routes.
- Local gateway (`server/localModelGateway.js`) binds to loopback, requires a 32-byte key, allows configured model IDs, disallows tools/streaming, bounds request/response size, concurrency, request rate and timeout. It does not create a tunnel. Any external tunnel/access configuration is a separate deployment concern and was not inspected here.
- Generated code must not execute in the Express process. E2B/Daytona are distinct adapters; static preview only runs content in a restricted browser iframe. Live runtime isolation and cleanup remain unverified.
- Dependency risk: `server/package.json` declares `multer` 1.x. Earlier install output reported 13 audit findings (1 low, 6 moderate, 5 high, 1 critical); that output is historical and does not identify current advisories or transitive paths. Run a fresh dependency audit in a separate remediation task before changing dependencies.

## Key source map

| Capability | Source |
|---|---|
| API/auth/startup/chat | `server/index.js`, `server/auth.js`, `server/authUtils.js`, `server/chatTurnStore.js` |
| Providers and task routing | `server/aiProviders.js`, `server/taskRouter.js`, `server/modelRouter.js`, `server/aiDiagnostics.js` |
| Agents/orchestrator | `server/agentRouter.js`, `server/orchestrator.js`, `server/contextEngine.js` |
| Project workflow/runtime | `server/projectBuilder.js`, `projectRuntimeExecution.js`, `projectRuntimeSelector.js`, `e2bProjectRuntime.js`, `daytonaProjectRuntime.js`, `projectRunStore.js`, `projectPreview.js`, `artifactStore.js` |
| Vision | `server/zearnVision.js`, `visionSecurity.js`, `visionChat.js`, `visionResponse.js`, `visionScanStore.js`, `visionConversationStore.js`; `client/vision-panel.html`, `client/vision-page.js`, `client/vision-ocr.js`, `client/vision-gesture.js` |
| Memory/learning | `server/memorySystem.js`, `memoryConsent.js`, `knowledgeLoader.js`, `curiosityEngine.js`, `curiosityPersistence.js`, `learningSafety.js`, `selfAudit.js` |
| External tools/observability | `server/mcpGateway.js`, `webCrawler.js`, `analyticsEngine.js`, `networkMonitor.js`, `securitySystem.js` |
