# ZEARN-AI Capability Matrix

**Snapshot:** 2026-10-22, local uncommitted changes after HEAD `8c8a99f736fb50ca3cf0bf3c72ef5957a11eb8d9`. “Verified” below means a recorded test or direct runtime observation exists; it does not mean production acceptance. This session's detailed test results are recorded in [current state](../ZEARN_CURRENT_STATE.md).

| Capability | Status | Evidence / boundary |
|---|---|---|
| Static multi-page browser UI | **Implemented but unverified** | HTML/JS pages under `client/`; separate React/Vite app under `client/src/`. Build previously passed; no current mobile/browser end-to-end run in this audit. |
| Chat SSE, server-owned history, idempotency | **Implemented and verified** | `/api/chat/:conversationId`, `chatTurnStore`, history and authorization tests passed in the recorded baseline. Production browser acceptance not repeated. |
| Provider fallback and diagnostics | **Implemented and verified locally** | Diagnostics distinguish configured vs tested inference and actionable failure categories; text probes are pinned and sentinel-checked. 35 focused provider/gateway/vision tests and 238 full backend tests pass. No live production provider was tested. |
| Local-only inference policy | **Implemented and verified locally** | `AI_LOCAL_ONLY=true` and per-request `localOnly` block hosted text/image fallback; tests cover local-unavailable behavior. Not yet deployed or production-configured. |
| Text provider live health in production | **Blocked / unable to inspect** | No Render environment values or provider response inspected in this audit. User-provided screenshot/logs previously showed provider failure; cannot establish present state. |
| Local text inference via Ollama bridge | **Implemented but unverified** | Loopback-only authenticated gateway, allowlist and limits exist; no secure persistent remote bridge connectivity or successful production-to-PC request proven. |
| Local image inference (`qwen3-vl:4b`) | **Not tested in this session** | Historical audit reported a prior 180-second timeout. Model is installed, but this session deferred retest with only 388 MiB free RAM and 2.1 GiB disk space. |
| Local image inference (`moondream:latest`) | **Observed; quality not accepted** | Fresh synthetic geometric PNG returned HTTP 200; measured subsequent inference 6,708 ms. Output identified the central red object but hallucinated extra details. No production gateway/app inference. |
| Synthetic vision quality regression | **Implemented and unit-verified; model run pending** | Opt-in smoke check now scores expected red/circular attributes and flags a small list of known-absent claims; 4 evaluator tests pass. Heuristic fixture check only, not general semantic proof. |
| Llama 3.2 Vision local inference | **Blocked / unable to inspect** | Observed Ollama 0.40.6 error: unsupported `mllama` architecture. No downgrade was applied. |
| Browser image/camera/screen capture | **Partially implemented** | Capture and explicit still-image analysis path exists in `client/vision-panel.html`; requires secure browser context and user permission; no current cross-device browser acceptance. |
| Server vision analysis and scan history | **Implemented but unverified** | Authenticated `/api/vision/analyze`, MIME/size checks, provider route and scan metadata; suite passed, but live image/provider success not verified. |
| Continuous video / cross-frame person or object tracking | **Missing** | Current analyzed path is still-image request/response; no verified streaming/tracking loop. |
| Gesture recognition | **Implemented but unverified** | Browser MediaPipe gesture script and explicit page exist; no device-level acceptance recorded. |
| On-device OCR | **Implemented but unverified** | Vision page can use local OCR for supported Code Vision flow; first-use download/network and language limitations apply. |
| Direct CCTV/RTSP/ONVIF relay | **Missing** | Legacy Hikvision routes return 410; safe paired relay is not implemented. |
| Project planning/generation/review | **Partially implemented** | Project build pipeline persists runs, requires model output, validates files and records review status. Output completeness still depends on model and static heuristics. |
| Generated-project static validation | **Implemented and verified** | Path/manifest/content checks and regression tests; not a compiler or complete semantic test. |
| Execute generated project tests | **Partially implemented** | Opt-in E2B/Daytona adapters and runtime selection; runtime config, budgets, providers and live cleanup are not established by mocked tests. The local option lacks a wired runtime adapter. |
| Dependency installation / arbitrary runtime server | **Partially implemented** | Only in separately selected external sandbox; static preview does not install packages or execute backend. Unsupported projects must be reported as unsupported. |
| Dependency-free static preview | **Implemented and verified** | Owner-bound, expiring, limited in-memory files; tests passed. Process restart loses sessions; no multi-instance shared store. |
| Interactive full-stack preview | **Partially implemented** | E2B preview/runtime path exists in source, but actual project preview service and live end-to-end behavior require external credentials/templates and live acceptance. |
| ZIP artifacts and owner-scoped downloads | **Implemented and verified** | Archive creation and persistent artifact routes/stores have tests; generation is not equivalent to build success. |
| Persistent project/run checkpoints and cancel/resume | **Partially implemented** | PostgreSQL run store, CAS updates, cancellation/pause/resume/retry routes and recovery helpers exist; persistence/recovery tests passed. Live worker resumption after process restart is not established as a complete executor. |
| Account auth/admin auth | **Implemented and verified** | JWT/session validation, admin guards, production startup checks and authorization tests. MFA delivery explicitly unimplemented (501). |
| Owner/tenant isolation | **Partially implemented** | Project/conversation/artifact storage generally uses owner predicates; memory is predominantly keyed by `session_id`, so account lifecycle mapping and all cross-tenant surfaces need adversarial verification. |
| Conversation memory | **Partially implemented** | Profiles, summaries, episodic/user memory and context assembly exist. Consent and persistence behavior exist, but one schema/query family uses owner/session strings with legacy layers; deletion/export lifecycle and robust cross-account tests are not proven. |
| Knowledge retrieval (RAG) | **Implemented but unverified** | PostgreSQL lexical search, optional embeddings, fallback local search; quality/recall benchmark is missing. |
| Continuous learning | **Partially implemented** | Bounded source collection, cited fact extraction, deduplication, persistence, attempt logs and daily cap. Not model training, not guaranteed new facts, source availability can fail. |
| Reusable skill learning/generalized self-improvement | **Missing** | No evidence of a versioned skill evaluation pipeline that automatically demonstrates generalization; uncontrolled self-modification is not present and should not be added. |
| Multi-agent coordination | **Partially implemented** | Specialist prompts and a router exist; `routeToAgents` chooses one agent, while `orchestrator` is a separate one-shot path. No evidence of concurrent delegated agents, conflict resolution, shared worktree ownership or merge verification. |
| MCP tool integrations / approvals | **Partially implemented** | Owner-scoped server/tool/permission/approval routes and audit exist. Live external servers and approval UI end-to-end are not verified here. |
| Web/search research | **Partially implemented** | Search/crawler code and sourced evidence behavior exist; historical Render logs recorded a curiosity search with no usable HTTPS source. Current external source reachability unverified. |
| Admin analytics / provider status | **Partially implemented** | Admin endpoints and UI exist; admin API requires a configured credential. Some platform/resource panels are UI-level or browser telemetry; do not interpret as real host CPU/RAM unless backed by endpoint evidence. |
| Operational logging/health | **Partially implemented** | `/health`, request logs, metrics, provider traces and scheduled jobs; readiness is not equivalent to dependency/provider health. CI health check is a basic HTTP check. |
| Cross-service release correctness | **Blocked / unable to inspect** | Render/Cloudflare/GitHub current deployment SHA and secrets inaccessible in this audit. Git branch is one commit ahead of remote, so current local model-gateway allowlist change is not proven deployed. |

## Verification legend

- **Implemented and verified:** scoped automated test or direct observed execution proves the stated behavior.
- **Implemented but unverified:** implementation exists; no relevant successful execution evidence for this environment.
- **Partially implemented:** meaningful parts exist, but one or more requested end-to-end transitions are absent, gated, or unverified.
- **Missing:** no implementation was located for the stated capability.
- **Blocked / unable to inspect:** depends on inaccessible environment/account/device or a failing/unavailable component.

See `ZEARN_FAILURES_AND_BASELINE.md` for test commands, observed failures, and release limitations.
