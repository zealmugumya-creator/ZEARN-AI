# ZEARN next-session handoff

Last updated: 2026-10-18. Start here, then read [current state](ZEARN_CURRENT_STATE.md), [tasks](ZEARN_TASKS.md), and the full [acceptance matrix](../ZEARN_ENGINEERING_ACCEPTANCE_TESTS.md). Detailed audit/roadmap/progress files retain implementation history.

## Objective

Continue ZEARN engineering from verified state. The local Ollama-to-Render text connection is live; commit `6493c25794fbd0a92a84b226f33a26c5d909049b` is pushed and deployed to Render and Pages. Next finish production vision safely, make gateway startup resilient to PC sleep/reboot, then resume project-builder quality and acceptance. Do not interpret local vision success as production vision acceptance.

## Latest verified update (2026-10-18; Qwen3-VL replacement in progress)

- Owner chose a stronger/better route instead of downgrading Ollama. The installed Llama 3.2 Vision remains untouched because Ollama 0.40.6 cannot load its `mllama` architecture. Official Ollama’s Qwen3-VL 4B listing is compatible with current Ollama and is about 3.3 GB; with 5.9 GiB initially free, it was selected over the 8B (6.1 GB) download.
- `ollama pull qwen3-vl:4b` is in progress (53% at last check). No local image inference has been tested with it yet. Do not change Render’s masked model setting until local model load and synthetic image inference pass.
- Gateway code now includes `qwen3-vl:4b` in its default exact-ID allowlist. Its regression test passes. The currently running gateway is still the older process; it has not been stopped or restarted because its bearer key must not be read or exposed.
- Verification: focused gateway suite **6/6 passed** with loopback permission; complete backend suite **233/233 passed** with loopback permission; `npm run check` completed; client build verified 14 HTML pages and 10 PWA/static files. Initial restricted focused test failed because loopback was blocked; the permission-enabled rerun passed.
- Production vision and app-to-PC Qwen3-VL inference remain **NOT TESTED**. Push/deploy and Render configuration have not been changed during this model pull.
- Exact next actions: wait for Ollama pull to complete; run `node server/test/localVisionSmoke.mjs qwen3-vl:4b`; if it passes, safely update/restart the gateway without printing or copying its credential, then change Render `LOCAL_VISION_MODEL` to `qwen3-vl:4b` and verify one synthetic image end-to-end. Keep Ollama 11434 loopback-only.

## Earlier verified update (2026-10-18)

- Verified production path: ZEARN desktop -> deployed Render `67f44c0` -> public Tailscale Funnel -> bearer-authenticated loopback gateway -> PC Ollama `qwen2.5:7b`. A harmless synthetic prompt returned exact `ZEARN_REMOTE_MODEL_OK`; app metadata identified `Local (qwen2.5:7b)`. The first request took about 50 seconds.
- An unauthorized public gateway request returned 401; an authorized synthetic request returned 200. Raw Ollama remains loopback-only. The pre-existing Funnel route was preserved; the model gateway uses a separate HTTPS route. Cloudflare remains deferred.
- Render local URL/model/key and `LOCAL_VISION_MODEL=llama3.2-vision` are configured and masked. The final fresh bearer key is only in Render's masked setting and active process environment. Earlier temporary values were invalidated after accidental tool-output exposure. Never inspect, print, screenshot, commit, or send the final key.
- Gateway is a hidden standalone Node process, not a Windows service/startup task. PC sleep/reboot, process exit, or Ollama shutdown interrupts service. Production vision inference is NOT TESTED; no user image was sent.
- Render `/health` is healthy/version `4.0.0` but reports no revision. Environment save redeployed existing remote SHA `67f44c0`; local diagnostic changes remain uncommitted and undeployed. No code was pushed.

Next: test vision with a harmless synthetic image and confirm the selected model and unauthorized 401; then investigate secure startup persistence, asking before a persistent service/task is created. Rerun tests/build and review the local diff before requesting approval to push. No more production deploys without the appropriate explicit approval.

## Earlier local-only checkpoint (superseded by latest verified update above)

- Local HEAD is `6ac8644`, two commits ahead of `origin/main` at `67f44c0`; new model-diagnostic changes are uncommitted. Nothing was pushed/deployed. Preserve the pre-existing untracked `server/scripts/`.
- Backend `npm test`: **230 passed, 0 failed, 0 skipped** with loopback permission. New model-configuration regression tests **3 passed**; local gateway mock tests **4 passed**; AI diagnostics syntax check passed.
- Client production build passed; verifier checked **14 HTML pages and 10 PWA/static files**. `git diff --check` passed.
- Real PC verification: Ollama lists five models; ZEARN `callAI` → local `qwen2.5:7b` returned the expected harmless test response. ZEARN `callAI` → authenticated loopback gateway → real Ollama also returned expected output; unauthorized gateway call received 401. Gateway test key was ephemeral, not logged, and the server was stopped.
- The desktop app displays `none configured`; the UI uses the hosted Render backend, not this PC's Ollama. Render `/health` is healthy/version `4.0.0` but reports no revision. Unauthenticated `/api/providers` returns 401; production provider configuration and live hosted inference are **NOT VERIFIED**.
- New local changes give actionable missing-provider guidance, ignore whitespace-only key values, provide required variable names in protected diagnostics, and add [troubleshooting instructions](../server/MODEL_CONNECTION_TROUBLESHOOTING.md). These changes are not in the deployed app yet.
- Local Ollama and the loopback gateway work; **Render-to-PC connectivity is not set up**. Cloudflare remains deferred. Tailscale Funnel is the conditional candidate and would create public HTTPS reachability; no Tailscale/Funnel service or public route has been enabled.

## Earlier planned next action (superseded by latest verified update above)

Show the owner the reviewed Tailscale Funnel setup and prerequisites (official app/CLI installation, sign-in, device HTTPS/Funnel eligibility, keeping Ollama private, token-protected gateway). Obtain the required confirmation before installation or public ingress. If the owner proceeds, test the public HTTPS route with a fresh gateway credential, place its URL/key only in Render's secret Environment settings, and run the protected provider-pinned diagnostic; never claim the cloud bridge works before it returns a real inference response. Then verify frontend/backend source revisions before considering deployment.

## Safety and stop conditions

- Do not run repository `npm run deploy`; it stages all files, commits and pushes.
- No production deployment, paid E2B/Daytona run, Render environment mutation, DNS/tunnel provisioning, public exposure or credential change without the relevant explicit approval.
- Keep global runtime execution disabled. Verify actual output, exit code, readiness and cleanup before calling a run successful.
- Do not modify/delete `server/scripts/` unless its contents and ownership are inspected and the task explicitly requires it.

## Latest release checkpoint (2026-10-18)

- Local-only synthetic vision passed: `node test/localVisionSmoke.mjs moondream:latest` returned HTTP 200 and identified the generated apple/leaf icon. Existing `llama3.2-vision:latest` failed in local Ollama with unsupported `mllama` architecture; Render's current `LOCAL_VISION_MODEL` still points at that failing model.
- Backend test suite: 232/232 passed with loopback permission; `npm run check` passed. Client build passed (14 HTML pages, 10 PWA/static assets).
- Gemini model defaults were updated from retired `gemini-2.0-flash` to `gemini-3.6-flash`; no live Gemini/OpenRouter/Groq call was made.
- Gateway source now checks JSON content type and exact allowed model IDs; this local process must be restarted to enforce the source change. It remains a hidden, nonpersistent process today.
- Render health now reports the exact deployed commit `6493c25794fbd0a92a84b226f33a26c5d909049b`, healthy DB, and the public Pages `/admin` route contains the pushed diagnostic change.
- No deployed browser-to-Render-to-PC image test has passed yet. No person photo or camera frame was used. Checkpoint outcome: local vision **PASS**; backend/frontend deployment **PASS**; production vision **NOT TESTED**.
- Additional local verification: Ollama had been stopped; it was started for this session. `/api/tags` lists five installed models and a new synthetic-image call to `moondream:latest` passed with HTTP 200. The loopback gateway on 11435 rejects unauthenticated calls with 401, but it is an older process and has not been restarted with the latest gateway source. Do not stop it before a secure replacement can be started without exposing its key.

## Work records

- Owner requested Llama 3.2 Vision. It was already installed (10.7B Q4_K_M); fresh synthetic test returns HTTP 500 `unknown model architecture: 'mllama'`. Ollama maintainer says this model is unsupported in newer runner builds; re-pulling is ineffective, suggested rollback is 0.24.0. Confirmation requested before altering the installed runtime.

- [Master goals](ZEARN_MASTER_GOALS.md) · [Decisions](ZEARN_DECISIONS.md) · [Tasks](ZEARN_TASKS.md) · [Progress](ZEARN_PROGRESS.md)
- [Engineering audit](../ZEARN_ENGINEERING_AUDIT.md) · [Research implementation map](ZEARN_RESEARCH_IMPLEMENTATION_MAP.md)
