# ZEARN backlog: what is not built yet

Updated: 2026-11-04. One list so nothing from earlier chats and specs is lost. "Built" means merged and CI green. "Verified" means Zeal saw it work on his own hardware. The long-range plan stays in `roadmap/ZEARN_MASTER_DEVELOPMENT_ROADMAP.md`; this file is the short, current to-do list.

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
