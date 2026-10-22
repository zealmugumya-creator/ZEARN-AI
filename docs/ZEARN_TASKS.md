# ZEARN prioritized tasks

Updated: 2026-10-22. The following checkpoint supersedes older connectivity status below; retain those entries as historical context only. See [the capability matrix](audit/ZEARN_CAPABILITY_MATRIX.md) and [strengthening roadmap](roadmap/ZEARN_CAPABILITY_STRENGTHENING_PLAN.md).

## Latest deployed acceptance improvement (2026-10-22)

- **PASS deployed:** acceptance report commit `4a7db6333cda1b477860fdc6f78e2691956505f5` and follow-up test-command gate `dfe847118954f7443bfd1c148adc48ae78ac22eb`; Render reports exact latest code revision healthy with DB `ok`; Pages root HTTP 200 serves updated project-card acceptance text.
- **PASS tests:** backend 252/252; focused project/client suites 35/35 then 41/41; client build 14 HTML + 10 PWA/static files.
- Generated projects now contain `ZEARN_ACCEPTANCE.md`; criteria stay explicitly unverified, independently of static checks or generic test status. This improves transparency, not the substantive quality of generated software by itself.
- Node app generation now requires an actual `scripts.test` command whenever a Node package and test files are present; missing command is a repairable validation failure.
- **PASS synthetic ZIP/browser acceptance:** `b2d1e39` adds a Chrome test that verifies the criteria report survives ZIP round-trip and project preview works at desktop/mobile sizes. Test-only change; Render correctly remains on code SHA `dfe8471`.
- PC resource check: Ollama is running with the expected local models, but only 841 MiB RAM and 1.17 GiB free C: were available; secure gateway port 11435 is offline. Do not load a vision/large chat model or start the gateway under this resource snapshot.
- **Next exact action:** one harmless end-to-end project-build acceptance using configured model, without sandbox execution unless cost/opt-in is confirmed. Verify the generated brief has concrete criteria, ZIP contains and validates the checklist, artifact event displays accurate status, and the owner-scoped completed-run checkpoint matches. If model use would incur a material unexpected cost, stop before sending the request.
- Then benchmark several representative requests (small static app, authenticated API, presentation) against required files, criteria coverage, test/build status, preview behavior and iteration/edit support; record failures rather than imply pass. Keep untracked `server/scripts/` unchanged.

## Latest production acceptance (2026-10-22)

- **PASS live learning cycle:** deployed extractor fix `624b6f48fd439f83deb8997a4f3fd78f0a2a0398`, health and DB both healthy. A bounded startup curiosity cycle used 5 sources, extracted 3 validated claims, inserted 3 new facts and raised knowledge count 14,617 → 14,620; 8,567 ms; 0 persistence failures.
- **PASS regression:** full backend suite 250/250 with loopback/browser access. Explicit evidence rejection and title-prefix fixtures remain covered.
- **Next priority:** project-generation acceptance benchmark against representative requests, scoring declared criteria, required files, honest build/test status and preview behavior. Follow with safe bounded repair only when real failing logs are persisted and execution caps are enforced.
- Continue broader evidence-set coverage for research extraction; one successful cycle is not a claim of consistent self-learning.

## Newest stage (2026-10-22)

- **PASS deployed:** `5f6a7a0903e17cd94dc2c4a764878d7f92819102`; Render `/health` matches, DB is `ok`, and `/genesis/status` returns the new live telemetry. Pages `/admin` prior route/content check returned HTTP 200.
- **Learning outcome:** post-deploy cycle had 5 sources, zero validated claims and zero new facts (`model_empty`, extractive fallback, 8,422 ms). Overall cumulative curiosity facts = 22; do not mistake that historical count for this run's progress.
- **PASS locally:** focused tests 18/18; full backend suite 249/249 with loopback/browser access; changed server syntax; client build (14 HTML/10 PWA-static files).
- **Local P0 fix, pending deploy:** search snippets starting with their result title no longer lose those same leading subject words; title stripping requires an explicit separator. Added reason-count-only diagnostics and realistic fixtures. Full suite 250/250 passed with loopback/browser access.
- **Next acceptance:** commit/push/deploy the extractor fix and observe one bounded live cycle. A supported grounded claim must be added once; irrelevant/instruction-like evidence remains rejected; DB write failures remain explicit. Require actual knowledge count delta >0 before calling this a learning success.
- **NOT TESTED:** repeatable live learning quality, local vision inference and production vision quality. Existing untracked `server/scripts/` must remain untouched.

## Current priority checkpoint (2026-10-22)

- **PASS locally:** truthful provider states, admin UI rendering, pinned sentinel-based text tests, local-only text/image policy, and local gateway timeout cancellation are implemented and covered by regression tests.
- **PASS:** complete backend suite 246/246, backend syntax and vision checks, and client production build (14 HTML pages, 10 PWA/static files).
- **PARTIAL local vision:** fresh synthetic `moondream:latest` request returned HTTP 200; measured follow-up inference 6,708 ms, but output hallucinated scene details. First-load duration not isolated. Qwen is installed but intentionally not tested with only 388 MiB free physical RAM / 2.1 GiB free disk.
- **NOT TESTED:** production settings, remote model gateway, deployed revision, hosted provider probes, Render/Pages behavior. No secrets were inspected, and no production setting changed.
- **New local vision evaluation:** `server/visionBenchmark.js` checks the generated icon response for expected red/circular terms and known unsupported people/scene claims. Four deterministic tests pass. This is a keyword-based smoke-quality signal only, not proof of general vision accuracy.
- **Next P0:** after freeing memory/disk and starting the local model service intentionally, run `node test/localVisionSmoke.mjs qwen3-vl:4b` only if resources permit. Current read-only snapshot: 1,793 MiB free RAM, 2.02 GiB free disk, and no Ollama process. Record semantic result, actual model and latency; compare to historical moondream observation. Require approval before any process or production change.
- **Next P1:** run admin/browser acceptance to confirm the newly rendered diagnostic states against an authorized backend; do not infer deployed UI from local build success.
- **Next P2:** resume project generation quality work with a model-backed, criteria-scored benchmark and truthful artifact/build/test state reporting.

No push or deployment is authorized by this checkpoint.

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
# MicroDuck-inspired learning/vision follow-up (2026-10-22)

- [x] Review MicroDuck license, architecture, policy/sensor docs, simulator pattern and open-issue snapshot; record applicability and non-applicability in `docs/audit/MICRODUCK_REUSE_REVIEW.md`.
- [x] Bound and deduplicate model-generated curiosity topics; add regression tests.
- [ ] Add a held-out vision fixture/evaluation set with grounded claims, forbidden-claim/refusal checks, measured latency and model provenance; run only when local resource pressure permits.
- [ ] Design a versioned reusable-skill candidate lifecycle: evidence/provenance, isolated evaluation, regression comparison, and human promotion. Do not automatically mutate live code/weights.
- [ ] Reassess task-specific ONNX detector reuse only if ZEARN adds the exact detection task; do not label it a general vision model.
