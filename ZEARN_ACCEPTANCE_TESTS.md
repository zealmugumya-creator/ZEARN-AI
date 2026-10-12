# ZEARN Acceptance Tests and Evidence Matrix

**Updated:** 2026-10-12. Status distinguishes automated/source checks from real provider, device, database, and deployment demonstrations. No row is marked PASS solely because the application builds.

| Workflow | Repeatable acceptance test | Current status | Evidence / gap |
| --- | --- | --- | --- |
| Context-aware chat | Start a saved chat, ask a follow-up referencing prior content, reload, and confirm owner-scoped transcript and answer continuity | PARTIAL | Canonical history/turn helpers and client-script tests exist; user screenshots show message rows. Full deployed reload/replay and multi-account HTTP test remain. |
| Broad learning | Ask “I want to learn everything about finance”; response begins with a curriculum and first lesson, not only a clarification | PARTIAL | New intent/prompt contract regression test passes. A generated response from the configured provider has not yet been evaluated. |
| Persistent memory | Explicitly request “remember …”, verify owner-scoped saved memory; verify ordinary/code-heavy messages are not retained; test correction/deletion | PARTIAL | Consent/persistence unit tests exist. Production DB write, retrieval, correction, deletion UX not demonstrated. |
| File upload and code reading | Upload representative `.js`, `.py`, `.pdf`, `.docx`, image; verify extracted bytes/text, model context, safe error on unsupported/oversized file | PARTIAL | Multipart and extraction helper tests exist; no full browser-to-live-backend round trip. Image OCR/scanned PDF reading not accepted yet. |
| Vision image Q&A | Submit a real image; assert captured bytes and MIME reach a vision-capable provider; response identifies only supported visible evidence; log provider/model | PARTIAL | Mock-compatible-provider test verifies the exact JPEG data URL and response provider; offline/empty outputs remain errors. No live authenticated camera/upload request, model truthfulness evaluation, or UI evidence yet. |
| Gesture recognition | Deny camera; no device; start webcam; show landmarks/label/confidence/latency; switch mode/stop; verify no stale frame and no action without opt-in | PARTIAL | 87/87 prior suite includes mock runtime, missing/stale frame, stabilization, and loop tests. Actual browser/camera/model-load, action permissions, and source-switch device tests remain. |
| Other Vision modes | Security, learning, code OCR, traffic tracking/line crossing, inventory OCR/user-confirmed updates, and deep analysis each process actual supplied input | FAIL / NOT IMPLEMENTED | UI modes and snapshot analysis exist; production-grade per-mode detectors/tracking/OCR and structured evidence are not demonstrated. |
| Provider routing/fallback | With deterministic mock providers, verify capability-aware selection, compatible fallback, provider/model diagnostics, and explicit failure if no vision provider | PARTIAL | Task routing and image payload helper tests exist. Live secrets/model health, cost/latency and fallback are not verified. |
| Agentic coding | From a user spec, create project, edit files, run in isolated sandbox, test/debug/review, produce preview and ZIP with evidence | FAIL / NOT IMPLEMENTED | Existing build generator statically validates and packages source; it does not run generated code or tests in a sandbox. |
| Project/artifact continuity | Save project/tasks/ZIP, reload as same owner; deny cross-owner reads/deletes | PARTIAL | Helpers, migrations and tests exist; production schema and two-account live API verification remain. |
| Curiosity/crawl | A scheduled cycle writes outcome/evidence or actionable error; real search populates/reuses cache and respects TTL | PARTIAL | Persistence helper tests and user Render logs/screenshots exist; current deployed scheduler/database mapping not verified. |
| System self-awareness | Report actual configured provider/runtime/audit state with stale/unknown markers; never claim consciousness or unsupported access | PARTIAL | Operational awareness helper tests; live diagnostics and UI status are not demonstrated. |
| Security/tenancy | Exercise unauthenticated and cross-owner requests across each private route; verify no secret leakage, prompt-injected content cannot authorize tools | PARTIAL | Selected auth/ownership/SSRF/file tests pass; complete HTTP route matrix and adversarial agent tests remain. |
| Deployment/recovery | Record commit SHA, deploy, health check, interrupted-turn recovery, rollback path and visible UI behavior | NOT TESTED | GitHub main has `99e34e9`; Render/Pages deployment, live health, rollback, and visible UI behavior were not verified in this turn. |

## Most recent local checks

**Superseding verification (2026-10-12):** `npm run check` passed; `npm run check:vision` covers the new adapter and test; `npm test` passed **91/91** with serial test concurrency. The mock proves exact image data URL/MIME transport to a local compatible endpoint and that offline/empty provider results are errors, not visual findings. It does not verify an actual provider, camera, or production deployment.

- `cd server; npm run check` — passed after the current learning-intent edit.
- `cd server; npm test` — **88 passed, 0 failed** after the current learning-intent edit; includes the broad-learning prompt contract test.
- This tests intent detection and assembled guidance, not the quality of an actual configured model's answer. Live tests require real credentials/services and must be reported separately.
