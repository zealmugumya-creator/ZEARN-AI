# ZEARN current state

Last verified: 2026-10-22. This top checkpoint supersedes older dated status claims later in this historical document. Detailed architecture is in [the engineering audit](audit/ZEARN_CURRENT_ARCHITECTURE.md); current scenario status is in [the acceptance matrix](audit/ZEARN_CAPABILITY_MATRIX.md).

## Latest verified release — generated-project acceptance transparency (2026-10-22)

- Commits `4a7db6333cda1b477860fdc6f78e2691956505f5` and `dfe847118954f7443bfd1c148adc48ae78ac22eb` are pushed; Render `/health` returns latest code revision `dfe8471`, `healthy`, DB `ok`.
- Cloudflare Pages root returns HTTP 200 and serves the new project acceptance status copy.
- Generated project ZIPs now include `ZEARN_ACCEPTANCE.md` with extracted criteria marked `Not verified`, the static checks actually run, optional isolated execution outcome, and explicit pre-release steps. A successful generic test command does not automatically mark all user criteria passed.
- Run completion checkpoint stores acceptance criteria count and honest status (`unverified` or `not_extracted`). Artifact payload includes the same bounded criteria statuses. Added final validation after inserting the report.
- Node package projects now fail static validation if they include tests but omit a non-empty `scripts.test`; the bounded repair prompt calls out that requirement so ZEARN can correct it before packaging.
- A new Chrome acceptance test creates a synthetic project, adds the criteria report, packages/extracts its ZIP, verifies criteria and `not-requested` execution status, then tests the recovered app at desktop and mobile viewports. It passed **1/1**.
- Tests: full backend **252/252 passed** with loopback/browser access; focused project/client suites **35/35**, then **41/41** after the test-command gate; client build verified **14 HTML + 10 PWA/static files**. `git diff --check` and relevant Node syntax checks passed. Test-only commit `b2d1e39` is pushed; Render remains correctly on runtime-code SHA `dfe8471`.
- Read-only PC follow-up (2026-10-22): Ollama is running and `/api/tags` lists Qwen3-VL 4B, Qwen2.5 7B, Moondream, Nomic embeddings, and Llama models. Available RAM was only **841 MiB**, C: free space **1.17 GiB**; gateway port `11435` was not reachable. No model inference, gateway restart, or download was attempted due to resource pressure.
- Not yet tested against a production project-build request: live model generation of criteria, report inclusion in downloaded ZIP, and associated persisted run record. A model request may incur provider charges; sandbox execution is opt-in and may also incur charges.
- Preserve the unrelated untracked `server/scripts/` directory.

## Latest verified production learning cycle (2026-10-22)

- Extractor fix commit `624b6f48fd439f83deb8997a4f3fd78f0a2a0398` is on `origin/main`; Render `/health` reports that exact revision healthy with DB `ok`.
- Before deploy, live knowledge count was 14,617. The startup curiosity cycle after deploy completed in 8,567 ms: 5 HTTPS sources, 3 validated exact-source claims, **3 newly inserted facts**, status `completed_extractive`, and 0 persistence failures. Live count became 14,620, matching the reported +3 delta.
- This verifies one real model-free, source-grounded production learning cycle. It does not prove all cycles succeed or that the model learned weights; ZEARN persisted 3 cited knowledge facts using exact source sentences.
- Backend tests passed **250/250** with loopback/browser access. Existing untracked `server/scripts/` remains untouched.
- Next: continue project-generation quality work with real measured criteria and truthful artifact/build/test outcomes; separately expand extractive research fixtures to more snippet formats while preserving source and injection controls.

## Release and learning telemetry checkpoint (2026-10-22)

- **Verified deployed release:** commit `57daddfbaf80c75878d9cf8ee26fda83474c0b74` is on `origin/main`; Render `/health` reports the same revision healthy. Pages `/admin` returned HTTP 200 with the updated diagnostics copy. This is route/content verification, not a source-revision attestation for Pages.
- **Current local follow-up:** curiosity cycles now capture bounded extraction mode, reported provider label, elapsed milliseconds, source count and validated claims extracted, separately from newly inserted facts. Database insert failures are logged as `persistence_error` or `partial_persistence`, not falsely called completed. `/genesis/status` aggregates source-backed cycles, extracted claims and persistence failures and reports the latest measured cycle. No prompt, provider key, user conversation or raw model response is added by this telemetry change.
- **Schema/release:** runtime startup adds the five columns idempotently; migration `20261022_001_curiosity_cycle_telemetry.sql` is additive. Commit `5f6a7a0903e17cd94dc2c4a764878d7f92819102` is now on `origin/main`; Render `/health` reports that exact revision healthy with DB `ok`. `/genesis/status` returns the new telemetry fields, confirming the live runtime query and schema are usable.
- **Tests:** focused curiosity/learning tests **18/18 passed**; full backend suite with loopback/browser access **249/249 passed**; both changed server modules pass `node --check`; client build passes (14 HTML pages, 10 PWA/static files). A restricted full-suite run had expected loopback/browser failures; the permission-enabled run is the release result.
- **Live learning check (2026-10-22):** post-deploy `/genesis/status` shows latest cycle `model_empty`, extraction mode `extractive`, 5 sources, 0 validated claims, and 0 newly saved facts for that cycle. Reported provider label was `CompatibleLLM`; elapsed 8,422 ms. This is evidence the metrics work, and evidence current research extraction needs improvement—not a learning success. The cumulative curiosity-saved total is 22; that is historical, not this cycle's delta. Overall knowledge fact count was 14,617 at probe time.
- **Extractor fix deployed:** title removal now requires an explicit separator, preserving subject words when snippets start with the same title. Reason-count diagnostics do not retain excerpts. Commit `624b6f48fd439f83deb8997a4f3fd78f0a2a0398` is the live Render revision.
- **Working tree:** both telemetry and extractor stages are committed/deployed; pre-existing untracked `server/scripts/` remains untouched.
- **Still not verified:** repeatable success across topics, real local-model inference and production vision. No production secrets/configurations were inspected or changed.

## MicroDuck transfer and vision-evaluation checkpoint (2026-10-22)

- Reviewed user-provided `F:\microduck-main.zip` and upstream source. MicroDuck's RL policies are sensor-to-action robot controllers trained in a separate MuJoCo/PPO project and exported to ONNX; its detection models are task-specific, not a general VLM. No MicroDuck source/model was copied into ZEARN. See [reuse review](audit/MICRODUCK_REUSE_REVIEW.md).
- Implemented a shared queue gate for model-generated curiosity topics: validates type/length/control characters, deduplicates case-insensitively, caps each response and total queue. This improves boundedness only; it is not model training or proof of knowledge quality.
- Added a local synthetic-vision answer evaluator to the opt-in Ollama smoke check. It measures expected red/circular attributes and flags known absent scene/person claims; regression tests prove pass, missing-detail, unsupported-claim, and empty-output behavior. It is an intentionally narrow keyword heuristic, not general visual-semantic validation.
- **Verification:** focused curiosity/learning tests previously passed **11/11**; full backend suite with loopback permission now passes **246/246, 0 skipped**; `npm run check` passes; benchmark tests pass **4/4**. Local Ollama inference was not run in this session.
- **Still open:** run the benchmark against a real local vision model when PC resource availability can be safely measured; extend it to multiple held-out fixtures and measure latency/model provenance; versioned skill candidate evaluation/promotion is also open. No compatible MicroDuck model reuse demonstrated.
- **Current PC snapshot (read-only, 2026-10-22):** Node reports about **1,793 MiB free RAM / 16,016 MiB total**, system drive has **2.02 GiB free**, and no `ollama` process was found. Do not attempt Qwen3-VL inference or start a local inference service in this state; the CIM query was denied but Node's read-only OS/filesystem query succeeded.

## Current implementation checkpoint (2026-10-22)

- **Git:** branch `main`, local HEAD `8c8a99f` (one commit ahead of `origin/main` at session start). This session has uncommitted changes in provider diagnostics/routing, admin UI and tests. Existing untracked `server/scripts/` and prior untracked audit/architecture/roadmap documents were preserved. No commit, push, production environment change or deployment was performed.
- **Provider diagnostics:** changed provider records now distinguish configured, invalid configuration, not tested, successful inference, authentication/permission failure, unavailable model, timeout, unreachable provider and generic inference failure. Text probes require the sentinel response and pin the selected provider; setup validation reports safe categories only. `client/admin.html` shows these states and fixes a runtime scoping error in diagnostics loading.
- **Privacy routing:** `AI_LOCAL_ONLY=true` (also `1`/`yes`) or per-request `localOnly: true` keeps text and image requests on local inference; hosted fallback and hosted pinned probes are blocked. When local inference is unavailable, ZEARN returns an explicit offline/setup response rather than transmitting the prompt/image to hosted providers.
- **Local gateway:** remains loopback-only, bearer-authenticated, allowlisted, bounded and non-streaming. A new injected-timeout test proves the upstream is aborted and detailed upstream errors are not returned. This verifies source behavior with a mock; it does not assert that a running PC gateway process uses this revision.
- **Verification:** focused provider/model/gateway/vision suite **35/35 passed** with loopback permissions; complete backend `npm test` **238/238 passed**; `npm run check` and `npm run check:ai-diagnostics` passed; client `npm run build` passed and verified 14 HTML entries plus 10 PWA/static files.
- **Local vision:** a fresh synthetic geometric PNG test through Ollama 0.40.8 returned HTTP 200 from `moondream:latest`. A subsequent measured request completed in **6,708 ms** and described a red circular object, but also hallucinated extra scene details; quality is not yet accepted. First cold-load time was not separately instrumented. `qwen3-vl:4b` is installed but was **not run** because the PC had only 388 MiB free physical memory and 2.1 GiB free on C:; avoid a likely system-pressure event.
- **Production vision:** not verified. No Ollama service, gateway process, Render setting, Cloudflare/Tailscale configuration or production service was started, changed or restarted. The live gateway’s active code/configuration remains unverified.
- **Release state:** local code changes are uncommitted and undeployed. Production runtime, provider keys, live hosted calls, current Render/Pages revision and end-to-end PC vision are **NOT TESTED** here.

Next: safely check actual free RAM/disk before running `node test/localVisionSmoke.mjs qwen3-vl:4b`; the previous resource snapshot is stale, and this environment denied the CIM memory query. If resources permit, record semantic benchmark result and latency, comparing with the prior moondream observation. Then review the protected gateway's active process/configuration path. Do not change production settings or deploy until a candidate is acceptable and gateway/app-level inference is verified.

## Repository and architecture

- Branch `main`; release commit `6493c25794fbd0a92a84b226f33a26c5d909049b` is pushed and matches `origin/main`. Render `/health` reports this exact revision healthy; the Pages admin route serves the pushed provider-diagnostic update. Pre-existing untracked `server/scripts/` remains untouched and uncommitted. Git's ownership safeguard required the per-command `safe.directory` option; no global Git config was changed.
- Node 20 / Express backend, PostgreSQL persistence, static HTML client plus a separate React/Vite scaffold, provider adapters, project/task/artifact records, and E2B/Daytona runtime integrations behind explicit gates.
- Existing untracked `server/scripts/` was present before this session and left untouched.

## Model connection checkpoint (2026-10-18)

### Latest local vision model replacement attempt

- Llama 3.2 Vision remains installed but unusable under Ollama 0.40.6; it was not re-pulled and Ollama was not downgraded.
- Qwen3-VL 4B was selected (official Ollama library lists it at about 3.3 GB and current-runtime support). The model pull is in progress; it was at 53% at the last check. PC C: initially reported 5.9 GiB free and system RAM 15.6 GiB.
- Gateway source and regression test now include exact model ID `qwen3-vl:4b` in its default allowlist. Gateway test 6/6 pass, backend suite 233/233 pass, backend syntax check completed, and client build verified 14 HTML/10 PWA-static files.
- Local inference, restart of the currently running secured gateway, Render environment change, production image inference, push and deployment are still **NOT TESTED / NOT DONE**. Preserve the running gateway until its secret can be passed securely without displaying it. Do not claim vision acceptance until synthetic image inference is proven through ZEARN.

- Production Render is configured to try the PC-hosted Ollama model first through a Tailscale Funnel HTTPS route to the local token-authenticated gateway. Four variables were set in Render's secret environment editor: local endpoint, chat model, gateway bearer key, and vision model. The save rebuilt/redeployed existing source revision `67f44c0`; it did not include the local uncommitted code changes described below.
- End-to-end text inference was verified in ZEARN desktop with a harmless synthetic prompt. The app returned exact `ZEARN_REMOTE_MODEL_OK` and visibly identified `Local (qwen2.5:7b)`. The first request took about 50 seconds, consistent with a sleeping free Render instance and local-model inference.
- The public Funnel endpoint returned 401 without its bearer credential and accepted an authorized synthetic request. An authorized gateway call returned synthetic output from local `qwen2.5:7b`. The pre-existing Funnel route to port 3001 was preserved; the model gateway uses a separate route to a loopback-only listener. The raw Ollama port remains private.
- The final credential was rotated after earlier temporary values were accidentally exposed in tool output; prior values were invalidated. The final value is stored only in Render's masked secret setting and active gateway process environment, and is deliberately excluded from repository files and this handoff. Do not copy it into chat, logs, screenshots, or Git.
- The gateway process currently runs on the PC as a hidden Node process, bound to loopback. It is not installed as a Windows service or startup task; reboot, sleep, process exit, or stopped Ollama interrupts inference. Funnel itself is configured in the Tailscale background service. The endpoint is publicly routable, but gateway requests require the bearer key and are rate/concurrency limited.
- `LOCAL_VISION_MODEL=llama3.2-vision` is configured, but production image inference is **NOT TESTED**. No user photo or camera frame was used. Local code changes for actionable diagnostics/whitespace-key handling remain uncommitted and were not included in the Render redeploy.
- Render `/health` returned healthy/version `4.0.0` after redeploy, but did not expose a revision. Provider secrets remain masked and were not inspected. Text routing is verified with a real app inference; this does not certify model quality or vision behavior.

## Verified in this session

- Backend full suite after release-revision and model-configuration changes, with local loopback/browser permissions: **230 passed, 0 failed, 0 skipped**.
- Restricted backend run before model-configuration tests: **211 passed, 13 failed** due to unavailable local HTTP loopback and Chrome exit `2147483651` (`0x80000003`). The loopback-dependent suite passed with required local permissions.
- Synthetic static-project browser acceptance passed in headless Chrome at desktop/mobile viewports. Local model gateway and HTTP route contracts also passed; project-run HTTP test uses a deterministic query double.
- Client tests: **8 passed**. Client production build: **passed**, 14 HTML pages and 10 PWA/static files verified.
- Backend `npm run check`: interrupted after no completion output; **NOT VERIFIED**.

## Not verified / not implied

- Current Pages deployment SHA, production database migration/schema, production auth/owner matrix, live LLM quality, live E2B/Daytona execution or billing, user-generated full-stack readiness, screenshot/human visual review, production vision, and complete requirements acceptance.
- Cloudflare Tunnel setup is deferred by the owner. A Tailscale Funnel route is active for the protected model gateway; its public hostname is intentionally omitted from repository documentation.
- Render environment save redeployed existing remote commit `67f44c0`, not current local uncommitted changes. See [current work log](../ZEARN_ENGINEERING_PROGRESS.md) and [handoff](ZEARN_HANDOFF.md).

## Latest release check (2026-10-18)

- Local vision: generated synthetic icon -> Ollama `moondream:latest` returned HTTP 200 and described the red apple/green leaf drawing. No camera or personal image was used. The installed `llama3.2-vision:latest` returned HTTP 500 because the local Ollama runner could not load its `mllama` architecture; Render still has that old vision model ID set, so production vision remains unverified until its masked `LOCAL_VISION_MODEL` value is changed to `moondream:latest` and the gateway process is restarted/reloaded with the new allowlist.
- AI model defaults: updated Gemini fallback from the retired `gemini-2.0-flash` to `gemini-3.6-flash`; no billable hosted provider request was made. Provider keys were not read or printed.
- Backend `npm test`: **232 passed, 0 failed, 0 skipped** with loopback permission. Backend syntax check passed. Client production build passed and verified 14 HTML pages plus 10 PWA/static files.
- Current source contains a gateway model allowlist and JSON content-type requirement. Those source hardenings only take effect on the PC after the separately running local gateway is restarted; no credential was read to perform that restart.
- Deployment: backend commit `6493c25794fbd0a92a84b226f33a26c5d909049b` is healthy with DB `ok`; public `/admin` returns 200 and includes the updated provider diagnostic copy.
- Production vision remains **NOT TESTED**: the Render setting still selects `llama3.2-vision`, which the installed local runner cannot load. Update the masked setting to `moondream:latest`, then restart the local gateway before the synthetic app-level acceptance.
- Current PC check (2026-10-18): Ollama had been stopped; the installed Ollama service was started for this session and `/api/tags` responded with `qwen2.5:7b`, `moondream:latest`, `nomic-embed-text:latest`, `llama3.2-vision:latest`, and `llama3.2:latest`. A fresh generated-image smoke test against `moondream:latest` returned HTTP 200. Gateway port 11435 is listening on loopback and an unauthenticated request receives 401, but its process predates the new gateway source and has not been restarted.
- Requested Llama 3.2 Vision was already installed (Ollama reports 10.7B, Q4_K_M, `mllama`); a fresh synthetic-image test fails with HTTP 500, `unknown model architecture: 'mllama'`. Ollama's maintainer says recent runner builds do not support this model and re-pulling will not fix it; suggested rollback is Ollama 0.24.0. No model files were removed or re-downloaded. Await owner approval before changing the installed Ollama version.
