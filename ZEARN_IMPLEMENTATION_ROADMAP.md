# ZEARN Implementation Roadmap

**Created:** 2026-10-31
**Baseline commit:** `7fdf563`
**Source of scope:** `ZEARN — RESPONSIVE WORKSPACE & AUTONOMOUS CODING ENGINE UPGRADE` (Parts 1–14).
**Audit:** `ZEARN_RESPONSIVE_AND_CODING_AUDIT.md`.

## Status at a glance

| Phase | Objective | Status | Gate evidence |
|---|---|---|---|
| 0 | Audit, baseline, checkpoint | **Complete** | Audit document; 504/504 suite at baseline |
| 1 | Responsive foundation | **Implemented, gate measured; two verification items outstanding** | `ZEARN_RESPONSIVE_TEST_REPORT.md`; 506/506 suite |
| 2 | Coding workspace (files + editor) | Not started | — |
| 3 | Execution and live preview | Not started | — |
| 4 | Autonomous engineering | Not started | — |
| 5 | Project delivery | Not started | — |
| 6 | Model routing and reliability | Not started | — |
| 7 | Security and cross-device release | Not started | — |

No phase is marked complete unless its gate has recorded evidence. Phase 1 is deliberately not called complete: the layout gate passed in a Chromium iframe harness, but real iOS/Android keyboard behaviour and modal content were not exercised on hardware.

## Phase 0 — Audit and baseline

**Deliverables:** repository-wide inspection, capability classification, root-cause answers, file inventory, ordered plan, clean checkpoint.

**Acceptance:** audit document exists; `cd server && npm test` passes on the untouched tree.

**Recorded:** `npm test` → 504 pass, 0 fail; working tree clean at `7fdf563`.

## Phase 1 — Responsive foundation

**Scope**
- Viewport metadata for safe areas and keyboard resizing.
- Shell height tracking `visualViewport`.
- Mobile full-height workspace pane replacing the floating 62% sheet.
- Ask = conversation; pane selected by its own tab strip; Ask returns to the composer.
- Destinations stay in a vertical side rail at every width; all eight remain labelled.
- Phone boot opens Ask unless the URL names Files or Preview.
- Tablet navigation moves to the drawer below 900 px.
- Safe-area padding on rail, panes, top bar and composer.
- Touch sizing floor on coarse pointers.
- Dialog height constraints for short landscape screens.
- Workspace pane in the URL survives reload.

**Files:** `client/index.html`, `server/index.html` (byte-identical copy), `client/vite.config.js` (SW stamping), `client/sw.js`, `server/sw.js`, `server/test/clientScript.test.js`.

**Gate**
1. Widths 320/360/375/390/430/768/1024/1280/1440/1920, portrait and landscape where applicable.
2. `scrollWidth <= clientWidth` for every destination, in Ask and pane modes.
3. Composer bottom equals viewport height on phones (the rail is vertical and takes no composer space); composer visible in Ask after leaving a pane.
4. Pane reachable and dismissible at every width; no control outside the viewport.
5. Regression tests for the new invariants, including the phone default and SW stamping.

**Result:** measured with a same-origin iframe harness in Chromium; zero horizontal overflow at all widths and destinations; side rail 60 px with 8/8 labelled buttons; pane fills the frame ≤ 900; a phone loading `pane=progress` starts on Ask; keyboard simulation passes; the published client stamps a fresh `zearn-v5-…` service worker. See `ZEARN_RESPONSIVE_TEST_REPORT.md`.

**Outstanding verification**
- Real iOS Safari keyboard and safe-area insets (requires a physical device).
- Coarse-pointer `@media` branch is asserted in source but not emulated.
- Real Android keyboard modes (resize vs overlay) are unverified.

Dialog content was measured with the panel shown at every width; see the test report §9.

**Reports:** `ZEARN_RESPONSIVE_TEST_REPORT.md`, `ZEARN_IMPLEMENTATION_PROGRESS.md`.

**Rollback:** revert the revision-2 commit to restore the previous rail; the shell is one file plus its mirror, and the SW stamping change is isolated in `client/vite.config.js`.

## Phase 2 — Coding workspace

**Objective:** users can inspect and modify existing project files without regenerating the project.

**Deliverables**
1. `project_files` store with per-owner scoping and UTF-8/text limits.
2. File API: list, read, create, update, rename, delete (confirmation), search; all audited.
3. Per-save revisions with restore; retention cap.
4. Editor pane: syntax highlighting, search/replace, line errors, dirty indicator, save/restore, mobile-friendly editing.
5. File explorer with folders, multi-select and unsaved-state summary.
6. Incremental generation: builder receives the current file set and emits targeted patches; untouched files stay byte-identical.

**Acceptance gate**
- Create, edit, rename, delete and restore a file on a project; page reload preserves the result.
- Path-escape, oversized-file and cross-owner tests pass.
- An existing project can gain one feature with a diff that leaves unrelated files unchanged.
- Static validation and ZIP export still pass.

**Dependencies:** additive schema migration (owner approval required); no production writes from tests.

## Phase 3 — Execution and live preview

**Objective:** a real application can be built, started and viewed, with honest logs.

**Deliverables**
- Project-declared run commands (package manager and scripts detected, not assumed).
- Install step with `--ignore-scripts`, lockfile support, timeouts and cleanup.
- Streamed stdout/stderr, exit code, stop/restart, concurrency and budget limits.
- Framework-aware preview: Vite first, then Next/Node/Python, entry-point detection, port discovery, readiness probe.
- Preview views: Preview, Source, Files, Terminal, Build logs, History; device frames; open in new tab; refresh on success.
- Explicit “not previewable” state that never presents source as an application.

**Acceptance gate**
- A representative Vite application installs, builds and renders through the isolated runtime.
- A deliberate syntax error surfaces the real stderr and the readiness probe fails honestly.
- Static preview remains unchanged for dependency-free sites.
- No generated code runs in the Express process; preview URL never exposes the app backend or secrets.

**Dependencies:** owner authorization to enable the sandbox, set a monthly budget and concurrency, and configure E2B template/Daytona snapshot. No auto-start, no paid call in tests.

## Phase 4 — Autonomous engineering

**Objective:** ZEARN can perform a bounded multi-file change, run it, test it, debug it and report verified results.

**Deliverables**
- Nine persisted stages: UNDERSTAND → PLAN → INSPECT → IMPLEMENT → EXECUTE → TEST → DEBUG → VERIFY → PACKAGE.
- Task dependencies and retry; each task carries files, output and errors.
- Failure loop: capture real error → targeted patch → re-run failed check → regression checks.
- “Verified” only when an executed check passes; otherwise “tested” or “unverified”, with the reason.

**Acceptance gate**
- Test B (existing project modification) and Test C (controlled debugging) pass with evidence.
- No fabricated progress: every stage is backed by a persisted checkpoint.

## Phase 5 — Project delivery

**Deliverables**
- Project overview: name, description, stack, status, preview/build/test status, last modified, actions.
- Export includes source, structure, package config, README, `.env.example` without values, setup/test/deploy instructions.
- Meaningful artifact names; reopen and reopen-with-history.
- ZIP import into the file store.

**Acceptance gate:** a downloaded ZIP runs from a clean directory following only its README.

## Phase 6 — Model routing and reliability

**Deliverables**
- Model ids and capabilities per provider on the Models screen.
- Actual provider/model per response and per run.
- Visible fallback notice with original and fallback; no silent downgrade.
- Provider health checks that do not spend tokens.
- Usage/cost recorded when the provider reports it; never estimated silently.

**Acceptance gate:** the displayed provider/model equals the routing record for a set of forced tasks; fallback is visible and accurate.

## Phase 7 — Security and cross-device release

**Deliverables**
- File/terminal/preview path and ownership tests.
- Audit-log schema repair (F-14) after owner approval.
- `npm audit --omit=dev` reporting in CI.
- Full viewport matrix on Chromium and a real phone; orientation and keyboard notes.
- Release report with all gates and outstanding failures.

**Acceptance gate:** every prior gate re-run on the release commit; failures documented, not hidden. Deployment requires explicit authorization.

## Infrastructure and cost

- **No new paid service is introduced by Phases 0–2.** File storage uses the existing PostgreSQL/Neon database (additive tables only).
- **Phases 3–4 require an existing sandbox provider** (E2B or Daytona) and an explicit budget. The gates stay closed until the owner sets `ZEARN_PROJECT_EXECUTION_ENABLED`, a budget and a concurrency limit. Local runners require the documented private URL, token and isolation flags.
- **Render and Cloudflare remain the deployment targets.** No pipeline change is proposed in Phase 1. Cloudflare bot/WAF rules cannot be inspected from this environment.
- **Preview bandwidth/storage** stays bounded by the existing 50-file/3 MiB static limit and provider TTL.

## Sequencing rationale

Responsive shell first because every later panel inherits it; file store before editor because an editor without persistence is decorative; preview before autonomy because the agent needs an execution surface to debug against; delivery last because it must export what the previous phases actually produced.

## Owner decisions required

1. Approve additive schema for project files/revisions (Phase 2).
2. Authorize sandbox provider + budget before any Phase 3 run.
3. Approve the audit-log schema resolution (F-14).
4. Provide GitHub authentication if CI status must be confirmed from this machine.
5. Confirm Cloudflare rules against real traffic.
