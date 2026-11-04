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
1. Native always-on-top Windows app (Tauri) with a global shortcut and an offline wake word. The orb is a browser window: it cannot float above other windows or start by itself.
2. Android companion app.
3. Automation engine: saved routines and triggers.
4. Computer use / screen observation on the PC.
5. Main chat integration: ask for PC actions from the normal chat, not only from Ultron and the orb.
6. Phone screenshots through the relay (needs blob storage). Dangerous phone actions stay on the direct helper by design.
7. Conversation handoff between devices.
8. "Run agent" button in the Workspace UI for the brain (the endpoint exists).

## Known problems to fix
- **Brain learning does not persist.** The outcome log (`server/cognition/outcomeLog.js`) is in memory only, so a Render restart erases it. It records a result only after a verified brain run (`POST /api/brain/runs`). Nothing starts a run by itself, so "active runs 0/1" and "No verified attempts recorded yet" are the true state, not a fault. To make it learn: store outcomes in Postgres, set `ZEARN_BRAIN_LOG_TASKS=true` so the router can train, and run real tasks through it.
- **Vision gestures.** In a headless browser with a fake camera and a stand-in model, the Vision page detects a gesture and runs its action. The gesture panel only appears after choosing "Gesture Control" mode, needs the consent box ticked and "Start local tracking" pressed, and the default action is "No action". Still to confirm on Zeal's real camera.
- **Stale Ultron page.** On 2026-11-04 Zeal's Ultron screen was an old copy without the PC panel. The GitHub workflow only builds the client; Cloudflare Pages publishes it separately, so check the latest Cloudflare deployment if a page looks old.

## Housekeeping for Zeal
- Rotate the phone helper token (`node scripts/phone-helper-install.mjs --rotate-token`). Never paste tokens into chat.
- Keep exactly one companion running, in a normal (non-admin) PowerShell, and install it at login.
- Revoke old and test devices on the Devices page.
- Review and delete the accidental untracked `server/node` and `server/set` in the repo folder.
- Decide whether Render should keep `ZEARN_BRAIN_ENABLED=true` (needs a sandbox and costs money when used).
