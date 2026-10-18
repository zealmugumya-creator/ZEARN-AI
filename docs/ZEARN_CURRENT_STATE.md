# ZEARN current state

Last verified: 2026-10-18. Detailed architecture is in [the engineering audit](../ZEARN_ENGINEERING_AUDIT.md); scenario-level status is in [the acceptance matrix](../ZEARN_ENGINEERING_ACCEPTANCE_TESTS.md).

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
