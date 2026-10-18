# ZEARN progress log

This is the concise canonical session index. Historical implementation detail remains in [ZEARN_ENGINEERING_PROGRESS.md](../ZEARN_ENGINEERING_PROGRESS.md); current status is in [ZEARN_CURRENT_STATE.md](ZEARN_CURRENT_STATE.md).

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
