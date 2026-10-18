# ZEARN prioritized tasks

Updated: 2026-10-18. See the [acceptance matrix](../ZEARN_ENGINEERING_ACCEPTANCE_TESTS.md) for scenario definitions and the [roadmap](../ZEARN_VIBE_ENGINEERING_ROADMAP.md) for stage exit criteria.

## Newest model attempt (2026-10-18)

- Owner chose a stronger/better solution rather than downgrading Ollama. Keep Ollama 0.40.6 and the installed Llama model intact.
- Selected `qwen3-vl:4b` (about 3.3 GB); download was 53% complete at last check. Local vision test is pending.
- Gateway default allowlist and regression test now support exact ID `qwen3-vl:4b`; focused gateway tests 6/6 and full backend tests 233/233 pass, syntax check completed, client build passes.
- Next: finish pull -> run generated synthetic image smoke test -> restart secured gateway without exposing key -> set masked Render `LOCAL_VISION_MODEL` -> synthetic app-level test -> review and push/deploy the verified stage.
- No Render variables, active gateway process, credentials, or production deployment were changed in this attempt.

## Latest model-connectivity state (2026-10-18; supersedes the older model-connectivity bullets below)

The older connectivity checklist later in this file is historical; use this update as the current status and next-action source.

- **Text connection verified live:** ZEARN desktop -> Render `67f44c0` -> token-authenticated Tailscale Funnel -> loopback gateway -> PC Ollama `qwen2.5:7b`; synthetic response `ZEARN_REMOTE_MODEL_OK`, provider metadata `Local (qwen2.5:7b)`. Unauthorized request returned 401; raw Ollama stays private.
- **Next P0:** Test `llama3.2-vision` with a synthetic non-person image. Verify the response/model and unauthorized 401 without reading or printing secrets.
- **Availability risk:** Gateway is an ephemeral hidden Node process; PC sleep/reboot or process exit disconnects ZEARN. Inspect secure startup options; ask before creating persistent startup configuration.
- **Code/deployment distinction:** Render environment save redeployed existing remote `67f44c0`; local changes at `6ac8644` remain uncommitted and were not deployed. Rerun tests/build, review diff, and request approval before push/deploy.

## Model connectivity — active P0

1. **Completed locally:** Reproduced the user's `none configured` state contract; added whitespace-key handling, actionable setup guidance, and required-variable metadata to protected diagnostics. Added regression coverage. See [model connection troubleshooting](../server/MODEL_CONNECTION_TROUBLESHOOTING.md).
2. **Completed locally:** Proved ZEARN → authenticated loopback gateway → real PC Ollama text inference with a synthetic prompt. Gateway uses temporary in-memory auth in the test and remains bound only to loopback.
3. **Blocked on reviewed external setup:** Show owner the Tailscale Funnel setup (Cloudflare is deferred), then configure only after owner-approved installation/login and explicit confirmation of public HTTPS exposure. Keep Ollama 11434 private, gateway token-protected, and store the credential only in Render/local secret settings. No tunnel has been created.
4. **Required after a reviewed deploy:** Use Admin → AI Provider Diagnostics to check live provider presence and make one pinned hosted inference probe only after confirming the selected provider/usage; read the actual Render environment variable names without revealing values. Verify frontend/backend release revisions before deployment.

## P0 — Release evidence and safe live runtime proof

1. Verify exact Render backend and Pages frontend source revisions using a read-only provider source that exposes commit SHA. If unavailable, retain **NOT VERIFIED**; do not trigger a deployment.
2. Review runtime configuration without exposing secret values. Confirm E2B enablement, reviewed template, quota/billing guardrails, and source-transfer notice before any real run.
3. With explicit per-run owner approval for source transfer/provider charges, run one harmless synthetic Vite project in the disposable E2B preview. Capture actual build/readiness/error status and prove stop/expiry cleanup. Keep global execution disabled.
4. Add production-like PostgreSQL integration for run owner isolation, migration verification, restart/lease behavior and recovery, using a disposable test database.

## P1 — Project output quality and verification loop

5. Add a curated project-generation benchmark covering representative web app, document and presentation requests; score acceptance criteria, complete file sets, build/test outcome, responsiveness, and failure messaging. Never fabricate pass status.
6. Expand browser acceptance from synthetic static markup to model-produced projects and screenshot/visual review; keep static preview distinct from dependency-backed runtime.
7. Implement bounded observed-error repair/retest in the isolated runtime only after actual logs are persisted and approvals/resource caps are enforced.

## P2 — Self-sustaining knowledge and secure tools

8. Measure research source availability, evidence relevance, deduplication, persistence and usefulness; never claim new learning when zero new facts were saved.
9. Revisit secure local Ollama connectivity only after choosing a maintained private-network option and reviewing authentication, availability and operations. Cloudflare is deferred; never expose a raw model endpoint.
10. Add MCP wire-protocol support only as a separate interoperability stage with official conformance/security tests; ZEARN's current gateway is not verified as wire-compatible MCP.

Dependencies: runtime/provider configuration precedes live sandbox proof; durable DB integration requires an isolated test DB; deployment verification must be read-only and must not trigger a deploy.

## Current checkpoint (2026-10-18)

- PASS locally: all 232 backend tests, backend syntax checks, and client production build (14 HTML + 10 static/PWA files).
- PASS locally: synthetic-only Ollama vision test with `moondream:latest`; the installed Llama 3.2 vision model fails to load (`mllama` architecture unsupported by this Ollama runner).
- PASS in source, pending local process restart: model allowlist and JSON-only gateway request gate.
- REQUIRED before production vision acceptance: change Render `LOCAL_VISION_MODEL` to `moondream:latest`, redeploy, restart the separately running PC gateway with its secure current secret source, then send one synthetic image through ZEARN and verify the response/provider metadata. Do not log or display the secret.
- Remaining: safely persist the local gateway across sleep/reboot (review startup design and key storage first); run provider-pinned hosted tests only after confirming cost impact; verify deployed backend and frontend revision; resume full project builder quality acceptance.
- Deployment check: commit `6493c25794fbd0a92a84b226f33a26c5d909049b` is at `origin/main`; Render health reports the same revision healthy with DB `ok`; Pages `/admin` serves the updated diagnostics copy.
- Next exact production-vision action: in Render's `zearn-backend` Environment, change the masked `LOCAL_VISION_MODEL` value to `moondream:latest` (do not reveal its value), save/redeploy, and restart the local gateway so its new allowlist is active. Then submit one synthetic icon through ZEARN and check that the response is successful and reports the expected local model. This requires no hosted model call.
- 2026-10-18 PC follow-up: Ollama was started and the local synthetic vision smoke test passed again (HTTP 200, `moondream:latest`); port 11435 returns 401 without auth. Do not stop the currently running gateway until its secret can be safely provided to a replacement process; that old process is not yet enforcing the new code.
- Llama model check: `llama3.2-vision:latest` was already installed; fresh synthetic inference fails with `unknown model architecture: 'mllama'`. Official Ollama maintainer guidance says re-pulling is ineffective and suggests rollback to 0.24.0. Await owner approval before changing Ollama; no duplicate 7.8GB model download needed.
