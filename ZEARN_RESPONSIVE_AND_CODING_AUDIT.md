# ZEARN Responsive Workspace and Coding Engine Audit

**Audit date:** 2026-10-31
**Repository:** `F:\ZEARN-AI`
**Baseline commit:** `7fdf563` (working tree clean at audit start)
**Scope:** responsive interface, coding workspace, execution and preview, agent workflow, delivery artifacts, model reporting, security boundaries.
**Companion documents:** `ZEARN_IMPLEMENTATION_ROADMAP.md`, `ZEARN_IMPLEMENTATION_PROGRESS.md`, `docs/audit/ZEARN_CAPABILITY_MATRIX.md`, `docs/architecture/PROJECT_RUNTIME_DECISION.md`.

> **Status note (2026-10-31):** this document is the baseline audit at `7fdf563` and is kept as written. The shell findings R-01…R-14 were addressed in Phase 1 revision 1 (`4b39a22`) and revision 2 (side rail, phone default, service-worker stamping); the current measured state is in `ZEARN_RESPONSIVE_TEST_REPORT.md`, not here. Coding-workspace, execution, delivery and provider findings below remain current unless the progress document says otherwise.

## How findings were established

| Label | Meaning |
|---|---|
| `[CODE]` | Established by reading the current source at the commit above and citing file:line. |
| `[TEST]` | Established by running a command in this session; the output is quoted. |
| `[DOC]` | Established from an existing repository document, not re-verified in this session. |
| `[NOT RUN]` | No device, browser or provider test was performed in this session. These items are marked NEEDS TESTING rather than guessed. |

Baseline command and result `[TEST]`:

```
cd server && npm test
# tests 504   # pass 504   # fail 0   # duration_ms 57959.2527
```

This is a backend/source test result. It does **not** prove any screen renders correctly on a phone, tablet or desktop browser.

Status vocabulary is the one mandated by the brief: **VERIFIED WORKING**, **PARTIALLY WORKING**, **BROKEN**, **NOT IMPLEMENTED**, **BLOCKED**, **NEEDS TESTING**.

---

## 1. Answers to the eight required questions

### 1.1 What already works

- **Conversation shell and routing.** Eight destinations are real buttons in one nav (`client/index.html:1000-1016`), the hash router writes `view/project/conversation/pane/file`, and the shell has a light/dark token layer, reduced-motion handling (`client/index.html:894`), and a conversation-first Home. `[CODE]`
- **Project generation, static validation and ZIP packaging.** `server/projectBuilder.js` normalises files, rejects path escapes and hardcoded credential shapes (`:235`), and enforces size limits; `addProjectAcceptanceReport` writes `ZEARN_ACCEPTANCE.md` (`:216-223`). ZIP artifacts are stored and downloadable (`server/index.js:1609`, `server/serverPatch.js:264`). `[CODE]` `[DOC: capability matrix says VERIFIED]`
- **Secret scanning before hosting/export.** `server/projectPreview.js:58` calls `assertNoSecretsForHosting` over the previewable file set, and the build path runs `scanProjectFilesForSecrets` before packaging (`server/index.js:2899`). Findings never include the matched value (`server/projectSecretScan.js:1-11`). `[CODE]`
- **Static preview with a real sandbox policy.** `createProjectPreview` serves dependency-free sites from memory (`server/projectPreview.js:34-69`), and responses carry a `sandbox allow-scripts; connect-src 'none'` CSP (`server/serverPatch.js:247`). `[CODE]`
- **Isolated execution path exists.** Generated code is never `child_process`-executed in the Express process (no such import in `server/index.js`). Execution goes through Daytona/E2B adapters (`server/index.js:211-214`) behind an explicit gate (`server/projectRuntimeSelector.js:45-85`). `[CODE]`
- **Provider credentials and diagnostics.** Provider status, configuration errors, last-test state and unsupported-credential notes are returned by `server/aiProviders.js`, exercised by the 504-test suite. Grok accepts `GROK_API_KEY` or `XAI_API_KEY`; Cursor is detected but never routed. `[CODE]` `[TEST]`
- **Auth and rate limiting.** Login/register/MFA are behind `authLimiter` (8 attempts / 10 min / IP, `server/index.js:352-357`), chat behind `chatLimiter` (30 / min / session, `:359-364`), plus `checkRateLimit` in `server/securitySystem.js:155`. `[CODE]`
- **Run evidence model.** Runs are stored with statuses `queued, running, paused, blocked, completed, failed, cancelled` (`server/projectRunStore.js:5`), with cancel/pause routes and a capped evidence pane that only fills from server events (`client/index.html:1124`). `[CODE]`

### 1.2 What is broken

1. **Mobile keyboard hides the composer.** The app is locked to `height:100%; overflow:hidden` (`client/index.html:78`) and there is no `visualViewport` listener anywhere in the client. On iOS the layout viewport does not shrink when the keyboard opens, so the bottom-anchored composer is covered. No `interactive-widget=resizes-content` hint and no `100dvh` app height. **BROKEN — Critical.**
2. **Safe-area insets are ignored.** The viewport meta is `width=device-width,initial-scale=1` (`:5`) without `viewport-fit=cover`, and the stylesheet contains no `env(safe-area-inset-*)`. The fixed bottom rail (`:867`) and composer can sit under a home indicator or a notch. **BROKEN — High.**
3. **The mobile "Ask" tab opens an empty 62%-tall sheet over the conversation.** At ≤900 px the workpane becomes `position:fixed; inset:auto 0 56px 0; height:min(62%,480px)` (`:873`); `data-pane="ask"` forces it visible (`:874`) while hiding its body (`:875`). The result is a blank sheet covering the composer. **BROKEN — High.**
4. **The mobile workspace removes the conversation instead of reflowing it.** For non-ask panes, `#main` is hidden entirely (`:876`) while the sheet stays 62% tall, leaving a dead band and no composer. **PARTIALLY WORKING — High.**
5. **The Models screen cannot show model identities.** It explains "which providers ZEARN can route a request to" (`client/index.html:3924`) and renders configured/unconfigured provider rows only; it never lists the model id per provider, which is why `groq`, `grok` and `groq_2` appear but their models do not. **PARTIALLY WORKING — Medium.**

### 1.3 What is incomplete

- **File workspace is read-only by design.** The Files pane loads `/api/projects/:id/source` and prints: "ZEARN has no file-write endpoint yet, so edits are not possible here" (`client/index.html:3312`). The full-source dialog is also read-only (`:1278`).
- **No editor, no file CRUD, no search, no rename/delete, no multi-file editing, no file-level history or restore.** The API exposes only `POST /api/files/generate`, `GET /api/files/list`, `GET /api/files/download/:filename` (`server/index.js:3099-3136`) plus project source reads.
- **Terminal is not implemented.** There is no terminal route and no shell endpoint. The sandbox runtimes accept only four fixed commands: `npm test`, `npm run build`, `npm run lint`, `python -m unittest` (`server/e2bProjectRuntime.js:19`, `server/daytonaProjectRuntime.js:20`). `npm install`, `npm run dev`, package-manager detection and process restart are absent.
- **Interactivity is opt-in and off by default.** Execution requires `ZEARN_PROJECT_EXECUTION_ENABLED=true`, a monthly budget and a concurrency limit (`server/projectRuntimeSelector.js:63-70`); otherwise runs are `blocked` with a reason. Nothing auto-starts a paid sandbox.
- **Agent workflow is not the mandated nine-stage machine.** Statuses are run-level (`queued…cancelled`), not `UNDERSTAND → PLAN → INSPECT → IMPLEMENT → EXECUTE → TEST → DEBUG → VERIFY → PACKAGE`, and there is no automatic failure→fix→retest loop. There is no dependency field on tasks (`server/taskStore.js` has no `depends`).
- **Delivery is a one-shot generation.** The builder writes a fresh file set per request; it cannot inspect and patch an existing project, so "add one feature" regenerates the project.
- **No cost/usage tracking.** No `prompt_tokens`/`completion_tokens`/cost fields exist in the server modules, so per-task spend cannot be reported.

### 1.4 Why mobile is inferior to desktop

**Root cause: the layout is a desktop three-column shell with overlay fallbacks, not a responsive reflow.**

- Desktop gets two real regions: `#main` (conversation) and `#workpane` (460 px, 360 px below 1100 px) with a drag splitter (`client/index.html:715`, `:864`, `:1106`, `:3070`).
- Below 900 px the same workpane is repainted as a fixed bottom sheet (`:873`) that **overlays** rather than participates in layout. Tabs live inside the sheet, so opening Files or Preview necessarily hides the conversation (`:876`) and its composer.
- The viewport is treated as a fixed rectangle (`height:100%`, `overflow:hidden`), with no dynamic viewport unit, no visual-viewport tracking and no safe-area padding. Hardware differences that phones introduce — keyboard, home indicator, notch, browser chrome — are all unhandled.
- Touch sizing is desktop-derived: `.wp-tab` is 32 px (`:717`), `.send-btn` 36 px (`:267`), rail buttons cap at 48 px (`:883`). Several are below the 44×44 px touch recommendation.
- The nav rail is a bottom bar with 8 destinations; at ≤560 px labels are removed and each item is `max-width:48px` (`:881-887`). It fits, but discoverability and target size degrade at 320 px.

Consequence: on a phone the app behaves like a desktop app squeezed into a viewport, exactly the outcome the brief prohibits.

### 1.5 Why coding tasks are unreliable

**Root cause: ZEARN has a project *generator* and a static *validator*, but no iterative *workspace*.**

1. The only write path is full-set generation: a model emits JSON files, `normalizeProjectFiles` validates them, and the set is packaged. There is no read-inspect-patch cycle over saved files, so a small change means regenerating everything (and risking unrelated files).
2. There is no editor or write API, so neither the user nor the agent can make a targeted, reviewable edit after the first generation.
3. The optional execution check runs **one** whitelisted command for 60 s (`e2bProjectRuntime.js:19,80-86`); it does not install dependencies, start a dev server, watch logs or re-run after a fix.
4. Validation is static: manifest shape, paths, size, scaffold markers (`server/projectBuilder.js:295,322`). Placeholder detection helps, but "no TODO" is not "the feature works".
5. Caps (50 files static preview, 5 MB project) and a one-shot model call encourage minimal scaffolds rather than a complete application with real flows.
6. The agent is asked to "review" its own output (`reviewProvider` at `server/index.js:967-977`), but there is no executable regression gate that must pass before completion is reported. `reviewDeliveryText` explicitly says "Independent review was unavailable; quality review is unverified" when it fails — honest, but not a test.

### 1.6 Why project previews are insufficient

**Root cause: preview supports only two narrow shapes, and the UI has no fallback renderer.**

- **Static preview** requires a root `index.html`, no package dependencies, ≤50 files, ≤3 MiB (`server/projectPreview.js:13-14,38-57`). A React/Vite/Next/Express/Python project is declined by design.
- **Isolated preview** is E2B-only, Vite-only, needs `E2B_API_KEY` **and** a separate `E2B_PROJECT_PREVIEW_TEMPLATE`, a budget, a concurrency limit and the execution flag; TTL is capped at 600 s (`server/e2bProjectPreview.js:16,30-39`). It is never started automatically (`server/projectPreviewRouting.js:isolatedRuntimeSentence`).
- **Why users see source or JSON instead of an app:** when the static runtime is declined, the honest outcome is "no preview" plus a reason (`server/index.js:2959-2969`). But the only full-file surface is the read-only source dialog (`client/index.html:1278`), and preview assets are served with their own MIME type (`server/serverPatch.js:246`). Opening `package.json` from the preview origin therefore shows JSON text, and a project with no `index.html` shows a plain-text 404, not an application.
- **No framework-aware dev server, no port discovery, no console/network capture, no device-size frames, no build-log view, no history view.** Runtime error capture is limited to preview status fields.

### 1.7 Exact files and services requiring modification

| Area | Files (current) | Change needed |
|---|---|---|
| Responsive shell | `client/index.html` (markup + inline CSS/JS), `server/index.html` (byte-identical copy kept by `server/fix.cjs`) | viewport meta, dynamic height, safe areas, mobile/tablet/desktop layout modes, touch sizing, dialog constraints, preview frames |
| Mobile workspace | `client/index.html` (`.wp-*`, `selectPane`, `applyRoute`) | replace overlay sheet with a full-height tabbed workspace below 900 px; never hide the composer without a way back |
| Project files | new `server/projectFileRoutes.js` + `server/projectFileStore.js`, `server/index.js`, `server/projectStore.js` | read/write/create/rename/delete/search per project, with confirmation and audit |
| Editor | `client/index.html` (new editor module) | syntax highlighting, save/restore, unsaved indicator, mobile behaviour |
| Execution | `server/projectRuntimeExecution.js`, `server/e2bProjectRuntime.js`, `server/daytonaProjectRuntime.js`, `server/projectRunRoutes.js` | project-declared commands, install step, stdout/stderr streaming, timeout/limits, restart/stop |
| Preview | `server/projectPreviewRouting.js`, `server/e2bProjectPreview.js`, `server/serverPatch.js`, `client/index.html` | framework detection for Vite/Next/Node/Python, port capture, console capture, device frames, build log, history |
| Agent workflow | `server/orchestrator.js`, `server/agentRouter.js`, `server/projectRunStore.js`, `client/index.html` | explicit 9-stage plan, dependency tracking, retry, failure→fix→retest |
| Delivery | `server/docAgent.js`, `server/artifactStore.js`, `client/index.html` | README/.env.example enforcement, meaningful names, project overview, reopen |
| Models | `server/aiProviders.js`, `server/modelRegistry.js`, `client/index.html` | per-provider model ids, active model per task, fallback notices, usage/cost |
| Security | `server/securitySystem.js`, `server/index.js`, `.github/workflows/deploy.yml` | audit-log repair (F-14), dependency audit, preview/file path tests |
| Infrastructure | Render env, Neon schema (additive only, with approval), Cloudflare rules | no change without owner approval; document cost |

**Services involved:** Render (Express), Neon/PostgreSQL, Cloudflare Pages (client), optional E2B/Daytona sandbox, provider APIs. No new paid service is required by this plan.

### 1.8 Safest implementation order

1. **Phase 0 (this document):** audit, baseline, checkpoint. *Gate: audit merged; suite green.*
2. **Phase 1 — responsive foundation:** shell layout modes, keyboard/safe-area, mobile workspace tabs, touch sizing, dialogs. *Gate: 320/360/375/390/430/768/1024/1280/1440/1920 px, portrait + landscape, no horizontal overflow, composer reachable, no clipped controls.*
3. **Phase 2 — coding workspace:** per-project file store, CRUD + confirmation, search, editor, unsaved state, history. *Gate: create/edit/rename/delete/recover a file; tests cover path escape and ownership.*
4. **Phase 3 — execution and preview:** project-declared commands, install, logs, port discovery, preview views and device frames. *Gate: a representative Vite app builds, starts and renders; failures show real stderr.*
5. **Phase 4 — autonomous engineering:** nine-stage plan, dependency graph, retry, debug loop. *Gate: Test B and Test C pass with recorded evidence.*
6. **Phase 5 — delivery:** project overview, exports with docs and `.env.example`, reopen. *Gate: exported ZIP runs from a clean directory.*
7. **Phase 6 — models:** model ids, per-task attribution, fallback notices, usage. *Gate: displayed provider/model matches the server's actual routing record.*
8. **Phase 7 — security and cross-device:** full viewport matrix, path/HTML/secret tests, dependency audit, release report. *Gate: all prior gates re-run; outstanding failures documented.*

Each phase is kept small enough to inspect and revert independently. No phase starts before the previous gate is recorded in `ZEARN_IMPLEMENTATION_PROGRESS.md`.

---

## 2. Finding register

Severity: **Critical** = blocks the stated mission; **High** = major user-visible failure or trust risk; **Medium** = degraded but usable; **Low** = polish.

### 2.1 Responsive interface

| ID | Finding | Status | Evidence | Root cause | Severity | Proposed solution |
|---|---|---|---|---|---|---|
| R-01 | Keyboard covers the composer on phones | BROKEN | `client/index.html:5` (no `interactive-widget`), `:78` (`height:100%;overflow:hidden`), no `visualViewport` anywhere | App is sized to the layout viewport | Critical | `viewport-fit=cover, interactive-widget=resizes-content`; track `visualViewport` into `--app-h`; `100dvh` fallback; scroll composer into view on focus |
| R-02 | Bottom rail/composer ignore safe areas | BROKEN | `:5`, `:867`, no `env(safe-area-inset-*)` in file | Fixed offsets assume zero insets | High | Safe-area padding via `max()` on rail, composer and sheets |
| R-03 | "Ask" tab renders an empty bottom sheet | BROKEN | `:873-875` | Desktop hide rule re-enabled as overlay without collapsing height | High | Below 900 px, Ask = conversation surface; workpane only mounts when a data pane is active |
| R-04 | Workspace panes hide the conversation on phones | PARTIALLY WORKING | `:873`, `:876` | Panels are overlays, not a reflowing layout | High | Full-height mobile workspace with tabs: Conversation / Files / Preview / Progress; explicit back |
| R-05 | Touch targets below 44 px | NEEDS TESTING | `:267` (36 px), `:717` (32 px), `:883` (max 48 px) | Desktop sizing reused | Medium | `@media (pointer:coarse)` floor of 44 px, spacing accordingly |
| R-06 | No tablet-specific layout | PARTIALLY WORKING | only `--workpane-w:360px` at `:864` | Single breakpoint strategy | Medium | 768–1100 px: collapsible rail + split conversation/workspace; test both orientations |
| R-07 | Desktop lacks explorer/editor/terminal/log panels | PARTIALLY WORKING | `#workpane` tabs are ask/progress/files/preview only (`:1108-1125`); splitter `:1106` | Panels were never built | Medium | Add workspace modes in Phases 2–3, user-selected visibility, full-screen |
| R-08 | No responsive preview frames or full-screen preview | NOT IMPLEMENTED | no size switcher in client; only iframe note | Preview minimal | Medium | Device width switcher + full-screen route in Phase 3 |
| R-09 | Dialog viewport fit unverified | NEEDS TESTING | `.project-source-dialog{height:90dvh}` at `:191`; other dialogs have no max-height | No shared dialog rule | Medium | Shared max-height/scroll rule; test at 320×568 and landscape |
| R-10 | Rail labels disappear on phones | PARTIALLY WORKING | `:881-887` (`font-size:0`) | Eight destinations cannot fit with labels | Low | Keep icons + aria-label; add a short visible label at ≥360 px or a "More" sheet |
| R-11 | Horizontal overflow across widths unmeasured | NEEDS TESTING | `#main{min-width:320px}` at `:710`; `.msg pre{overflow-x:auto}` at `:238` | No browser run yet | High | Measure `scrollWidth > clientWidth` at every gate width; fix offenders |
| R-12 | Orientation change unverified | NEEDS TESTING | no `orientation` media query | No mobile run yet | Medium | Test portrait/landscape at 360, 390, 768, 1024 |
| R-13 | Reduced motion respected | VERIFIED WORKING | `:894-898` | — | — | Keep |
| R-14 | Two navigation surfaces at ≤700 px | PARTIALLY WORKING | drawer `:889` plus bottom rail `:867` | Legacy sidebar kept alongside new rail | Low | One navigation per breakpoint; drawer only for project/conversation lists |

### 2.2 Coding workspace

| ID | Finding | Status | Evidence | Root cause | Severity | Proposed solution |
|---|---|---|---|---|---|---|
| W-01 | Saved source can be browsed read-only | PARTIALLY WORKING | `client/index.html:3292-3312`; source route `server/index.js:1593`; dialog `:1278` | No write API | High | File store + editor (Phase 2) |
| W-02 | No file editing | NOT IMPLEMENTED | UI states it at `:3312` | No write endpoint | Critical | `PUT/PATCH /api/projects/:id/files/*` with validation, ownership, audit |
| W-03 | No create/rename/delete/search | NOT IMPLEMENTED | only generate/list/download (`server/index.js:3099-3136`) | — | Critical | CRUD + search endpoints; delete requires explicit confirmation |
| W-04 | Multi-file editing absent | NOT IMPLEMENTED | no editor at all | — | High | Editor tabs with dirty-state tracking |
| W-05 | File history/restore absent | NOT IMPLEMENTED | run checkpoints hold metadata only (`server/projectRunStore.js`) | Runs are not snapshots | High | Per-save revisions with restore; cap retention |
| W-06 | Generation is full-set, not incremental | PARTIALLY WORKING | `server/projectBuilder.js:216-246`; builder writes a new file set | No inspection/patch loop | High | Read current files into prompt; emit patches; preserve untouched files |
| W-07 | No terminal | NOT IMPLEMENTED | no route/import; allow-list `e2bProjectRuntime.js:19` | Sandbox intentionally narrow | High | Isolated command channel with allow-listed commands, streaming, timeouts |
| W-08 | Execution gate defaults to closed | PARTIALLY WORKING | `projectRuntimeSelector.js:63-70` | Cost/security policy | Medium | Keep gate; surface exact blocking reason and local option; never auto-charge |
| W-09 | No restart; cancel/pause only | PARTIALLY WORKING | run actions `server/index.js:1591`; preview stop `server/serverPatch.js:221` | Lifecycle minimal | Medium | Restart = new run with same inputs; keep old run for comparison |
| W-10 | Build/test output truncated and ungrouped | PARTIALLY WORKING | 12,000-char redacted output `server/index.js:2892` | Single event, no log pane | Medium | Dedicated build-log view with pagination |
| W-11 | No unsaved-change indicators | NOT IMPLEMENTED | no editor | — | Medium | Part of Phase 2 |
| W-12 | Workspace state survives reload via URL | VERIFIED WORKING | hash route + `data-*` state (`client/index.html:3924` area, `applyRoute`) | — | — | Keep |

### 2.3 Preview

| ID | Finding | Status | Evidence | Root cause | Severity | Proposed solution |
|---|---|---|---|---|---|---|
| P-01 | Dependency-free static preview | VERIFIED WORKING | `server/projectPreview.js:34-69`, CSP `server/serverPatch.js:247`, 50/3 MiB limits | — | — | Keep |
| P-02 | Only Vite is supported by the isolated preview | PARTIALLY WORKING | `server/e2bProjectPreview.js`; routing note in `projectPreviewRouting.js` | Single template, single build tool | High | Framework adapter: Next/Node/Python start commands, per-stack readiness probe |
| P-03 | Non-previewable projects show text or nothing | PARTIALLY WORKING | `server/index.js:2959-2969`; source dialog `:1278`; MIME served at `serverPatch.js:246` | No fallback renderer or dedicated "not previewable" state | High | Explicit state in Preview pane with detected stack and next action; never present source as a preview |
| P-04 | Views: Preview, Files, Progress exist; Source is a dialog; no Terminal/Build/History | PARTIALLY WORKING | `:1108-1125`, `:1278` | Panels not built | High | Add the six mandated views |
| P-05 | Open preview in a new tab | NEEDS TESTING | preview URL is emitted (`server/index.js:2955`) | Link behaviour not verified | Low | Verify and add an explicit action |
| P-06 | No device-size preview | NOT IMPLEMENTED | no switcher | — | Medium | Mobile/tablet/desktop frames |
| P-07 | Runtime console errors not captured | PARTIALLY WORKING | only preview status fields | No log channel from sandbox | Medium | Stream stdout/stderr and browser console where possible |
| P-08 | Refresh after edit is manual | PARTIALLY WORKING | refresh/stop buttons `client/index.html:2118-2137` | No change-detection | Medium | Auto-refresh on successful save/build |
| P-09 | Preview isolation and secret refusal | VERIFIED WORKING | CSP `serverPatch.js:247`; `assertNoSecretsForHosting` `projectPreview.js:58` | — | — | Keep; add path-traversal tests |

### 2.4 Agent workflow and quality

| ID | Finding | Status | Evidence | Root cause | Severity | Proposed solution |
|---|---|---|---|---|---|---|
| A-01 | Orchestrator exists but is not a mandated stage machine | PARTIALLY WORKING | `server/orchestrator.js`, `server/agentRouter.js`; run statuses `projectRunStore.js:5` | Statuses are transport-level | High | Persist the nine stages as run checkpoints; UI renders them |
| A-02 | No task dependency graph | NOT IMPLEMENTED | `server/taskStore.js` has no dependency field | Tasks are flat | Medium | Add `depends_on`, block execution until satisfied |
| A-03 | No automatic debug loop | NOT IMPLEMENTED | single check call `server/index.js:2860-2867` | No retry on failure | High | On real failure: capture stderr → propose patch → apply → re-run failed check |
| A-04 | Progress is event-driven, not fabricated | VERIFIED WORKING | pane note `client/index.html:1124`; `paintProgressNote` `:3289` | — | — | Keep; extend to new stages |
| A-05 | Verification is review + static checks, not a test gate | PARTIALLY WORKING | review at `server/index.js:967-977`; acceptance text `:2971-2983` | Execution optional and gated | High | Make "verified" require a passing executed check, else say "tested" / "unverified" |
| A-06 | Completion report exists but is prose | PARTIALLY WORKING | `executionDeliveryText` `:2977-2983`; `ZEARN_ACCEPTANCE.md` | No structured artifact | Medium | Structured JSON report + rendered overview |

### 2.5 Delivery and artifacts

| ID | Finding | Status | Evidence | Root cause | Severity | Proposed solution |
|---|---|---|---|---|---|---|
| D-01 | ZIP packaging and download | VERIFIED WORKING | `server/docAgent.js` archive; `server/index.js:1609` | — | — | Keep |
| D-02 | Secret scan before export/hosting | VERIFIED WORKING | `server/index.js:2899`, `server/projectPreview.js:58` | — | — | Keep; add tests for `.env` and key files |
| D-03 | README/setup/deploy docs guaranteed | NEEDS TESTING | generated set varies; `ZEARN_ACCEPTANCE.md` only | No template enforcement | Medium | Require `README.md` + `.env.example` (no values) in validation |
| D-04 | Meaningful artifact names | PARTIALLY WORKING | `deriveDocTitle` in `server/index.js` | Title derivation heuristic | Low | Slug + timestamp + project name |
| D-05 | Reopen a project | PARTIALLY WORKING | projects/runs/source/artifacts APIs; Projects screen | No unified overview | Medium | Project overview with status, stack, last run, actions |
| D-06 | Import an existing project | PARTIALLY WORKING | upload paths feed doc agent, not the project store | No project import | High | ZIP import → file store, with scan and size limits |

### 2.6 Models and routing

| ID | Finding | Status | Evidence | Root cause | Severity | Proposed solution |
|---|---|---|---|---|---|---|
| M-01 | Provider status and configuration errors | VERIFIED WORKING | `server/aiProviders.js`; 504 tests `[TEST]` | — | — | Keep |
| M-02 | Models screen shows providers, not model ids | PARTIALLY WORKING | `client/index.html:3924`, `:3700-3720` | Screen renders provider rows only | Medium | Show configured model id and capabilities per provider; label unverified |
| M-03 | Per-task routing exists but attribution is buried | PARTIALLY WORKING | `modelRouter.js`, `taskRouter.js`; stage badge `client/index.html:1615` | Attribution inside progress events | Medium | Per-response model/provider line + run report |
| M-04 | Fallback is recorded, not announced | PARTIALLY WORKING | `finishTurn` trace `server/index.js:1074`; diagnostics `:2189` | No user-facing notice | High | Emit a visible fallback notice with original and fallback provider |
| M-05 | Provider health checks | PARTIALLY WORKING | last-test state in `aiProviders.js`; Admin diagnostics | Manual test only | Low | Scheduled health probe with no paid generation |
| M-06 | Usage and cost tracking | NOT IMPLEMENTED | no token/cost fields found in server modules | Never implemented | Medium | Record provider-reported usage when available; never estimate silently |
| M-07 | Cursor is deliberately not a chat provider | VERIFIED WORKING | `getUnsupportedCredentials` in `server/aiProviders.js`; tests | Its APIs are not inference APIs | — | Keep; surface only in admin diagnostics |

### 2.7 Security and reliability

| ID | Finding | Status | Evidence | Root cause | Severity | Proposed solution |
|---|---|---|---|---|---|---|
| S-01 | Authentication and sessions | VERIFIED WORKING | existing audits `[DOC]`; tests `[TEST]` | — | — | Keep |
| S-02 | Rate limiting | VERIFIED WORKING | `server/index.js:352-364`, `securitySystem.js:155` | — | — | Keep; add file/terminal endpoints when built |
| S-03 | Generated code never runs in the backend | VERIFIED WORKING | no `child_process` in `server/index.js`; runtime adapters `:211-214` | — | — | Keep invariant |
| S-04 | Preview sandbox CSP | VERIFIED WORKING | `server/serverPatch.js:247` | — | — | Keep; add regression test |
| S-05 | Secrets never returned by diagnostics | VERIFIED WORKING | `modelConfiguration.test.js` sentinel tests `[TEST]` | — | — | Keep |
| S-06 | Audit logging source is ambiguous | BLOCKED | prior finding F-14; `mcp_audit_log` definitions conflict | Needs schema decision/owner approval | High | Resolve with an additive migration after approval |
| S-07 | File path traversal coverage for new endpoints | NEEDS TESTING | no new endpoints yet | — | High | Must-have tests for every new file route |
| S-08 | Approval flow for consequential actions | PARTIALLY WORKING | progress pane approvals (`renderApprovals`) | No terminals/deploy yet | Medium | Route delete/terminal/deploy through approvals |
| S-09 | Dependency vulnerability checks in CI | NOT IMPLEMENTED | CI installs with `npm ci` but no audit step (`.github/workflows/deploy.yml:148`) | — | Medium | Add `npm audit --omit=dev` gate (report, not auto-fix) |
| S-10 | Cloudflare bot/WAF configuration | BLOCKED | cannot inspect the account | External state | Medium | Owner verifies rules against real traffic |
| S-11 | Owner isolation of projects/runs | PARTIALLY WORKING | `resolveConversationIdentity` on routes; matrix says PARTIAL `[DOC]` | Ownership model split across tables | High | Add cross-owner access tests; close gaps before file writes |

---

## 3. Baseline evidence recorded in this session

| Check | Command | Result | Label |
|---|---|---|---|
| Working tree | `git status --porcelain` | empty at `7fdf563` | `[TEST]` |
| Backend suite | `cd server && npm test` | 504 tests, 504 pass, 0 fail, 57.96 s | `[TEST]` |
| Browser layout matrix | — | not run | `[NOT RUN]` |
| Real preview of a generated app | — | not run (requires configured sandbox/paid provider) | `[NOT RUN]` |
| Production/Cloudflare/Render state | — | not contacted; `gh` unauthenticated | `[NOT RUN]` |

The 504-test pass is consistent with the previous session's run; no test was skipped or altered for this audit.

---

## 4. What this audit does not claim

- It does not claim any viewport renders correctly. Css evidence is cited, but the mandated device matrix has not been executed yet.
- It does not claim the sandbox or preview can build a real application; that requires an authorized, configured provider and is deferred to the Phase 3 gate.
- It does not claim the Models screen is wrong. It is accurate at the provider level; it simply does not display model identities.
- It does not propose removing any existing feature. Every recommendation adds a capability or corrects a layout defect.
- It does not authorize deployment, production database changes or paid usage.

---

## 5. Immediate Phase 1 scope (next gate)

Phase 1 touches only the shell and its responsive CSS/JS, and is reversible in one commit:

1. Viewport meta: `viewport-fit=cover, interactive-widget=resizes-content`.
2. Dynamic app height from `visualViewport`, with `100dvh` fallback.
3. Safe-area padding on rail, composer and sheets.
4. Mobile layout: Ask = conversation; workpanes become a full-height tabbed workspace; composer always reachable.
5. Touch sizing at `pointer:coarse`.
6. Shared dialog viewport constraints.
7. Mirror `client/index.html` → `server/index.html` and verify byte identity (`server/fix.cjs` publishes the server copy).

Acceptance gate for Phase 1 is the full viewport list at 320/360/375/390/430/768/1024/1280/1440/1920 px, portrait and landscape, with measured `scrollWidth <= clientWidth`, a reachable composer, and no clipped navigation. Results will be recorded in `ZEARN_RESPONSIVE_TEST_REPORT.md`.
