# ZEARN — Master Development Roadmap

> **Superseded (2026-10-31):** the authoritative plan is now [`docs/blueprint/ZEARN_MASTER_DEVELOPMENT_BLUEPRINT.md`](../blueprint/ZEARN_MASTER_DEVELOPMENT_BLUEPRINT.md) with its task register. This earlier roadmap is kept for history; several of its statuses are out of date.


**Status date:** 2026-10-30 · **Author:** Claude, for Mugumya Zeal · **Basis:** repository `main@9eb5ce9` plus branch `claude/hardening-on-main@2bb2329`.

This document turns the 14-part roadmap into a tracked work plan. It describes **target work, not existing capability**. Every status below is tied to evidence, and where evidence is old or missing it says so.

## 0. How to read this document

### Status vocabulary (yours, unchanged)

| Status | Meaning |
|---|---|
| **Verified** | Implemented and a test or direct observation proves it. |
| **In progress** | Partially implemented. |
| **Broken** | Exists but does not work correctly. |
| **Not started** | No implementation found. |
| **Research** | Needs investigation or experiments before engineering. |

### Evidence grades (added, so "Verified" is not overloaded)

| Tag | Meaning |
|---|---|
| **[V-now]** | I ran it in this session (2026-10-30) and saw the result. |
| **[V-prior]** | Recorded by an earlier audit in this repo (`docs/audit/ZEARN_CAPABILITY_MATRIX.md`, 2026-10-22). I did **not** re-run it. |
| **[Code]** | I read the code or searched for it; nothing was executed. |
| **[None]** | I searched and found nothing. A search can miss things, so "Not started" means "not found". |

### What I actually ran this session
- `npm test` under CI-like settings (throwaway Postgres 16, CI env variables, project schema applied): **338 pass, 0 fail, 1 skipped** (browser test needs Chrome). Syntax check of all server JS: clean.
- Retrieval benchmark on the real knowledge corpus, vector search off, my own author-written questions: held-out recall@6 0.79 → 0.89, no-evidence leak 6/12. **Indicative, not proven.**
- Nothing in production, Render, Cloudflare, GitHub Actions or any live provider was inspected.

---

## 1. Honest overall picture

| Area | Parts | Where ZEARN really is |
|---|---|---|
| A text-chat platform with a knowledge base, projects and a safety-minded tool gateway | 1, 2, 3, 12, 13 | Real and partly tested. Quality and operations gaps are the main issues. |
| Perception and interaction in the browser | 6, 7 | Prototype code exists. Untested on real devices. |
| Control of computers, phones, cameras, sensors | 8, 9 | Mostly not started. Control is plan-only by design. |
| Research directions | 10, 11 | Not started. Correctly labelled research. |

**Ordering advice (differs from your list in three places):**
1. **Security (Part 13) runs first and alongside everything.** You already say this. The sequence in your list puts it last, so I have promoted its P0 items into Part 1.
2. **A frozen evaluation set comes before new capability.** Without it, "improved" is a feeling. Part 12's regression tests should start in Part 1.
3. **Parts 8–11 (device control, sensors, fruit-fly research, robotics) stay marked Research/Not started** until Parts 1–5 and 13 pass their completion conditions. Each adds large safety and cost surface, and none has a measured need yet.

---

## 2. Architecture in one page

Existing documents hold the detail: `docs/architecture/ZEARN_TARGET_ARCHITECTURE.md`, `docs/audit/ZEARN_CURRENT_ARCHITECTURE.md`.

```
Browser UIs (static pages, React/Vite app, voice, vision, MCP panel, admin)
   │  HTTPS (Cloudflare Pages)
Express API (Render)  ── auth/identity ── rate limit ── chat SSE
   │        │              │
   │        │              ├─ prompt budget → provider router → hosted / local model gateway
   │        │              ├─ retrieval (Postgres lexical + optional vectors → BM25 rerank)
   │        │              └─ MCP gateway (owner-scoped tools, approvals, audit)
   │        └─ project builder → runs/tasks/artifacts → static preview | E2B / Daytona sandbox
   └─ PostgreSQL (knowledge, memory, projects, runs, MCP, audit)
Background: curiosity/learning engine (bounded, source-cited)
```

Design rules to keep: model output is untrusted; tools sit behind owner-scoped permissions; "I don't know" must stay a possible answer; nothing self-modifies without a passing evaluation.

---

## 3. Task card template (every task uses these 11 fields)

| Field | Content |
|---|---|
| Task ID | `P<part>-<nn>` |
| Feature | What is being built |
| Current status | One of the five statuses + evidence tag |
| Dependencies | Task IDs that must be done first |
| Implementation | Specific engineering work |
| Permissions | Access the feature needs (read-only / reversible / high-impact) |
| Tests | How completion is proven |
| Acceptance criteria | What "done" means |
| Cost/resources | Hardware, model and hosting needs |
| Evidence | Commits, test output, screenshots (filled when done) |
| Rollback | How to undo safely |

Parts 2–14 below use a compact table (ID, feature, status, evidence, depends, acceptance). Full cards are written when a task is scheduled. Part 1 already has full cards in section 5.

---

## 4. Parts and tasks

### Part 1 — Foundation and existing-system audit

**Completion condition:** stable, documented foundation with verified tests and no unresolved critical security issues.
**Part status:** *In progress.* A written audit exists (`docs/audit/*`, `docs/audit/ZEARN_EXAMINATION_2026-10-29.md` on branch `claude/examination-report`).

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P1-01 | Audit the codebase | **Verified** | [V-prior] capability matrix; examination report F-01…F-11 | — | Matrix re-run each release |
| P1-02 | Map frontend, backend, DB, providers, infra | **In progress** | [V-prior] `ZEARN_CURRENT_ARCHITECTURE.md`; live Render/Cloudflare state not inspected | P1-01 | Deployed SHA recorded and matches `main` |
| P1-03 | Fix existing retrieval/prompt bugs | **In progress** | [V-now] branch `claude/hardening-on-main`; not merged | P1-05 | Merged, benchmark in CI report |
| P1-04 | Security fixes (MCP path, auth gaps) | **In progress** | [V-now] `httpApiPath.js` + tests; credentialed GET risk level undecided | — | See section 5 |
| P1-05 | Automated tests and deploy checks | **In progress** | [V-now] 338 pass locally; CI job did **not** run tests on `main` (fixed on branch, unmerged) | — | CI fails the deploy when a test fails |
| P1-06 | Performance, memory, cost baselines | **In progress** | [V-now] `turnBaseline.js` + admin-only `GET /api/admin/baseline` (p50/p95 per stage, providers, failure rate, prompt tokens); in memory, resets on restart; no cost or DB-size figures yet; needs a week of real traffic | P1-05 | Written baseline for p50/p95 chat latency, tokens/turn, DB size |
| P1-07 | Reproducible install (`npm ci`) | **In progress** | [V-now] lockfile was out of sync on `main`; fixed on branch | — | `npm ci` succeeds in CI |
| P1-08 | Safe deploy script | **In progress** | [V-now] `npm run deploy` now runs `scripts/safe-deploy.mjs`: refuses main/master, dirty tree, secret-looking files; runs `npm test` and `fix.cjs`; pushes the feature branch only. Decision logic has 4 tests; the full push path was not exercised | — | Script removed or gated on clean tree + passing tests |
| P1-09 | Dependency health | **In progress** | [V-now] `npm audit --omit=dev`: 12 findings (1 critical, 7 high, 4 moderate) → `npm audit fix` leaves 8 (0 critical, 4 high, 4 moderate); 338 tests still pass. Left: `nodemailer`, `sharp`, `exceljs`, `uuid` need major upgrades; `undici` via `e2b`; `image-size`, `qs`. `multer` 1.x not flagged by the audit | — | Remaining high findings upgraded and tested, or accepted in writing |
| P1-10 | Unused/dead code cleanup | **Not started** | [Code] `patch-index-*.cjs`, `serverPatch.js` at server root look like one-off patch scripts; `express-rate-limit` installed but unused. **`fix.cjs` is not dead: CI and the deploy rule run it to copy pages into `client/` and stamp the service worker** | — | Each file either used, documented or removed (with your approval) |

### Part 2 — Interface and workspace redesign

**Completion condition:** users can create, inspect and manage projects without engineering knowledge.

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P2-01 | Professional workspace shell | **In progress** | [V-prior] static pages plus a React/Vite app; build passed; no recent browser run | P1-05 | Browser e2e on desktop and mobile |
| P2-02 | Simple / advanced modes | **In progress** | [Code] `client/zearn-simple.html` exists | P2-01 | Same task completes in both modes |
| P2-03 | Conversations, projects, files, tasks | **In progress** | [V-prior] project/task/run stores and routes tested | P2-01 | Create, reopen, delete across sessions |
| P2-04 | File navigation and live preview | **In progress** | [V-prior] static preview verified; full-stack preview needs sandbox credentials | P3-07 | Preview opens for 3 sample projects |
| P2-05 | ZIP export and reopen | **Verified** | [V-prior] archive/artifact tests | — | Round-trip test stays green |
| P2-06 | Task progress and agent activity view | **In progress** | [Code] `turnTrace.js` records steps; UI exposure not confirmed | P5-03 | Trace visible per chat turn |
| P2-07 | Responsive layout | **In progress** | [V-prior] reported, not re-run | P2-01 | Screenshots at 360, 768, 1280 px |

### Part 3 — Generative coding and autonomous engineering

**Completion condition:** requirements → working, tested, deliverable app.

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P3-01 | Whole-project generation with validation | **In progress** | [V-prior] static path/manifest checks; quality depends on model | P1-05 | Benchmark of 3 request types scored on required files and criteria |
| P3-02 | Terminal / command execution | **In progress** | [V-prior] only inside opt-in E2B/Daytona sandboxes | P13-09 | No command runs outside a sandbox |
| P3-03 | File editing and refactoring | **In progress** | [Code] project source context passed to model for edits | P3-01 | Edit request preserves untouched files byte-for-byte |
| P3-04 | Git/GitHub integration | **Not started** | [None] | P4-01, P13-04 | Push only after explicit approval |
| P3-05 | Debugging and error diagnosis | **In progress** | [Code] debugger agent prompt; no verified repair loop | P3-02 | Repair fixes a seeded failing test |
| P3-06 | Isolated execution | **In progress** | [V-prior] adapters tested with mocks; live cleanup and cost unproven | — | Live run with budget cap and teardown verified |
| P3-07 | Automated testing of generated code | **In progress** | [V-prior] requires `scripts.test` for Node projects | P3-06 | Generated tests actually executed, result stored |
| P3-08 | Dependency management | **In progress** | [V-prior] sandbox only | P3-06 | Lockfile created, install logged |
| P3-09 | Hosting, preview, deployment | **In progress** | [V-prior] preview yes, deployment no | P13-04 | Deploy needs approval and has rollback |
| P3-10 | Repair and recovery | **In progress** | [V-prior] pause/resume/retry routes; no complete executor after restart | P3-06 | Kill server mid-run, run resumes |
| P3-11 | Required files and docs present | **In progress** | [V-prior] `ZEARN_ACCEPTANCE.md` generated; criteria stay unverified | P3-01 | Checklist verified by tests, not only generated |

### Part 4 — Tool ecosystem and external integrations

**Completion condition:** ZEARN can use external tools within granted permissions.

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P4-01 | Universal tool registry | **In progress** | [Code] `MCP_SERVER_TYPES` in `mcpGateway.js` | — | One registry lists every tool, risk level and schema |
| P4-02 | Discovery and capability detection | **Not started** | [None] | P4-01 | Registry reports which tools are usable now |
| P4-03 | MCP integration | **In progress** | [Code] owner-scoped routes behind `resolveConversationIdentity`; approvals and audit tables; [V-now] http_api path validation | P1-04 | End-to-end approval flow tested with a real MCP server |
| P4-04 | VS Code integration | **Not started** | [None] searched server and client JS | P4-01 | Open a generated project in VS Code via extension or CLI |
| P4-05 | GitHub / developer platforms | **Not started** | [None] | P4-03 | Read-only first, write after approval |
| P4-06 | Adobe / creative tools | **Research** | [None]; vendor APIs and licences unchecked | P4-01 | Feasibility note before any code |
| P4-07 | Browser / web application use | **Not started** | [None] in product code | P13-04 | Approval-gated, domain allowlist |
| P4-08 | APIs, SDKs, CLI integrations | **In progress** | [Code] `http_api` tool | P4-01 | Each integration has schema and tests |
| P4-09 | Business / productivity software | **Not started** | [None] | P4-03 | Per-integration plan |
| P4-10 | Shared permission and auth for integrations | **In progress** | [Code] per-tool permission and approval tables | P13-01 | One consent screen for all integrations |

### Part 5 — Multi-agent intelligence

**Completion condition:** coordinated specialist work toward one project objective.

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P5-01 | Central executive agent | **In progress** | [V-prior] router picks one agent; `orchestrator.js` is a separate one-shot path | — | One entry point owns planning |
| P5-02 | Specialist agents | **In progress** | [Code] 15 agent prompts in `orchestrator.js`; keyword routing | P5-01 | Routing accuracy measured on a labelled set |
| P5-03 | Task decomposition and planning | **In progress** | [Code] task store and project tasks | P5-01 | Plan stored with steps and owners |
| P5-04 | Delegation and collaboration | **Not started** | [V-prior] no concurrent delegation found | P5-03 | Two agents work on separate files, results merge |
| P5-05 | Shared project context | **In progress** | [Code] project context passed to chat | P5-01 | Same facts visible to every agent |
| P5-06 | Agent-to-agent messaging | **Not started** | [None] | P5-04 | Message log with schema |
| P5-07 | Independent verification | **In progress** | [V-prior] project review status recorded | P3-07 | Verifier is a different run and sees only the output |
| P5-08 | Recovery when an agent fails | **In progress** | [V-prior] run retry routes | P3-10 | Failed step retried or escalated |
| P5-09 | Persistent project memory | **In progress** | [V-prior] memory exists; deletion/export lifecycle unproven | P12-02 | Delete request removes all copies |
| P5-10 | Progress reporting and human intervention | **In progress** | [V-prior] pause/cancel routes | P2-06 | User can stop any run in under 5 s |

> Caution: more agents is not automatically better. Add P5-04/P5-06 only when a single-agent baseline fails a benchmark that delegation fixes.

### Part 6 — Voice intelligence

**Completion condition:** reliable voice conversation and authorized commands.
**Part status:** *In progress, unverified.* `client/zearn-voice.html` (555 lines) uses the browser Web Speech APIs (`SpeechRecognition`, `speechSynthesis`) [Code]. No voice test file exists under `server/test` or `server/tests` [None].

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P6-01 | Audit current voice | **Not started** | [None] | — | Written test matrix: Chrome, Edge, Safari, Android, iOS |
| P6-02 | Microphone permission and device selection | **In progress** | [Code] browser prompt only | P6-01 | Denied / no-device / busy-device each show a clear message |
| P6-03 | Speech-to-text | **In progress** | [Code] browser engine; support varies by browser and may send audio to a vendor | P6-01 | Word error rate measured on 20 Uganda-accent samples |
| P6-04 | Text-to-speech | **In progress** | [Code] browser voices | P6-01 | Voice choice persists, long text chunked |
| P6-05 | Turn detection | **Research** | [None] | P6-03 | End-of-speech latency measured |
| P6-06 | Streaming voice replies | **Not started** | [None] | P6-04 | First audio within 1.5 s of first token |
| P6-07 | Interruption and cancel | **Not started** | [None] | P6-06 | Speaking stops within 300 ms of user speech |
| P6-08 | Push-to-talk / hands-free | **In progress** | [Code] check page | P6-02 | Both modes work; hands-free has visible indicator |
| P6-09 | Languages and accents | **Research** | [None] Luganda/English coverage unknown | P6-03 | Per-language accuracy table |
| P6-10 | Voice command routing | **Not started** | [None] | P6-03, P13-04 | Commands map to registry tools |
| P6-11 | Confirmation for consequential actions | **Not started** | [None] | P6-10 | Spoken action needs an on-screen confirm |
| P6-12 | Diagnostics and recovery | **Not started** | [None] | P6-01 | Self-test button reports mic, STT, TTS |

### Part 7 — Gesture interaction

**Completion condition:** approved gestures usable as an extra input method.
**Part status:** *In progress, unverified.* `client/vision-gesture.js` loads MediaPipe from a CDN and has a unit test (`visionGesture.test.js`) [Code]. No device-level acceptance recorded [V-prior].

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P7-01 | Hand tracking and landmarks | **In progress** | [Code] MediaPipe tasks | — | Runs at ≥15 fps on a mid-range phone |
| P7-02 | Configurable gestures | **In progress** | [Code] threshold 0.65 | P7-01 | Mapping saved per user |
| P7-03 | Temporal tracking | **Not started** | [None] | P7-01 | Swipe/hold distinguished from single frames |
| P7-04 | Calibration | **Not started** | [None] | P7-02 | Calibration step reduces false positives |
| P7-05 | Gesture → navigation/commands | **Not started** | [None] | P7-02, P13-04 | Only reversible UI actions at first |
| P7-06 | Confidence thresholds, accidental-trigger protection | **In progress** | [Code] threshold and interval constants | P7-04 | False-activation rate measured over 10 min idle |
| P7-07 | Visible "camera active" indicator | **Not started** | [None] confirmed in UI | P13-11 | Indicator always shown while camera is on |
| P7-08 | Offline-capable model files | **Not started** | [Code] model and WASM load from external CDNs | P7-01 | Self-hosted or documented dependency; privacy note |

### Part 8 — Computer, browser and phone control

**Completion condition:** operate authorized devices inside defined permissions.
**Part status:** *Not started.* The control agent is plan-only by design ("never pretend to execute") [Code].

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P8-01 | Local companion app | **Not started** | [None] | P13-01, P13-07 | Pairs with one account, signed and revocable |
| P8-02 | Authorized desktop control | **Not started** | [None] | P8-01 | Every action previewed and logged |
| P8-03 | Windows first | **Not started** | [None] (batch/PowerShell start scripts exist, not a companion) | P8-01 | Windows-only MVP |
| P8-04 | Browser navigation and interaction | **Not started** | [None] | P4-07 | Allowlisted domains |
| P8-05 | File and app access | **Not started** | [None] | P8-01 | Folder-scoped, read-only default |
| P8-06 | Android | **Research** | [None] | P8-01 | Feasibility note |
| P8-07 | iOS | **Research** | [None] | P8-01 | Feasibility note (App Intents limits) |
| P8-08 | Device pairing | **Not started** | [None] | P13-07 | Pair, rotate, revoke tested |
| P8-09 | Execution monitoring | **Not started** | [None] | P8-02 | Live action stream |
| P8-10 | Emergency stop | **Not started** | [None] | P8-02 | Hardware-independent kill, tested |
| P8-11 | Action logs | **Not started** | [None] | P8-02 | Tamper-evident log |
| P8-12 | Approval for consequential actions | **Not started** | [None] | P13-04 | No bypass path |

### Part 9 — Camera, sensors and environmental intelligence

**Completion condition:** interpret authorized sensor data and adapt on verified observations.
**Part status:** *Mostly not started.* Still-image vision works as request/response (`/api/vision/analyze`) [V-prior]. Continuous video is missing; Hikvision routes return HTTP 410 [V-prior]. A network-topology monitor exists but is not environmental sensing [Code].

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P9-01 | Sensor framework | **Not started** | [None] | P13-01 | Common schema for readings with timestamps and source |
| P9-02 | Webcams / IP cameras | **In progress** | [V-prior] browser capture of stills | P9-01 | Frame pipeline with rate limit |
| P9-03 | RTSP / ONVIF | **Not started** | [V-prior] relay missing; [None] in code | P9-01, P13-07 | Paired local relay, no public camera ports |
| P9-04 | Audio-event perception | **Not started** | [None] | P9-01 | Labelled test clips |
| P9-05 | Motion and object detection | **Research** | [None] | P9-02 | Precision/recall on a recorded set |
| P9-06…P9-12 | Environmental sensors, IMU, calibration, fusion, state estimation, anomaly detection, prediction | **Research** | [None] | P9-01 | Build one sensor end-to-end before generalizing |
| P9-13 | Simulation and replay | **Not started** | [None] | P9-01 | Recorded streams replay deterministically |
| P9-14 | Retention and privacy controls | **Not started** | [None] | P13-11 | Configurable retention, deletion proven |

> Uganda's data-protection law applies once cameras or microphones capture people. Treat consent, notice and retention as Part 13 work, not an afterthought. This is not legal advice; check the current Data Protection and Privacy Act requirements.

### Part 10 — Fruit-fly brain and neuroscience research

**Completion condition:** a research programme that tests biologically inspired approaches against baselines.
**Part status:** *Research, not started.* Only generic robotics/AI knowledge JSON exists in `knowledge/` [Code]; no FlyWire/FlyBody/NeuroMechFly code or data found [None].

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P10-01 | Reading programme (FlyWire, sensory, vision, memory, navigation, motor) | **Research** | [None] | — | Notes with citations you checked yourself |
| P10-02 | Reproduce one published simulation | **Research** | [None]; large downloads and compute need your approval | P10-01 | Reported result matches paper within stated error |
| P10-03 | Hypothesis → engineering experiment | **Research** | [None] | P10-02, P12-08 | Pre-registered metric and baseline |
| P10-04 | Adopt only reproducible gains | **Research** | [None] | P10-03 | Gain beats baseline on the frozen evaluation set |

> Honest note: no peer-reviewed result I can verify here shows a fly-connectome design improving a text-and-knowledge assistant. Treat Part 10 as science, not a feature dependency.

### Part 11 — Robotics and embodied intelligence

**Completion condition:** safe, controlled feedback loops in simulation, then hardware.
**Part status:** *Not started.* [None]

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P11-01 | Simulated environment | **Not started** | [None] | — | One simulator chosen with reasons |
| P11-02…P11-09 | Frameworks, world model, planning, motor interface, navigation, control, adapters, fault recovery | **Not started** | [None] | P11-01, P9-01 | Each gated by simulation pass |
| P11-10 | Simulation before hardware | **Not started** | [None] | all above | Written safety case |
| P11-11 | Hardware after safety validation | **Not started** | [None] | P11-10 | Physical emergency stop, supervised trial |

### Part 12 — Learning, memory and self-improvement

**Completion condition:** measured, controlled improvement; no unverified self-modification.

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P12-01 | Persistent memory | **In progress** | [V-prior] profiles, summaries, episodic memory; consent exists | — | Cross-account isolation test |
| P12-02 | Separate user / project / general knowledge | **In progress** | [V-prior] memory keyed mostly by `session_id` with legacy layers | P12-01 | Adversarial test: account A cannot read B |
| P12-03 | Retrieval with source tracking | **In progress** | [V-now] facts carry category/confidence; source URL stored only for curiosity facts [Code] | P1-03 | Every answer lists its supporting facts |
| P12-04 | Record outcomes and errors | **In progress** | [Code] `turnTrace.js`, provider attempt traces | P1-06 | Trace stored and queryable |
| P12-05 | Evaluation of experience | **In progress** | [V-now] retrieval benchmark (58 questions + 12 no-evidence) | — | Frozen holdout, expanded to ≥200 questions with Uganda-specific topics |
| P12-06 | Verified experience → reusable skills | **Not started** | [V-prior] none found | P12-05 | Skill promoted only if it passes the frozen holdout |
| P12-07 | Curated learning datasets | **In progress** | [V-prior] bounded curiosity engine; one cycle added 3 facts | P12-05 | Facts need citation and pass an evidence check |
| P12-08 | Evaluate candidate model improvements | **Not started** | [None] | P12-05 | A/B on frozen set |
| P12-09 | Specialized training | **Research** | [None]; needs GPUs and your approval for any download or spend | P12-08 | Only if retrieval + prompting plateau |
| P12-10 | Versioning (models, skills, prompts) | **Not started** | [None] | P12-06 | Every answer logs the versions used |
| P12-11 | Regression testing | **In progress** | [V-now] 338 tests; retrieval benchmark is opt-in | P1-05 | Benchmark thresholds enforced in CI |
| P12-12 | Rollback on regression | **Not started** | [None] | P12-10 | One command restores previous version |
| P12-13 | Block unverified self-modification | **In progress** | [V-prior] none present; policy only | — | Code-write tools disabled for the learning loop |

### Part 13 — Security, permissions and governance

**Runs in every phase.** **Completion condition:** ZEARN cannot exceed granted permissions; consequential actions are visible and auditable.

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P13-01 | Central permission manager | **In progress** | [Code] MCP permissions only; not applied to projects, voice, vision | — | One policy service all features call |
| P13-02 | Levels: read-only / reversible / high-impact | **In progress** | [Code] tools carry a `risk` field | P13-01 | Every tool classified; unclassified = denied |
| P13-03 | Ask before restricted access | **In progress** | [V-prior] MCP approvals | P13-01 | Covered for every integration |
| P13-04 | Ask before send / publish / deploy | **In progress** | [V-prior] MCP approvals; no deploy tool yet | P13-01 | No path skips approval |
| P13-05 | Stronger confirmation for destructive/financial | **Not started** | [None] | P13-04 | Typed confirmation |
| P13-06 | Permission revocation | **In progress** | [Code] permission set/remove routes | P13-01 | Revoked permission blocks next call |
| P13-07 | Secure device pairing | **Not started** | [None] | P13-01 | Short-lived pairing code, per-device keys |
| P13-08 | Protect keys and credentials | **In progress** | [V-now] MCP server listing now hides every `type:'password'` field, derived from the registry (4 tests; SQL checked on Postgres 16). [Code] secrets are still stored as plain JSON in the database, not encrypted at rest | — | Secrets encrypted at rest; never returned by APIs |
| P13-09 | Isolate project execution | **In progress** | [V-prior] external sandboxes opt-in | P3-06 | No host execution path |
| P13-10 | Audit logs | **In progress** | [V-prior] MCP audit; admin-only view | P13-01 | Cover every consequential action |
| P13-11 | Camera/mic activity indicators | **Not started** | [None] | P7-07 | Always visible |
| P13-12 | Prompt-injection protection | **In progress** | [Code] web evidence labelled untrusted in chat and curiosity; MCP medium/high calls need approval. [V-now] model-emitted tool calls are now shape-validated and capped at 5 per reply (5 tests). Still no red-team set, and low-risk tools run without approval | P12-05 | Red-team set of ≥50 injections; zero unapproved tool calls |
| P13-13 | Cloudflare rate limits (login, register, reset, AI endpoints) | **Not started** | [Code] app has an in-process limiter (login 8 per 10 min per IP); resets on restart; no Cloudflare rules inspected | — | Rules configured by you in the Cloudflare dashboard; I cannot access it |
| P13-14 | Bot protection and OWASP WAF | **Not started** | [None] | P13-13 | Managed ruleset on, log-only first |
| P13-15 | False-positive testing | **Not started** | [None] | P13-13 | Real-user login/chat flows pass with rules on |
| P13-16 | http_api credential-leak fix | **Verified** | [V-now] `httpApiPath.js`, 4 tests | — | Already done on branch |
| P13-17 | Credentialed GET risk level | **Research** | [Code] GET with Authorization currently low risk | P13-02 | Your decision: keep low, or require approval |

### Part 14 — Deployment, scalability and reliability

**Completion condition:** reliable within your hardware and budget; room to grow.

| ID | Feature | Status | Evidence | Depends | Acceptance |
|---|---|---|---|---|---|
| P14-01 | Cloud and local execution | **In progress** | [V-prior] local model gateway exists; not proven end-to-end | — | One real request through the gateway |
| P14-02 | Model cost and resource control | **In progress** | [Code] provider fallback chain; no per-user cost ledger | P1-06 | Cost per turn recorded |
| P14-03 | Provider health monitoring | **In progress** | [V-prior] diagnostics distinguish configured vs tested | — | Alert when all providers fail |
| P14-04 | Failure detection | **In progress** | [V-prior] `/health`, logs, metrics | P14-03 | Dependency-aware readiness |
| P14-05 | Backup and recovery | **Not started** | [None] DB backup config not inspected | — | Restore drill completed |
| P14-06 | Deployment verification | **In progress** | [V-prior] health check in CI; SHA match checked manually | P1-05 | Pipeline fails when deployed SHA ≠ pushed SHA |
| P14-07 | Rollback | **Not started** | [None] | P14-06 | Documented one-step rollback on Render and Pages |
| P14-08 | Usage and performance analytics | **In progress** | [V-prior] admin analytics, some browser-side only | P1-06 | Metrics come from server, not browser guesses |
| P14-09 | Local + cloud environments | **In progress** | [Code] start scripts, Dockerfile | — | Fresh-machine install passes |
| P14-10 | Install and maintenance docs | **In progress** | [Code] several overlapping guides (`SETUP_GUIDE.md`, `RUN_LOCAL.md`…) | — | One canonical guide |

---

## 5. Part 1 detailed cards (next to schedule)

### P1-05 — Tests and deploy checks
| Field | Content |
|---|---|
| Current status | **In progress** — branch fixes it; unmerged. [V-now] |
| Dependencies | none |
| Implementation | Merge `claude/hardening-on-main`: `npm test` includes `tests/*.test.js`; CI job runs `npm test` before deploy. |
| Permissions | Read/write repo; merging to `main` triggers deploy, so you decide when. |
| Tests | 338 pass / 0 fail locally; GitHub Actions run is the real proof. |
| Acceptance | Green Actions run on the PR; a deliberately broken test blocks the deploy job. |
| Cost/resources | Free CI minutes; ~1–2 min added. |
| Evidence | Commit `2bb2329`. |
| Rollback | Revert the workflow step; tests remain runnable locally. |

### P1-08 — Safe deploy script
| Field | Content |
|---|---|
| Current status | **Broken** [Code] — `git add -A && git commit && git push origin main` bypasses review and can commit secrets or scratch files. |
| Dependencies | none |
| Implementation | Replace with a script that refuses on a dirty tree, runs `npm test`, and pushes a branch, not `main`. |
| Permissions | Repo write. |
| Tests | Run on a clean tree, a dirty tree and a failing test. |
| Acceptance | All three cases behave as stated. |
| Cost/resources | None. |
| Evidence | to fill |
| Rollback | Restore the old script from git history. |

### P1-06 — Baselines
| Field | Content |
|---|---|
| Current status | **Not started** [None] |
| Dependencies | P1-05 |
| Implementation | Log per-turn latency, provider used, prompt chars, tokens; report p50/p95; record DB size and knowledge count. |
| Permissions | Read-only metrics; no user content stored. |
| Tests | Unit tests on the aggregator; one staged week of data. |
| Acceptance | One page showing today's numbers, so later work can be compared. |
| Cost/resources | Negligible. |
| Evidence | to fill |
| Rollback | Disable the logger flag. |

### P12-05 — Frozen evaluation set (pulled forward)
| Field | Content |
|---|---|
| Current status | **In progress** [V-now] — 58 + 12 questions written by me, thresholds tuned on them. |
| Dependencies | none |
| Implementation | You and one other person write ≥200 questions from topics your users ask (MUBS, Uganda business, coding, agriculture). Freeze a holdout nobody tunes against. |
| Permissions | None. |
| Tests | `server/eval/realCorpusBenchmark.mjs` reads the fixture; CI enforces a floor. |
| Acceptance | Numbers reported with the holdout kept separate; floor set below the current score. |
| Cost/resources | A few hours of human time. |
| Evidence | Fixture at `server/eval/fixtures/retrieval-benchmark.json`. |
| Rollback | Keep the previous fixture version in git. |

---

## 6. Recommended order of work (next 4 steps)

1. **Review and merge the hardening branch** (P1-03, P1-04, P1-05, P1-07). Watch the first Actions run.
2. **Fix the deploy script** (P1-08) and run `npm audit` (P1-09).
3. **Build the frozen evaluation set** (P12-05) and the baseline dashboard (P1-06).
4. **Voice audit** (P6-01) with a real-device test matrix, since your roadmap lists voice repair and it is the cheapest "verified" win among the interaction parts.

Everything in Parts 8–11 waits until Parts 1, 5 and 13 meet their completion conditions.

---

## 7. Known limits of this document

- Statuses tagged [V-prior] come from the 2026-10-22 audit and were not re-run.
- Production (Render, Cloudflare, Supabase/Postgres, GitHub Actions) was not inspected.
- "Not started" means I searched and found nothing, not proof of absence.
- Costs are qualitative; I did not price providers or hosting.
- Nothing here has been reviewed by anyone but the author.
