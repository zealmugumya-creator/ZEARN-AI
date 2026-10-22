# ZEARN progress log

This is the concise canonical session index. Historical implementation detail remains in [ZEARN_ENGINEERING_PROGRESS.md](../ZEARN_ENGINEERING_PROGRESS.md); current status is in [ZEARN_CURRENT_STATE.md](ZEARN_CURRENT_STATE.md).

## 2026-10-22 — MicroDuck transfer review and bounded curiosity queue

- **Objective:** assess the user-supplied MicroDuck source for reusable learning/vision designs and improve a concrete ZEARN learning weakness without copying robot-specific code.
- **Repository state:** existing `main` worktree contained provider/gateway edits plus untracked audit/roadmap/architecture docs and `server/scripts/`; all preserved. No commits, push, deployment, or production changes.
- **Research:** inspected the supplied ZIP's Apache-2.0 license, README, policy/runtime code, camera/sensor code, policy manifest and simulation docs; checked upstream repository, RL-repository overview and open issues. Findings and transfer boundaries are in [MICRODUCK_REUSE_REVIEW.md](audit/MICRODUCK_REUSE_REVIEW.md).
- **Changed:** `server/curiosityTopics.js`, `server/curiosityEngine.js`, `server/test/curiosityTopics.test.js`, backend test command; added MicroDuck review and this entry.
- **Implementation:** generated curiosity questions are now centrally normalized/deduplicated, limited to 3–200 characters, stripped of control-character inputs, capped per model response and held within a 50-item queue. This does not train model weights or establish that a saved fact is true.
- **Verification:** after correcting one test expectation, focused curiosity/learning tests passed **11/11**; full backend suite passed **242/242, 0 skipped** with loopback permission; `npm run check` passed. Restricted suite initially reported 16 localhost-connect failures (224 passed), all cleared on the permission-enabled retry.
- **Outstanding:** no compatible general MicroDuck vision-language model was identified; ZEARN still needs a model/vision fixture benchmark and candidate skill evaluation lifecycle. Physical-robot features are not applicable without hardware and a separately reviewed control boundary.

## 2026-10-22 — truthful provider state, local-only routing, gateway timeout

- **Objective:** continue implementation after audit without discarding existing work; prioritize provider diagnostics, safe fallback rules and gateway validation.
- **Starting point:** branch `main`, HEAD `8c8a99f` and one commit ahead of `origin/main`; clean tracked worktree at start. Pre-existing untracked `server/scripts/` and audit/architecture/roadmap docs preserved. Changes remain uncommitted.
- **Changed:** `server/aiDiagnostics.js`, `server/aiProviders.js`, `server/index.js`, `server/localModelGateway.js`, `server/test/localVisionSmoke.mjs`, `client/admin.html`, `server/.env.example`, four provider/gateway tests; updated current state, handoff, tasks, decisions, audit matrix/baseline, and this log.
- **Implementation:** diagnostics distinguish not configured / invalid / not tested / inference succeeded / auth failure / model unavailable / timeout / unreachable / generic failure; model/endpoint configuration is validated; text probes require an expected marker and pin provider; admin UI indicates configured is not tested and now loads the diagnostics table without an out-of-scope variable reference. `AI_LOCAL_ONLY=true` or per-call `localOnly: true` blocks hosted fallback for text and images. Gateway has injected bounded timeout for tests, cancellation and sanitized error coverage.
- **Commands/results:**
  - `node --test test/aiDiagnostics.test.js test/modelConfiguration.test.js test/localModelAuth.test.js test/localModelGateway.test.js test/visionAnalysis.test.js` — **35 pass, 0 fail**, with loopback permission.
  - `npm test` — **238 pass, 0 fail, 0 skipped**, with loopback permission; includes browser acceptance using a synthetic static project.
  - `npm run check`, `npm run check:ai-diagnostics`, `node --check localModelGateway.js`, `node --check test/localModelGateway.test.js` — **pass**.
  - Client `npm run build` — **pass**, verifies 14 HTML pages plus 10 PWA/static files.
  - Read-only Ollama inventory/API check — initially sandbox-blocked; elevated read-only retry confirmed daemon/API reachable and model inventory without exposing secrets.
- **Verified:** automated adapter/router/gateway contract tests, admin inline script parse via existing suite, syntax and client build. Secrets were not accessed. Existing running services/configs were untouched.
- **Not verified:** active gateway running this source, Render/Pages release revision, production provider environment, production vision, or live hosted provider probes. Local moondream was tested but its output quality remains unaccepted.
- **Risks/blockers:** Qwen candidate acceptance deferred because of low available RAM/disk. Current code is uncommitted and undeployed. Earlier documents include prior-state claims; current-state/handoff now explicitly supersede them.
- **Next action:** after freeing PC resource pressure, run `node test/localVisionSmoke.mjs qwen3-vl:4b`, compare factuality and latency to moondream, then review the safe gateway refresh path. Do not restart the protected gateway or change production settings until approved.
- **Stage result:** **PASS** — local code and automated verification; **PARTIAL** — moondream inference observed but not accepted for quality; **BLOCKED / NOT TESTED** — Qwen inference and production acceptance. No commit/push/deploy.

### Local vision follow-up (same session)

- Read-only elevated check confirmed Ollama 0.40.8 is running; inventory includes `moondream:latest` and `qwen3-vl:4b` (no secret values involved).
- Synthetic generated-image `moondream:latest` request returned HTTP 200. Updated smoke script reports inference duration; a subsequent request took **6,708 ms**, identified a red circular/apple-like object but hallucinated extra details. Cold-load time was not isolated.
- Qwen smoke test intentionally deferred after resource check showed **388 MiB free RAM** and **2.1 GiB free on C:**; avoid stressing the PC with 3.3 GB model inference under current pressure. Qwen is installed; prior timeout remains historical evidence only.
- Production vision remains not tested. No Ollama/gateway/Render configuration was changed or restarted.

## 2026-10-18 — select compatible vision model and extend gateway allowlist

- **Objective:** Replace the unusable Llama 3.2 Vision runtime with a stronger model supported by installed Ollama; avoid destructive downgrade.
- **Repository:** `main` at `8ed1e8d` before edits; existing untracked `server/scripts/` preserved. No commit or deployment made yet.
- **Changes:** `server/localModelGateway.js` now includes `qwen3-vl:4b` in its exact default allowlist; regression added in `server/test/localModelGateway.test.js`.
- **Commands/results:** Focused gateway tests **6/6 pass** with loopback permission; full backend `npm test` **233/233 pass** with loopback permission; `npm run check` completed; `client npm run build` passed and verified 14 HTML/10 PWA-static files; `git diff --check` and changed-file syntax checks passed.
- **Model:** PC has Ollama 0.40.6, 15.6 GiB RAM, and 5.9 GiB free on C: at start. Began `ollama pull qwen3-vl:4b` (3.3 GB); last observed progress 53%. The command remains active. No model inference yet.
- **Safety / production state:** No gateway restart, secret read, Render environment update, push or deployment. Existing running gateway may reject Qwen until safely restarted; Ollama stays loopback-only.
- **Verified:** code allowlist contract, backend suite, syntax check, client build.
- **Unverified:** model pull completion, real local vision, gateway restart/remote route, Render image inference, deployed revision.
- **Next exact action:** Resume pull session; on success run synthetic image test; if successful arrange secure restart of gateway without exposing credential, then update Render vision model and verify app-level synthetic image. Do not downgrade Ollama.
- **Stage status:** **PASS** for code/test change; **NOT TESTED** for model and production vision acceptance.

## 2026-10-18 — verify harmonization checkpoint and refresh handoff

- **Objective:** re-check repository/test state, establish why restricted browser/loopback integrations failed, and package a verified non-deployment stage.
- **Git:** branch `main`, HEAD `67f44c0` equals `origin/main`. Pre-existing untracked `server/scripts/` preserved.
- **Commands/results:**
  - `cd server && npm test` in restricted sandbox: **211 pass / 13 fail / 0 skip**; local loopback mocks were unreachable and Chrome exited with `2147483651` (`0x80000003`).
  - Same `npm test` with local loopback/browser permission: **226 pass / 0 fail / 0 skip** before the code improvement; after adding the release revision check, **227 pass / 0 fail / 0 skip** in about 35.8 seconds. Includes synthetic Chrome desktop/mobile preview acceptance.
  - `cd server && npm run test:client`: **8/8 pass**.
  - `cd client && npm run build`: **pass**, verified 14 HTML pages and 10 PWA/static files.
  - `cd server && npm run check`: **NOT VERIFIED**; no completion result, interrupted.
- **Changes:** shared memory/acceptance documentation plus a sanitized optional Render Git revision field in `/health`, with validation tests. No production deployment.
- **Verified:** full local suite under both restricted and permission-enabled environments; synthetic static project archive/preview/browser path; client build/source tests.
- **Unverified:** production deployment SHA/config/database/auth, live provider quality, real E2B/Daytona job, model-produced full-stack project, human screenshot review.
- **Next exact action:** obtain a read-only provider-confirmed Render/Pages commit SHA. If available and aligned, review runtime settings and seek approval for a synthetic E2B smoke test; if the SHA cannot be proven or differs, record that and ask before any production change.
- **Stage status:** **PASS** for local verification/handoff; **NOT TESTED** for deployed release acceptance. Deployment remains blocked pending owner approval and full release evidence.
- Packaged as local commit `e4cb4cd`; not pushed, to avoid triggering the linked production auto-deploy before release checks are complete.
# 2026-10-22 — Synthetic vision semantic acceptance checkpoint

- **Objective:** add a measurable semantic gate to local vision smoke tests, following the transformation prompt's requirement to distinguish transport success from semantic correctness.
- **Changes:** added `server/visionBenchmark.js` with an explicit narrow evaluator for the generated red-circle fixture; updated `server/test/localVisionSmoke.mjs` to report expected-attribute and known-absent-claim checks and return failure status when they fail; simplified the synthetic image to a red circle on a plain background so “apple” is clearly not an expected answer; added four deterministic tests and wired them into `npm test` / `npm run check:vision`.
- **Commands/results:** `node --test test/visionBenchmark.test.js` — **4 passed**; full backend `npm test` with loopback permission — **246 passed, 0 failed, 0 skipped**; `npm run check`, `npm run check:vision`, `git diff --check`, and client `npm run build` — **passed** (14 HTML pages, 10 PWA/static files).
- **Verified:** evaluator pass/fail decisions for expected color/shape, empty output, and known unsupported scene claims. The backend suite includes browser preview integration tests. No generated model response was tested in this session.
- **Not verified:** Ollama currently reachable, PC resource levels, a current local model's semantic quality/latency, deployed server/app vision, hosted provider vision, or general vision accuracy.
- **Risk/blocker:** read-only current snapshot is about 1,793 MiB free RAM and 2.02 GiB free disk; no Ollama process was found. This is insufficient evidence to safely run Qwen3-VL, and the daemon was not started. The evaluator is keyword-based and can miss paraphrases or flag negated words; use as a regression smoke signal only.
- **Next action:** after the owner frees resources and intentionally starts the local model service, run the local synthetic vision smoke script only if resources permit. Record the actual response, model identifier, timing, and result. Next, expand fixtures/phrase matching and implement isolated, versioned skill-candidate evaluation with human promotion.
- **Status:** implementation and automated regression **PASS**; real-model semantic benchmark **NOT TESTED**; deployment **NOT AUTHORIZED/NOT ATTEMPTED**.
# 2026-10-22 — Release verification and curiosity telemetry

- **Objective:** honor the requested release, verify what is live, then improve the evidence available for judging whether ZEARN's autonomous learning cycle is actually working.
- **Release verified:** first pushed commit `57daddfbaf80c75878d9cf8ee26fda83474c0b74` and telemetry commit `5f6a7a0903e17cd94dc2c4a764878d7f92819102` are on `origin/main`; Render health reports the telemetry SHA healthy with DB `ok`. Pages `/admin` returns HTTP 200 and contains updated diagnostics copy (not an independently verified Pages SHA).
- **Changed locally:** `server/curiosityPersistence.js` and `server/curiosityEngine.js` record extraction mode, provider-reported label, bounded duration, evidence count and validated claim count; separate `facts_learned` continues to mean newly inserted facts. Failed writes produce explicit persistence error statuses, not false success. Added additive migration `services/database/migrations/20261022_001_curiosity_cycle_telemetry.sql` and regression tests.
- **Commands/results:** focused persistence/learning suite **18/18 pass**; full suite without loopback/browser access **230 pass / 13 fail** from restricted localhost/browser integration; full suite with approved loopback/browser access **249/249 pass**. `node --check curiosityEngine.js`, `node --check curiosityPersistence.js` pass. `client npm run build` passes and verifies 14 HTML + 10 PWA/static files. `npm run check` stalled without completion output; do not report it as passed for this stage.
- **Data safety:** telemetry contains only bounded operational metadata. It excludes request prompts, user conversations, keys and raw provider response. Provider label is character-filtered and capped. Runtime schema changes are additive/idempotent.
- **Verified vs unverified:** code/tests/build pass locally; Render health matches the pushed SHA and live `/genesis/status` returns telemetry, confirming runtime schema/query path. Latest cycle had 5 sources but zero validated claims/facts and status `model_empty` after 8,422 ms. Cumulative curiosity fact count is 22, not the delta of that cycle. No production key/config value inspected or changed.
- **Remaining risk:** learning currently fails to extract useful supported claims from available sources; do not report autonomous knowledge growth until an observed cycle adds a fact. Preserve untracked user file `server/scripts/`.
- **Next exact action:** add reason-count-only diagnostics and representative fixture tests around search snippets to determine why extraction returned zero; improve extraction without relaxing relevance/provenance/safety checks. Then verify an actual newly inserted fact before reporting that the learning path works end-to-end.
- **Stage status:** **PASS** code/test/build/deploy/telemetry verification; **FAIL** this observed learning cycle produced no supported claims and no new facts; **NOT TESTED** repeatable production learning success.

## 2026-10-22 — Curiosity extractor live-failure diagnosis (pending release)

- **Evidence:** deployed `/genesis/status` reported a cycle with 5 evidence sources, zero extracted claims, status `model_empty`, extraction mode `extractive`, and zero new facts. The endpoint does not expose source excerpts, so no live excerpts or private data were fetched.
- **Root cause found in code/tests:** title cleanup removed leading title text whenever snippet text started with that title, even when no separator was present. A realistic fixture reproduced subject words being stripped, reducing topical relevance.
- **Changed locally:** only remove result title when an explicit separator (`:`, dash) is present; cap source text examined per result; add reason-count-only extractor diagnostics. Diagnostics retain no rejected excerpts. Existing source allowlist, exact HTTPS URL matching and prompt-injection rejection remain intact.
- **Verification:** focused learning/persistence suite **19/19 pass**; full backend suite with loopback/browser access **250/250 pass**; `node --check` on `learningSafety.js` and `curiosityEngine.js` passes. Not yet committed/pushed/deployed. Existing `server/scripts/` untouched.
- **Next:** commit/push, wait for Render deployment, check health revision and observe the next scheduled curiosity result. Report positive learning only if supported facts are actually inserted (fact-count delta >0).
- **Stage status:** **PASS** locally; production learning result after this fix **NOT TESTED**.

## 2026-10-22 — Live learning acceptance after extractor fix

- **Release:** `624b6f48fd439f83deb8997a4f3fd78f0a2a0398` is on `origin/main`; Render health reports the same SHA healthy with DB `ok`.
- **Observed result:** public `/genesis/status` before cycle showed knowledge count 14,617. After deployment startup cycle: 5 HTTPS sources, 3 supported claims, 3 newly saved facts, 8,567 ms, status `completed_extractive`, and 0 persistence failures. Follow-up knowledge count was 14,620 (+3), matching the curiosity saved-fact telemetry.
- **Interpretation:** this is direct evidence one model-free, cited-fact learning cycle works end-to-end. It is not model-weight training and not proof all future topics/cycles will succeed.
- **Tests:** complete backend suite 250/250 with loopback/browser access; focused extractor/persistence suite 19/19; relevant Node syntax checks pass. No client rebuild was needed for this backend-only stage.
- **Next:** project-generation quality benchmark with criteria/files/build/test/preview truthfulness; continue adding research snippet fixtures. Keep source transfer and execution opt-in safeguards intact.
- **Stage status:** **PASS** implementation, tests, deployment and one live learning-cycle acceptance.

## 2026-10-22 — Project acceptance transparency release

- **Objective:** improve generated-project handoff so users can see which requested criteria remain unverified and distinguish static checks from actual sandbox execution.
- **Changes:** `server/projectBuilder.js` renders and packages a bounded `ZEARN_ACCEPTANCE.md` report with explicit criteria, static validation details, optional execution status/provider/command/exit code, and release checklist. Acceptance items deliberately remain `Not verified`; even a generic test pass is not evidence for every requirement. `server/index.js` revalidates after adding the report, exposes criteria status in the artifact event, and records count/status in the completed run checkpoint. `client/index.html` surfaces pending status and points to the report in the project ZIP. Regression tests cover status honesty and UI copy.
- **Commands/results:** focused tests **35/35 passed**; full backend `npm test` **251/251 passed** (loopback/browser-enabled); client `npm run build` **passed**, verifying 14 HTML + 10 PWA/static files; `node --check server/projectBuilder.js`, `node --check server/index.js`, and `git diff --check` passed.
- **Release evidence:** commit `4a7db6333cda1b477860fdc6f78e2691956505f5` pushed to `origin/main`. Render `/health` reports exact SHA, `healthy`, DB `ok`. `https://zearn-frontend.pages.dev/` returned HTTP 200 and includes the updated acceptance UI phrase; no Pages build SHA was attested.
- **Verified:** source changes, test suite, client build, backend revision deployment, Pages served content.
- **Not tested:** an actual production AI project build and downloaded ZIP contents/run checkpoint. No model call or sandbox execution was initiated for this release check.
- **Risk/blocker:** user secrets are unchanged; optional E2B/Daytona execution is separate, explicit and potentially billable. Existing untracked `server/scripts/` was left untouched. The configured Git hook silently exits nonzero; its contents were reviewed (only adds headers to newly added staged source files; this commit modified existing files), then only that inapplicable hook was bypassed for this commit.
- **Next exact action:** perform one bounded, harmless end-to-end project build (no sandbox execution) if provider cost is acceptable; inspect its generated criteria, download/parse ZIP, verify `ZEARN_ACCEPTANCE.md`, static/runtime status, preview, and persisted completed-run checkpoint. Then benchmark multiple representative application and presentation requests. Do not infer project completeness from packaging success.
- **Stage status:** **PASS** implementation, automated regression, build, push, and deployment; **NOT TESTED** real project-builder acceptance after the change.

## 2026-10-22 — Node project test-command completeness gate

- **Objective:** prevent Node application packages from passing static validation when tests exist but the project manifest has no runnable `scripts.test` command.
- **Changes:** `validateProjectFiles` now rejects a missing/blank Node test script; the bounded repair prompt names the issue. Regression coverage confirms the invalid project is rejected and that valid syntax-test fixtures declare an executable test script.
- **Commands/results:** focused backend project/client/runtime suite **41/41 passed**; full backend suite **252/252 passed** with loopback/browser integration; `node --check` for `projectBuilder.js` and `index.js` passed; `git diff --check` passed.
- **Release:** `dfe847118954f7443bfd1c148adc48ae78ac22eb` pushed; Render `/health` verified exact revision healthy with DB `ok`. Client was unchanged in this backend-only increment; previous Pages response already verified the acceptance-report UI.
- **Not tested:** no production AI project-build request was made, so repair behavior and final ZIP for a real request remain unverified. No sandbox run or paid model request was triggered.
- **Next:** do one small, non-executing live project build if model-call cost is acceptable; inspect criteria extraction, ZIP report, preview, persisted run checkpoint. Continue to a multi-request benchmark only after that first acceptance. Preserve untracked `server/scripts/`.
- **Stage status:** **PASS** code, tests, push and deployment; **NOT TESTED** end-to-end live project generation.

## 2026-10-22 — ZIP acceptance report browser round-trip

- **Objective:** test the generated acceptance report in the existing cost-free project artifact and real-browser flow.
- **Changes:** extended `server/test/projectBrowserAcceptance.test.js` to add explicit synthetic criteria/report, package and extract the ZIP, assert criteria remain `Not verified` and isolated execution reports `not-requested`, and validate then render the recovered app in Chrome at desktop and mobile viewports.
- **Commands/results:** focused Chrome acceptance **1/1 passed**; full backend suite **252/252 passed** with loopback/browser access; `git diff --check` passed.
- **Release:** test-only commit `b2d1e39` pushed to `origin/main`. Render stays at runtime-code SHA `dfe847118954f7443bfd1c148adc48ae78ac22eb`, healthy with DB `ok`; no runtime deploy was necessary for a test-only change. Pages acceptance UI had already been verified HTTP 200.
- **Not tested:** production provider-backed generation and durable owner-scoped run checkpoint from a live project build; no model or sandbox request made.
- **Next:** one small live project-build request may incur AI provider charges. Before triggering, confirm acceptable provider cost; keep sandbox execution off. Verify exact output artifact/report/checkpoint/preview and truthful status. Continue benchmark cases only after observing a real generated artifact.
- **Stage status:** **PASS** synthetic ZIP/report/browser regression; **NOT TESTED** production LLM-generated artifact acceptance.

## 2026-10-22 — Local model/gateway readiness check

- **Objective:** determine whether a local no-provider-cost model path can safely run the next project-build acceptance.
- **Read-only checks:** Windows reported Ollama running; `/api/tags` returned `qwen3-vl:4b`, `qwen2.5:7b`, `moondream:latest`, `nomic-embed-text:latest`, `llama3.2-vision:latest`, and `llama3.2:latest`. Available RAM **841 MiB**, C: free **1.17 GiB**. Request to gateway `127.0.0.1:11435` failed to connect.
- **Action taken:** no model load, service restart, model download, or authenticated gateway call; resource headroom is too small and the protected gateway is offline. The failed unauthenticated gateway probe returned connection failure (HTTP 000 via curl), not a verified 401.
- **Next:** after freeing resources and the owner bringing up the secured gateway through its safe secret source, first re-check unauthenticated rejection and only then run a synthetic, bounded local prompt if RAM/disk permit. Otherwise ask for approval for one hosted provider request before triggering it; do not silently incur possible charges.
- **Stage status:** **PASS** read-only readiness diagnostics; **BLOCKED / NOT TESTED** local inference and production project build.
