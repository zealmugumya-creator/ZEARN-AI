# ZEARN Capability Strengthening Plan

**Audit baseline:** 2026-10-22, local `main` at `8c8a99f736fb50ca3cf0bf3c72ef5957a11eb8d9`, one commit ahead of `origin/main`. This is a prioritized plan, not implementation authorization or deployment approval.

## Priority summary

| Rank | Workstream | Impact | Dependency | Risk | Relative effort |
|---:|---|---|---|---|---|
| 1 | Reliable, explainable model/provider health | Critical | Current provider route map, secret-free live admin probe | Medium (provider cost/data) | M |
| 2 | Project stage evidence and honest completion | Critical | Stage 1 tracing; existing run store | Medium (state migration) | M-L |
| 3 | Sandbox live acceptance and recovery | Critical | Provider account, reviewed limits/template, explicit owner approval | High (untrusted code/cost) | L |
| 4 | Tenant isolation and memory lifecycle | High | DB schema and auth/session map | High (private data) | L |
| 5 | Model/agent/tool consolidation | High | Stable provider contract and tests | Medium | L |
| 6 | Workspace/artifact/preview UX | High | Project stage evidence semantics | Low-Medium | M |
| 7 | Sensory service architecture | High | Consent/retention policy and adapter contracts | High (privacy) | L-XL |
| 8 | Vision/voice reliability | Medium-High | Provider probes and sensory broker | Medium | M-L |
| 9 | External integrations and multi-agent work | Medium-High | Tool policy + execution isolation | High (side effects/conflicts) | L |
| 10 | Benchmarks, skills and optional local model optimization | Medium | Reliable test/evidence framework | Medium | L, iterative |

## Phased work and acceptance criteria

### Stage 1 — Provider connectivity and diagnostics (first implementation task)

**Affected files:** `server/aiProviders.js`, `server/aiDiagnostics.js`, `server/taskRouter.js`, `server/index.js`, provider/diagnostic tests under `server/test/`, and only the relevant admin/client status UI after API semantics are stable.

**Prerequisites:** verify deployed SHA and environment variable *names/presence only* with owner; never display values. Select one low-cost test prompt/provider at a time. Do not expand provider access or spend budget implicitly.

**Acceptance criteria:**

1. API distinguishes provider key/config present from a successful recent test; records `lastTestAt`, task capability, selected/resolved model, latency and sanitized failure category.
2. One provider test cannot leak prompt content, API key, auth header, raw exception URL/query or image data.
3. Mock tests cover none-configured, credential rejection, quota/rate-limit, timeout, model-not-found, text-only model used for vision, fallback success, all-fallback failure and provider cooldown.
4. Admin UI says “configured / untested / healthy / failing / unsupported capability” rather than “active” for a credential-only state.
5. An explicitly approved production probe returns the exact expected sentinel; test is not treated as acceptance for other providers or model capabilities.

**Risk / effort:** medium; M. This should fix the most immediate user symptom and creates reliable evidence for later project/vision work.

### Stage 2 — Project completion state and truthful reporting

**Affected files:** `server/index.js` project build handler, `server/projectRunStore.js`, `server/projectRuntimeExecution.js`, `server/projectBuilder.js`, client project composer/build-result UI, and project run/source/browser acceptance tests.

**Acceptance criteria:** distinct persisted statuses for plan, file generation, review, static validation, runtime provisioning, dependency installation, build, tests, preview, ZIP artifact and deployment. A stage failure cannot mark later stages successful; retry resumes from a safe checkpoint; cancellation persists; errors carry sanitized evidence; output UI labels unsupported preview/build explicitly. ZIP package includes manifest, README, non-placeholder tests and precise run instructions.

**Prerequisites:** Stage 1; no deployment automatically enabled. **Risk / effort:** medium; M-L.

### Stage 3 — Live sandbox proof, recovery and budgets

**Affected files:** `server/e2bProjectRuntime.js`, `server/daytonaProjectRuntime.js`, `server/projectRuntimeSelector.js`, runtime tests, operational admin readiness UI/runbook.

**Acceptance criteria:** one approved harmless project is created in the selected sandbox, runs a fixed test command, records real exit output and runtime ID, proves network policy, then verifies provider-side deletion. Test cancellation, timeout, duplicate requests, retry and backend restart. Provider budget/concurrency limit is enforced or execution remains disabled; per-process config value is not represented as hard billing enforcement. Never fall back into the Express host.

**Prerequisites:** provider spending limit and reviewed account configuration; explicit user approval for live cost/data transfer. **Risk / effort:** high; L.

### Stage 4 — Account/project memory isolation and lifecycle

**Affected files:** `server/memorySystem.js`, `server/memoryConsent.js`, `server/index.js` identity resolution/memory routes, migrations/schema audit, `server/test/memoryAgent.test.js`, new cross-tenant tests.

**Acceptance criteria:** two-account and guest/account transition tests prove no cross-owner profile, summary, memory, vision history, project, or artifact access. Every memory entry has explicit scope/owner and auditable provenance. Owner can inspect/export/delete retained memory; consent defaults and retention are explicit; historical session data migration is safe/idempotent.

**Prerequisites:** map current session and account identity semantics; additive migration and rollback plan. **Risk / effort:** high; L.

### Stage 5 — Agent and tool contract cleanup

**Affected files:** `server/agentRouter.js`, `server/orchestrator.js`, `server/modelRouter.js`, `server/index.js`, `server/mcpGateway.js`, tests.

**Acceptance criteria:** one authoritative task classifier/router path; every specialist has declared provider capabilities and tool permissions; only supported delegation claims are shown. MCP calls use structured outputs, owner/project policy, explicit approval for side effects, bounded results and durable audit; adversarial prompts cannot self-approve or widen permissions. Conflicting agent patches cannot merge without validation.

**Prerequisites:** stable provider diagnostics and project run state. **Risk / effort:** medium; L.

### Stage 6 — Workspace, artifact, preview and mobile UX

**Affected files:** actual served pages under `client/` (not only React scaffold), relevant `client/src` components only when proven in build, Vite entry config, browser acceptance tests.

**Acceptance criteria:** 360px mobile width supports complete input and accessible controls; project views show saved files, downloads, preview limitations, logs, checks and failures in one owner-scoped workspace; expired preview and unsupported dependency/full-stack preview states are visible; all buttons perform real backend actions or are clearly disabled. Desktop and mobile browser smoke tests capture real API outcomes.

**Prerequisites:** Stage 2 state vocabulary. **Risk / effort:** low-medium; M.

### Stage 7 — Permission-controlled sensory adapters

**Affected files:** `server/zearnVision.js`, `server/visionSecurity.js`, client vision pages, new versioned source adapter/broker, tests and privacy documentation.

**Acceptance criteria:** explicit consent and source pairing; timestamp/freshness limits; source capability/health visible; no background recording without active consent; strict retention/delete; adapter disconnect/reconnect; still image first. CCTV remains disabled until authenticated paired relay avoids arbitrary URL/SSRF. Multi-frame tracking requires separate opt-in policy and test suite.

**Prerequisites:** model probes, privacy review and owner policy decisions. **Risk / effort:** high; L-XL.

### Stage 8 — Vision and voice reliability

**Affected files:** `server/aiProviders.js`, `server/zearnVision.js`, `client/vision-panel.html`, OCR/gesture code, voice components, provider and browser tests.

**Acceptance criteria:** supported provider/model combination is proven with sample fixture on target device; model latency and timeout are measured; failure is never rendered as source text or unrelated system information; UI identifies actual model, privacy path (local/hosted), provider and error category; image refusal and identity safety are tested. Voice requires explicit mic permission and visible listening state.

**Prerequisites:** Stage 1 and 7. **Risk / effort:** medium; M-L.

### Stage 9 — Integrations and genuine multi-agent execution

**Affected files:** MCP/tool policy, agent coordinator, persisted run graph, connector UI, tests.

**Acceptance criteria:** user-owned connectors are separately authenticated; tools are typed, scoped, rate limited, audited and approval-gated; delegation has isolated snapshots/branches, bounded deadlines and output schema; all patches receive independent validation. No model can invent a connected account state.

**Prerequisites:** stages 3–5. **Risk / effort:** high; L.

### Stage 10 — Evaluation, reusable skills and local model optimization

**Affected files:** new benchmark fixtures/harness, `server/learningSafety.js`, knowledge/skill stores, provider policy, CI.

**Acceptance criteria:** curate held-out tasks for answer grounding, coding/build success, vision factuality/refusals, tool safety and latency. Track versioned baseline and regressions. Promote a reusable skill only with provenance, human review and statistically meaningful held-out improvement. Benchmark local model latency/quality/RAM on actual hardware. No self-editing production code or unreviewed weight updates.

**Prerequisites:** stable evidence/status contracts and reproducible project/sensory tests. **Risk / effort:** medium; iterative L.

## Release gates

Before any deployment:

1. Explicitly review `git status`, branch, diff, staged list and exact commit; never use `server npm run deploy` as a shortcut.
2. Pass backend tests, syntax checks, frontend build, schema/migration checks and appropriate browser acceptance on target mobile/desktop paths.
3. Run provider probe and runtime proof only if specifically approved; redact all credentials and user data.
4. Confirm current deployed SHA and rollback target; deployment may be automatically triggered by main push, so account for Render/CI settings.
5. Verify health/readiness and a short authenticated functional smoke after rollout; capture result SHA and timestamps.

## Decision register

- **No application changes in this audit.** User approval is needed before implementing stages that change behavior or persist data.
- For live provider/runtime probes, owner must approve provider, task type, model, data sent, and allowed cost ceiling.
- For sensory features, owner must decide consent defaults, retention duration and user/device pairing policy before enabling continuous capture.
- Local model inference currently fails/times out; do not downgrade Ollama or advertise local vision until a supported, measured configuration is selected.
