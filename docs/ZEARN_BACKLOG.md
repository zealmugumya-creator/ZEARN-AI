# ZEARN backlog: what is not built yet

Updated: 2026-12-16 (see the 2026-12-16 section at the end; older sections are history). One list so nothing from earlier chats and specs is lost. "Built" means merged and CI green. "Verified" means Zeal saw it work on his own hardware. The long-range plan stays in `roadmap/ZEARN_MASTER_DEVELOPMENT_ROADMAP.md`; this file is the short, current to-do list.

## Built, and verified on Zeal's PC (2026-11-04)
- Pairing a Windows PC, folder inspect, ping.
- Command approvals: ask, press Approve on the Devices page, the command runs on the PC, real output comes back.

## Built, not yet verified on real hardware
- Ultron PC panel (typed and voice requests), Ultron approvals box.
- Phone through the ZEARN relay (needs the phone helper set up on the PC, "Allow phone" on Devices, `phone on` on the companion).
- Orb window (`node scripts/companion.mjs orb`): animated orb or robot face, wake phrase, typed requests, approvals.
- Windows-specific behaviour beyond `git status` (quoting, killing long commands).
- Companion start at login (`companion-install.mjs`).

## Not built (from the specs)
1. Native always-on-top Windows app (Tauri) with a global shortcut and an offline wake word. Today the orb floats above other windows through the browser's Picture-in-Picture window (the Float on top button, Chrome or Edge 116+), but it needs the orb tab open, a click each time, and it cannot start with Windows. A native app (built by a GitHub Actions Windows runner, then downloaded) would fix all three.
2. Android companion app.
3. Automation engine: saved routines and triggers.
4. Computer use / screen observation on the PC.
5. Main chat integration: ask for PC actions from the normal chat, not only from Ultron and the orb.
6. Phone screenshots through the relay (needs blob storage). Dangerous phone actions stay on the direct helper by design.
7. Conversation handoff between devices.
8. "Run agent" button in the Workspace UI for the brain (the endpoint exists).

## Known problems to fix
- **Brain shows no learning.** The live brain is `server/brainRoutes.js` (`server/brain/routes.js` is not wired in). It does nothing until a goal is sent to `POST /api/brain/runs`, so "active runs 0/1" and "No verified attempts recorded yet" are the true state. Two records exist: the self-knowledge list is in memory and resets on restart; saved outcomes go to Postgres (`zearn_neural_outcomes`) only when `ZEARN_NEURAL_LEARNING_ENABLED=true` is set on Render. To make it learn: set that flag, then send real tasks through it. The Control Center Brain tab shows both.
- **Vision merged into Ultron (2026-11-04).** The cause of "gestures do nothing": Ultron switched the camera and tracking off the moment it unlocked, and the old Vision page needed four steps (mode, camera, consent, start) with "No action" as the default. Now the camera starts by itself if the site was already allowed, stays live after unlock, and the VISION panel has LOOK (one still picture to ZEARN, only when asked), a consent tick, and a gesture map. Gestures can only look, stop talking, lock or toggle the mic; they can never approve anything. Tested in a real browser with a fake camera and a stand-in hand model; still to confirm with Zeal's real camera and the real hand model. The classic Vision page stays for screen capture, phone and IP cameras, upload and code reading, and is linked from the panel.
- **Stale Ultron page.** On 2026-11-04 Zeal's Ultron screen was an old copy without the PC panel. The GitHub workflow only builds the client; Cloudflare Pages publishes it separately, so check the latest Cloudflare deployment if a page looks old.

## Architecture notes from Zeal's other chats (2026-11-04), not built
- **Brain Observatory:** one view of a task from start to finish: request, knowledge retrieved, security checks, agents, tests and evidence. The Control Center Brain tab is only a first slice.
- **Secure file pipeline:** intake, real file-type detection, malware and secret scanning, safe ZIP extraction (ZipSlip, bombs, symlinks), OCR and transcription in isolated workers, trust labels that keep document text separate from instructions. Candidate tools (safezip, upload-guard, gitleaks, Presidio, Tesseract, FFmpeg) must be checked for existence, licence and maintenance before use.
- **Structured errors and controlled repair:** run id, step, error type, file and line, exit code, stdout and stderr, then plan, repair in isolation, retest, and stop when repairs stop helping.
- **Knowledge graph, provenance and confidence** for what the brain retrieves; temporary task knowledge kept apart from reusable knowledge.
- **Cloudflare edge protection:** rate limits on login and expensive AI routes, bot protection, OWASP-style WAF rules.
- **"Brain Engineering Constitution":** one master document every implementation follows, plus a security and recovery test suite that runs continuously.
- Order proposed in those notes: audit, foundation, reasoning, trust and security, file and media, debugging and recovery, specialist agents, learning and evaluation, observatory and hardening. Fits the existing `roadmap/ZEARN_MASTER_DEVELOPMENT_ROADMAP.md`.
- The older Phase 2 companion zip (`companion/`, read-only) is superseded by `server/companion`, which already runs approved commands and relays the phone.

## Housekeeping for Zeal
- Rotate the phone helper token (`node scripts/phone-helper-install.mjs --rotate-token`). Never paste tokens into chat.
- Keep exactly one companion running, in a normal (non-admin) PowerShell, and install it at login.
- Revoke old and test devices on the Devices page.
- Review and delete the accidental untracked `server/node` and `server/set` in the repo folder.
- Decide whether Render should keep `ZEARN_BRAIN_ENABLED=true` (needs a sandbox and costs money when used), and whether to set `ZEARN_NEURAL_LEARNING_ENABLED=true`.
- The old pages `zearn-home.html`, `zearn-monitor.html` and `command-center.html` are no longer in the menu (Control Center replaced them). Delete them once you are happy with it.


## Update 2026-12-16 (checked against merged code and the live database)

Built and merged since 2026-11-04 (all CI green; "verified" only where Zeal tested it):
- Claude-style layout (modes, top bar, composer, phone layout, sidebar, right panel, Make-something-new starters).
- Honest deploy workflow (health check loops and fails if the service never comes up).
- Resumable project builds: the generated code is saved after the implementation step and reused on resume (production column `draft_code` applied 2026-12-15).
- Safe file upload fallback; file-intelligence tables applied to production 2026-12-15 (uploads can now be saved to the account). Not yet re-tested by Zeal.
- Picture shown fitted in chat; clearer audio-failure message.
- Cloud voice engine (Gemini TTS, off until `ZEARN_CLOUD_VOICE=true` and a key are set on Render).
- Digital human hologram (`hologram.html`): live on the real PC and phone (verified loads); body is a placeholder; chat and voice panel drive it; embedded in the voice panel.
- In-app Web page reader (Web tab; read-only text and links of public https pages).
- Full build error text shown (was cut at 120 characters).

Still not built (needs Zeal or a decision):
- Realistic digital human: needs a rigged `.glb` with a licence we can verify. Loader and viseme morph targets come after the model is chosen.
- Gemini Live (real-time voice), interruption/VAD, voice settings screen, comparing Achird/Sulafat/Charon by ear. Cloud voice is untested live.
- Real code execution and test running for builds, and a live app preview: needs the paid sandbox (cap in USD) or an alternative.
- Real browser inside the desktop app (Tauri webview): Rust code that must be built and tested on Zeal's PC.
- Brain learning: switch `ZEARN_NEURAL_LEARNING_ENABLED=true` on Render (free); brain code runs need the sandbox.
- Items 1 to 7 of the "Not built" list above (Tauri app with wake word, Android app, automation engine, computer use, chat-integrated PC actions, phone screenshots, device handoff). "Run agent" for the brain exists as the Run box in the Brain tab.
- Architecture notes: Brain Observatory, secure file pipeline (malware/OCR/ZIP safety), structured errors and controlled repair, knowledge graph/provenance, Cloudflare edge protection, Brain Engineering Constitution.
- Stage 2 model gateway (Workers AI first), Stage 4 execution, Stage 5 persistent work manager, Stage 6 agents, Stage 7 benchmark lab (see `ZEARN_STAGES.md`).
- Housekeeping still open: choose a LICENSE; rotate phone helper token and revoke old devices; delete the stray `server/node` and `server/set` files; remove old launcher/pages; strip the phone number from `knowledge/*.json`, `server/.env.example` and `services/database/schema.sql`; add a CSP.

## 2026-12-17 — Key-free blueprint builder + provider failure reasons
- `/api/agent/build` falls back to ZEARN's own blueprints (farm marketplace, task app, business site) when no AI model answers (plan, implementation or repair). Deterministic templates, not AI-generated and not a neural network.
- Each blueprint passes `validateProjectFiles`; its own tests (7/4/3) are executed in `test/blueprintBuilder.test.js`. Headless-browser flows checked once by hand.
- Provider cooldown message now says WHY each provider paused (auth, rate limit, billing, too large...).
- Still open: real cause of Gemini/OpenRouter failures (needs Admin → AI diagnostics output), file-by-file generation with checkpoints, sandbox build/test, local model route (needs approval).
- Not "done" until Zeal tests on his phone/PC.

## 2026-12-17 — Ultron inside the Windows companion
- Companion has an "Ultron" button that opens the full Ultron screen in its own window (same code as web Ultron, synced by `desktop/scripts/sync-ui.mjs`; `ultron.html` is generated from `client/ultron.html`).
- Login comes from Windows Credential Manager into memory only (`ultron-desktop.js` → `__zearnAuth`), never localStorage.
- Known limit: hand tracking loads MediaPipe from a CDN, which the companion's strict CSP blocks, so gestures are off in the app (hold-to-unlock, voice, PC, phone, camera LOOK still work). Bundling MediaPipe locally is ~20 MB; needs Zeal's OK.
- The installed companion does NOT update itself unless the signed release secret is set; Zeal must download the new installer from the "Desktop companion (Windows build)" run and reinstall.
- Not tested on real Windows yet (Rust compiles only on the Windows CI runner).

## 2026-12-18 — Free "Run on my PC" sandbox
- New device task `project.run` (level 3). Companion fetches the project via `GET /api/device/tasks/:id/project` (only the device holding that approved, claimed task), writes it under an approved folder and runs `npm test` / `npm start`. UI: "Run on my PC (free)" in the project panel; approvals also listed in Ultron.
- Open: Windows test by Zeal; stronger isolation (Docker) only with approval; MediaPipe bundling for gestures; Share/Publish/Print; Skills, Connectors, Permission, Record video.
