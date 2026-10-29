# ZEARN-AI Failures and Verification Baseline

## 2026-10-22 synthetic-vision evaluator update

Added a local-only keyword evaluator for a generated red-circle PNG and four regression tests. The full backend suite now passes **246/246** and `npm run check` passes. This only checks a small known fixture; the actual local model run and its semantic result remain **NOT TESTED** in this update. A read-only Node check observed 1,793 MiB free RAM, 2.02 GiB free on C:, and no Ollama process; do not start inference until resources are freed. See [progress](../ZEARN_PROGRESS.md) and [current state](../ZEARN_CURRENT_STATE.md).

## Follow-up implementation checkpoint (2026-10-22)

The audit baseline below remains a historical snapshot. This follow-up made local, uncommitted implementation changes; see [current state](../ZEARN_CURRENT_STATE.md) and [progress log](../ZEARN_PROGRESS.md) for the authoritative updated status.

- Focused provider/config/local-auth/gateway/vision tests: **35 passed, 0 failed** with local loopback permission.
- Full backend suite: **238 passed, 0 failed, 0 skipped** with loopback permission. Backend syntax checks passed. Client production build passed (14 HTML and 10 PWA/static files verified).
- Added accurate provider diagnostic states and configuration validation; admin UI separates configuration from successful inference and fixes the diagnostics loader. Added `AI_LOCAL_ONLY` policy and gateway timeout abort/sanitization tests.
- Ollama client is installed (0.40.8) but the daemon/API was unavailable during the read-only check. No local vision inference was run in this follow-up; previous moondream/Qwen observations are historical, not fresh acceptance.
- No production settings, credentials, running gateway, or hosted providers were accessed or changed; no push/deploy was attempted.

**Audit date:** 2026-10-22
**Repository:** `C:\Users\HP\Downloads\files (16)\ZEARN-AI`
**Branch:** `main`
**HEAD:** `8c8a99f736fb50ca3cf0bf3c72ef5957a11eb8d9`
**Remote relation:** one local commit ahead of `origin/main` when inspected. Pre-existing untracked `server/scripts/` was left intact.

## Executive findings

1. The exact historical text and runtime configuration behind `none configured` cannot be recovered from a screenshot alone. Code evidence shows that provider adapters are registered from environment configuration at process startup/request time; no configured adapter or no working inference call can produce an offline result. Current Render secrets were not inspected, so missing key, stale deployment, wrong model, provider failure, and runtime mismatch remain distinct hypotheses.
2. The local vision bridge has a verified loopback-only/authenticated design in code, but local model inference is not accepted: Ollama rejects Llama 3.2 Vision on the installed version; Qwen3-VL downloaded, yet the smoke request timed out at 180 seconds. The timeout is a failure, not a successful connection.
3. Project generation, ZIP persistence, static validation, opt-in sandbox test dispatch and preview status are separate stages. A ZIP or “static checks passed” does not mean dependencies installed or project built. E2B/Daytona adapters have mocked tests; no live sandbox test/cleanup proof is in the evidence.
4. Memory tables and user-facing learning loops exist, but “self-sustaining” must not be interpreted as autonomous model training. Curiosity saves sourced facts to retrieval storage; the startup log reported zero new insertions because facts were already present. Account-level memory isolation requires more evidence than the current session-keyed queries provide.
5. CI/deployment configuration is not a release proof. Render is configured for auto-deploy and the workflow can deploy on main push. The local HEAD is ahead of origin, and no Cloudflare/Render deployed SHA or live health was inspected. Do not claim deployment.

## Baseline and test evidence

### Git and repository state

| Check | Result |
|---|---|
| Path | `C:\Users\HP\Downloads\files (16)\ZEARN-AI` |
| Branch | `main` |
| HEAD | `8c8a99f736fb50ca3cf0bf3c72ef5957a11eb8d9` |
| Relation | one local commit ahead of `origin/main` |
| Working tree | `?? server/scripts/` (pre-existing, preserved); no other uncommitted changes reported |
| New files in this audit | audit documentation only |

Git initially refused to inspect due to Windows “dubious ownership”; status/log were then read with a command-scoped `safe.directory` option. No global Git config was changed.

### Recorded safe checks

The current branch work session recorded these actual results immediately before this audit request:

| Command/check | Result | Does not prove |
|---|---|---|
| `cd server; npm test` | 233 tests passed, 0 failed (complete script allowlist in `server/package.json`) | live API keys, production database policy, provider calls, or deployed behavior |
| `cd server; npm run check` | passed JavaScript syntax checks for listed backend, vision and test files | UI correctness, provider inference or sandbox execution |
| `cd client; npm run build` | passed Vite build and static output verification (14 HTML entries, 10 PWA/static checks as recorded in the preceding session) | mobile browser acceptance or Cloudflare deployment |
| `node test/localVisionSmoke.mjs qwen3-vl:4b` | timed out after its 180-second limit | working Qwen inference |
| Local provider observation | Ollama 0.40.6 failed to load `llama3.2-vision` with unsupported `mllama` architecture | no inference failure in a compatible runtime/model combination |

No new tests/builds were run after the audit-only boundary began. The package scripts were inspected. No coverage script/report was located in the repository files examined. `server/package.json` includes an explicit test file list and `npm run check`; `client/package.json` includes `npm run build`. The CI workflow `.github/workflows/deploy.yml` runs schema/import/syntax/health steps but does not invoke the full Node test suite or frontend build in its shown test job.

## Model failure analysis

### Verified code path

- `server/index.js` selects `taskType`, assembles context and invokes `callAI` for the answer; it may make a second call for critique/review (`server/index.js`, chat route and call/critique section).
- `server/taskRouter.js` picks task-specific provider order and model IDs from environment settings.
- `server/aiProviders.js` constructs text and image-capable adapters only when their corresponding credentials/URLs/model settings are present; it tries configured providers and records sanitized provider error categories/model resolution.
- `/api/providers` reports configured/status values, while `/api/admin/ai/diagnostics` and `/api/admin/ai/test` require administrator authorization (`server/index.js`). Configuration/status fields alone are not a fresh end-to-end inference probe.
- Image requests use a separate capability-filtered chain; text-only adapters are not intended to receive image payloads. The user-facing screenshot that lists a text-only provider as attempted indicates either a fallback/error-reporting mismatch or deployed-version behavior; this audit does not have current production traces to prove which.

### Root-cause assessment

| Candidate | Assessment | Confidence |
|---|---|---|
| Missing/unavailable provider configuration in the deployed process | Plausible; code produces “none configured” when no eligible adapters register. Render secret values are inaccessible/not inspected. | Medium for code mechanism; low for current production cause |
| Key invalid, exhausted, restricted, or provider unavailable | Possible; requires safe admin test and provider error category in the live deployment. | Low; not currently inspectable |
| Configured model absent or not vision-capable | Possible; model is task/provider specific, and local Ollama demonstrably rejected one architecture. | Medium local; low hosted |
| Deployment running an older SHA | Possible; local main is ahead of origin, and production SHA was not inspected. | Medium as release gap, not proven cause |
| Frontend/backend status mismatch | Possible; UI compatibility summaries differ from admin diagnostic detail; no live browser/devtools capture was made in this audit. | Low |
| Error handling hides useful diagnostics | Partly mitigated by provider attempt trace and admin test endpoint; end-user error still points generally to environment/model checks. Need verify every failure branch and status UI against deployed code. | Medium |

**First model task recommendation:** build an operator-facing, secret-free provider probe contract: report configured, recent call result, task capability, selected model, resolved model, latency, and sanitized failure category as distinct fields; test each provider/task contract with mocks and one explicitly approved, low-cost live probe. Add a Vision browser smoke case and display a clear “configured vs tested” distinction. Do not enable more providers just because keys are present.

## Other failures / gaps evidenced

- Full-stack generated projects do not receive the same preview as static HTML. `projectPreview.js` explicitly rejects dependency-bearing manifests and serves only bounded static file types; execution requires separate opt-in and runtime readiness.
- E2B and Daytona adapter unit tests use mock boundaries; actual credentials/templates, provider spend caps, package installation behavior, egress and teardown are not established by those tests.
- The runtime readiness `monthlyBudgetUsd` value is not a metered hard cap. Provider-side spend limits are separately necessary.
- In-memory rate limit buckets and static preview sessions are process-local; scaling to multiple instances changes behavior, and a restart clears preview sessions.
- Memory schema and CRUD predominantly use `session_id` while storing `user_id` as an additional field. Verify migration from browser guest session to signed-in account and verify owner changes cannot retrieve the former user’s data.
- Direct Hikvision routes intentionally return 410; no paired relay is implemented. This is safe fail-closed behavior, but the UI should not imply CCTV is connected.
- `/api/auth/mfa/send` and `/api/auth/mfa/verify` return 501 by design; MFA delivery is not configured.
- `server/package.json` includes a `deploy` script that stages all files and pushes `main`. It is an unsafe shortcut for audited release because it can sweep untracked files into a commit.
- `render.yaml` sets `autoDeploy: true`, and `.github/workflows/deploy.yml` contains a push-to-main deployment path. Release policy should reconcile this with the owner’s desire for explicit, verified stages.

## Security and production release risks

### Higher-priority

1. **Tenant/data lifecycle:** exercise every project, artifact, memory, conversation, MCP and vision history query with two authenticated accounts and guest sessions; include deletion/export semantics.
2. **Prompt/tool trust boundary:** the chat route can process model-emitted MCP tool call syntax after streaming text; confirm all tool parsing is structured, permission enforced, and approvals occur before side effects. Test malicious output and denial paths.
3. **Generated-code boundary:** keep generated code out of backend process. Require live proofs for sandbox egress restrictions, secrets absence, bounded CPU/disk/wall time, cleanup, and cancellation.
4. **Local bridge exposure:** gateway code is loopback-only, but any tunnel must be independently authenticated, least-privilege, revocable, and never expose Ollama directly. This audit did not inspect machine tunnel state or Render bridge secrets.
5. **Dependency exposure:** old Multer 1.x declaration and historical npm audit output justify a fresh, non-mutating audit before an isolated dependency-remediation task.

### Medium-priority

- Rate limit storage is in-memory; proxy/IP correctness and multiple service replicas need validation.
- `REQUIRE_LOGIN` defaults and CORS allowlist behavior must be validated against actual deployment configuration, not assumed from `render.yaml` alone.
- Error logging must remain secret-free across provider SDK exceptions, URLs, image upload failures, MCP tool results and generated file content.
- Admin user experience must explain token sourcing and provide no secret input telemetry; screenshot evidence of masked values is not sufficient to prove secret safety.

## Release decision

**Status: NOT READY FOR A NEW DEPLOYMENT based on this audit.** This is not a claim that production is down. It means the local commit is ahead of origin, local vision inference failed/timed out, live provider/sandbox acceptance and deployed SHA are unverified, and a complete browser smoke pass was not performed. The next release should wait for the explicit gates in `ZEARN_CAPABILITY_STRENGTHENING_PLAN.md`.
