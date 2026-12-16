# PROJECT AETHER — Master Directive (single source of truth)

Owner: Mugumya Zeal. This file merges the Stage 1 prompt, the Stage 2 prompt and the Master Implementation
Directive. If another document disagrees, this one wins. Status lines are evidence-based: a feature is
"done" only when it passed automated tests AND Zeal tested it on his real Windows PC.

> Order of work across the whole product (engine reliability first, then this companion plan): see [`ZEARN_STAGES.md`](ZEARN_STAGES.md).

## Vision
ZEARN becomes one persistent desktop intelligence: it can **see and act** (desktop, browser, files, terminal),
**think and solve** (existing brain, memory and agents), and **show and simulate** (interactive 3D holographic
workspace). The floating avatar is its identity; the workspace appears only when there is something to show.
Visuals are rendered on the monitor. Real projection hardware is a separate future stage; the engine must
not block it.

## Rules that never change
1. Audit before changing. Preserve all working ZEARN features. Reuse the existing backend, brain, memory,
   voice and agents. No second brain, no duplicate memory, no disconnected prototypes or mockups.
2. Secrets never in chat, never in the repo. No direct pushes to main; every change is a PR with green CI.
3. Nothing is "complete" until (a) automated tests pass, (b) it works on Zeal's Windows PC, (c) limitations
   are written down. A green build proves only that it compiles.
4. Computer control is permissioned in four levels. Level 4 always needs on-screen approval.
   **Speech and web page/file content never approve or issue trusted commands.**
5. Screen observation is off by default, explicit, and always shows a visible indicator. No continuous capture.
6. Never bypass authentication to make something work (401 means fix auth, not remove it).
7. No claim of a working wake word unless a local keyword engine is built and tested without browser speech
   recognition. No claim of consciousness. No invented benchmarks.
8. Visuals come from validated structured scene descriptions, never AI-generated executable code. Verified
   system facts are labelled separately from illustrative models; never invent a system connection.
9. No paid services or large downloads without asking. No production DB, Render or Cloudflare changes without
   Zeal's approval. Heavy dependency upgrades need approval.
10. Emergency stop must always be reachable. Every action is audited.

## Permission levels (Computer Action Manager)
- L1 read-only: list apps/windows/tabs, read files, inspect pages.
- L2 reversible: open apps/URLs, switch windows, temp files.
- L3 modifying: edit project files, install dependencies, change settings, modify databases.
- L4 sensitive: delete, payments, deployments, publishing, credential changes, destructive commands.
Every action records: description, target app, required level, status, result, error, audit entry.

## Target hardware
HP EliteBook, Intel i5-1245U, 16 GB RAM, Windows 11, integrated graphics. Adaptive quality, lazy loading,
idle throttling, limited concurrent simulations, rendering independent from AI reasoning.

## Milestones (do not skip; each ends with a test on Zeal's PC)
| # | Milestone | Status |
|---|-----------|--------|
| A | Audit and connection repair (CORS "Failed to fetch") | Audit done. CORS fix shipped (needs Zeal's chat test). 401 not reproduced. |
| B | Native transparent avatar, drag, always-on-top, modes, tray, autostart opt-in, position memory, idle sleep | Built. Transparency, drag, expand confirmed on PC. Click-through, multi-monitor, autostart, CPU not yet confirmed. |
| B2 | Signed automatic updates | Built and released (0.2.10). Real update not yet demonstrated on PC. |
| C | Desktop observation (apps, windows, titles; opt-in; indicator) | Next |
| D | Browser intelligence (Chrome/Edge extension, tabs, console, network; Playwright for tests) | Planned |
| E | Windows computer control (Computer Action Manager, UI Automation, PowerShell, files, approvals, emergency stop) | Planned |
| F | Development integration (projects, dev servers, tests, Git) via existing coding agents | Planned |
| G | Holographic workspace window (movable, resizable, transparent, collapses to avatar) | Planned |
| H | 3D visualization engine (Three.js, scene schema + validator, exploded view, labels, selection) | Planned |
| I | Scientific simulation engine (real models, adjustable parameters, assumptions stated) | Planned |
| J | Cognitive/agent integration (desktop, browser, control, visual, simulation, coding, debugging agents sharing the existing memory) | Planned |
| K | Voice: push-to-talk first, then local "Hey ZEARN" engine, mic indicator, interruption, mute | Planned |
| L | Security, performance, final report, install guide, rollback, limitations | Planned |

Android phone voice with the screen off needs a separate native Android app; it is its own project.

## Per-milestone checklist
Write tests; run them; demonstrate on the real PC; document permissions; record performance; fix regressions;
keep a rollback path (every release is a GitHub release, older installers stay available).

## How updates reach Zeal
Merging a desktop change to main builds a signed release; the installed app checks 20 s after start and every
6 h and updates itself when idle. Updates are signed; the private key exists only as a GitHub secret.

## Final acceptance (all must be demonstrated, not claimed)
1 floating Windows companion; 2 authorised observation; 3 app and tab identification; 4 operating supported
apps; 5 authorised computer operations; 6 working on dev projects; 7 diagnosing real errors; 8 interactive 3D
models; 9 configurable simulations; 10 visual explanations; 11 everything wired to the existing brain;
12 voice; 13 protection of computer and data; 14 reliable on the target hardware. Final report: capabilities,
test results, performance numbers, outstanding issues, installation instructions.

## Phone helper inside the desktop app (no console windows)
The app can run the existing phone helper hidden in the background (checkbox "Phone helper in background").
- Same code as `node scripts/phone-helper.mjs`, bundled from `server/phone` (kept in sync by `desktop/scripts/sync-ui.mjs`). Needs Node 20+ on the PC.
- Uses the helper's saved settings in `~/.zearn/phone-helper.json` (phone address, token, dangerous on/off).
- Dangerous actions (SMS, calls, install, uninstall, shell, reboot) show a **native Windows dialog** (Approve / Refuse). The app's web content cannot click it, and there is no command that lets the UI answer for you. Anything but an explicit Approve, or 60 s of silence, is a refusal.
- If you used the old start-at-login launcher (`ZEARN Phone Helper.cmd` in the Startup folder), remove it with `node scripts/phone-helper-install.mjs --uninstall` so two helpers do not fight over port 8765.
- Limits: not yet tested on the real PC with a phone attached. Node must be installed. The device companion (`companion.mjs run`) is a separate process and is not folded in yet.

## Stage 3 — Digital human and spatial intelligence (merged here, not a second assistant)

Source: the Stage 3 prompt Zeal supplied on 2026-12-13. It extends the avatar milestones (B, G, H) and sits after them; it does not replace the rules above. Everything below inherits the rules, permission levels and "tested on Zeal's PC" gate.

| Stage | Scope | Depends on | Status |
|---|---|---|---|
| S3-A | Rigged 3D human (body, facial rig, eyes, holographic material, quality setting). Appearance is configuration only; it never changes the AI brain. | H (3D engine) | Planned. Today's avatar is a particle figure. |
| S3-B | Movement engine: walk, turn, look, point, gestures, sit/stand, idle, speak/listen/think poses; animation blending; IK only where it helps (reach, point). | S3-A | Planned |
| S3-C | Face: blinking, eye tracking, expressions, audio-driven lip-sync, interruption. Default avatar must not need a high-end GPU. | S3-A, K | Planned |
| S3-D | Desktop spatial movement: virtual coordinates, rest position, walking between positions, multi-monitor, approaching a chosen window. Window anchoring only with C (opt-in observation). Click-through so normal mouse and keyboard use is never blocked. | B, C | Planned |
| S3-E | Interaction with virtual objects and diagrams (point, select, highlight, demonstrate), through validated scene descriptions only. | G, H | Planned |
| S3-F | Project-context retrieval: identify project, repo, history and open tasks before acting; verify current state, never trust old notes. Uses the existing memory and agents. | J | Planned |
| S3-G | Optional work environments (assistant, research, coding, engineering, science, learning, project management) switched by task. | S3-E, S3-F | Planned |
| S3-H | Full integration with voice, memory, agents and the holographic engine; performance report on the HP EliteBook i5-1245U. | all | Planned |

Rules specific to Stage 3:
- Behaviour mirrors real ZEARN states (listening, thinking, speaking, working, error, idle). No random animation that implies activity that is not happening.
- No claim of human consciousness; the personality is a consistent style, nothing more.
- Photorealistic rendering stays optional. Default is a light holographic body with adaptive level of detail and reduced idle rendering.
- Each stage ships with automated tests where possible, a measured performance note (CPU/GPU/RAM on Zeal's PC), a demo, and docs. Nothing is "done" until Zeal has run it.
- Order of work: finish C (observation) and the missing PC tests first, then H, then S3-A onward. S3-A cannot start before there is a 3D engine to build on.

## Digital human — slice 1 (hologram renderer) — `client/hologram.html`
Status: **built and automatically tested; not yet verified on Zeal's PC.**
- Real-time Three.js (pinned 0.165.0, bundled, no CDN). Surface-sampled green/cyan particles, fresnel ghost shell, edge lines, scanlines, projection platform with moving ring segments and rising particles.
- States: idle, listening, thinking, speaking, pointing, walking, sitting, blended smoothly; blinking; mouth driven by an audio level (`ZearnHologram.attachAudioElement(audio)` or `setMouthLevel`).
- Customisation (validated data only): clothing, hair, colours, height, motion style, voice id.
- Adaptive quality for the i5-1245U (low/medium/high steps on frame time).
- `?transparent=1&bare=1` gives a see-through, control-free page for the floating companion; same-origin `postMessage({type:'zearn-hologram',state,level,profile})` drives it.
- Body v2 (PR after #82): shoulders, lapels, collar, jacket skirt, hands with fingers, ears, nose, brows, shoes, spiky textured hair.
- Limits: the body is still a procedural placeholder (mannequin-like), not a realistic face. A realistic suited male needs a licensed rigged GLB with facial morph targets (next slice: GLB loader + viseme morphs). Not yet wired into the companion window or to the voice engine's live audio.
