# ZEARN Coding Capability Test Report

**Date:** 2026-10-31
**Baseline:** `4b39a22` on `main` (released 2026-10-31), plus the revision-2 shell fixes committed the same day. The coding-capability findings are unaffected by the shell revision: no coding endpoint, runner, preview path or file store changed.
**Scope:** what the coding engine can actually do, tested or not, with evidence labels: [CODE] source inspection, [TEST] automated runner, [MEASURED] browser observation, [NOT RUN] no claim made.

**Headline:** the coding engine is a **project generator with guarded, opt-in execution and static preview**. It is **not yet** a multi-file editor or a general runner. Test Projects A–D from the brief were **not executed**; each is blocked by a specific missing capability documented below, not by lack of effort.

## 1. Automated suite

| Command | Result | Evidence |
|---|---|---|
| `cd server && npm test` | **506 / 506 pass**, 0 fail, 80.8 s | [TEST] full run on the revision-2 tree |
| `node --test test/clientScript.test.js` | 19 / 19 pass | [TEST] |
| `npm run check` | exit 0 | [TEST] syntax check across server modules |

Project-related coverage (test counts read from the files):

| Area | File | Tests |
|---|---|---|
| Project records and ownership | `test/projectStore.test.js` | 3 |
| Run lifecycle, versions, redaction | `test/projectRunStore.test.js` | 9 |
| Static preview limits and CSP | `test/projectPreview.test.js` | 5 |
| Preview routing/host binding | `test/projectPreviewRouting.test.js` | 10 |
| Owner-scoped source reader | `test/projectSourceRoutes.test.js` | 5 |
| Secret scanning before export | `test/projectSecretScan.test.js` | 10 |
| Runtime selection/limits | `test/projectRuntimeSelector.test.js` | 10 |
| E2B interactive preview | `test/e2bProjectPreview.test.js` | 5 |
| Browser acceptance (static harness) | `test/projectBrowserAcceptance.test.js` | 1 |

## 2. Capability matrix

| # | Capability | Status | Evidence / limitation |
|---|---|---|---|
| C-01 | Create a project record, owner-scoped | WORKING | [CODE] `projectStore.js`; [TEST] 3 tests |
| C-02 | Generate multi-file project output | WORKING | [CODE] `projectBuilder.parseProjectFiles`, `normalizeProjectFiles`; validated in generator tests |
| C-03 | Reject unsafe paths and credential files in generated output | WORKING | [CODE] `normalizeProjectPath`, credential checks; [TEST] |
| C-04 | Static-check generated files (structure/config/syntax where available) | WORKING | [CODE] `validateProjectFiles`; [TEST] |
| C-05 | Acceptance report persisted into the project | WORKING | [CODE] `addProjectAcceptanceReport` → `ZEARN_ACCEPTANCE.md` |
| C-06 | Secret scan before export/hosting | WORKING | [CODE] `projectSecretScan.js`; [TEST] 10 tests |
| C-07 | ZIP download of generated project | WORKING | [CODE] builder + artifact store; exercised in tests |
| C-08 | Reopen latest saved source (read-only) | WORKING | [CODE] `GET /api/projects/:projectId/source`; [TEST] 5 |
| C-09 | Static preview of a dependency-free site | WORKING | [CODE] `projectPreview.js` (50 files / 3 MiB / 1 h, CSP sandbox); [TEST] 5 |
| C-10 | Vite interactive preview in isolation | PARTIAL | [CODE] `e2bProjectPreview.js`; gated by template + env; **not run** here (requires paid sandbox authorization) |
| C-11 | Run allow-listed checks (`npm test|build|lint`, `python -m unittest`) | PARTIAL | [CODE] `projectRuntimeExecution.js`; gated off by default; **not run** (requires budget/concurrency authorization) |
| C-12 | Run arbitrary project scripts from `package.json` | NOT IMPLEMENTED | Fixed allow-list in the runner; Phase 3 deliverable |
| C-13 | Edit an existing project file over the API | NOT IMPLEMENTED | No write/rename/delete endpoint; Phase 2 deliverable |
| C-14 | File tree, editor, syntax highlighting in the workspace | NOT IMPLEMENTED | The Files pane lists latest source only; Phase 2 |
| C-15 | Per-save history / restore | NOT IMPLEMENTED | No revision store; Phase 2 |
| C-16 | Streamed terminal with exit codes and stop/restart | PARTIAL | Run rows carry status and checkpoints; no true stream/terminal UI |
| C-17 | Persistent nine-stage autonomy with verification | PARTIAL | Run checkpoint substrate exists; stages not enforced end-to-end; Phase 4 |
| C-18 | Detect stack (static/Vite/Next/Node/Python) | WORKING | [CODE] `detectProjectStack`; [TEST] `projectPreviewRouting`/preview tests |
| C-19 | Serve Next/Node/Python apps | NOT IMPLEMENTED | Detected and labelled, not previewed; Phase 3 |
| C-20 | Show actual provider/model per run | PARTIAL | Runtime metadata stored per run; conversation responses do not yet display per-message model records |
| C-21 | Token/cost accounting | PARTIAL | Recorded only where the provider reports usage; no estimation, no UI total |

No capability in this table is claimed working without either a passing automated test or a code path that the current suite exercises. C-10 and C-11 are explicitly marked PARTIAL because their gates are closed in this environment.

## 3. Test Projects A–D

The brief requires four end-to-end projects. All four are **NOT RUN** at this commit. The reason is the same structural gap in each case: there is no file-write API and no general execution surface, so an assistant cannot modify a project, fix an error in it, or run its real scripts. Running them now would test the generator only, and reporting a pass would be false.

### Test A — Zeno Restaurant React ordering app

**Required:** describe app → real files → build → menu/cart/quantity/validation → mobile/desktop preview → export.
**Prerequisite:** file store (Phase 2) for inspect/edit, and a real Vite build in an isolated runtime (Phase 3).
**Executable today:** partial only — generate files, static-check, produce a ZIP, open a static preview if the output is dependency-free.
**Not executable today:** install dependencies, run `vite build`, verify interactions in the rendered app, fix failures.
**Verdict:** **NOT RUN — blocked on Phases 2–3.** A generated menu app may be exported, but it has not been built or interacted with, so it cannot be called working.

### Test B — modify an existing multi-file project

**Required:** preserve unrelated files byte-for-byte, make targeted changes, run tests, update preview, remain reversible.
**Prerequisite:** file store + revisions (Phase 2); diff-aware generation.
**Verdict:** **NOT RUN — blocked on Phase 2.** There is no way to write the change back today.

### Test C — controlled-error debugging

**Required:** introduce a known error → observe real failure → targeted fix → re-run passes.
**Prerequisite:** execution (Phase 3) and file writes (Phase 2).
**Verdict:** **NOT RUN — blocked.** Without a real runner there is no authentic error to debug, and fabricating one would violate the brief.

### Test D — device compatibility

**Required:** the full width matrix, portrait/landscape, touch, keyboard.
**Status:** the **layout portion was run** and is recorded in `ZEARN_RESPONSIVE_TEST_REPORT.md` (11 widths, zero overflow, composer/rail geometry). The **coding-workspace portion is NOT RUN** because the editor/preview/terminal surfaces do not exist yet.
**Verdict:** shell PASSED; workspace **NOT RUN**.

## 4. What a user can do end-to-end today (honest)

1. Ask ZEARN to build a small project; receive generated files, validation, an acceptance report and a downloadable ZIP. [CODE]
2. Reopen the latest saved source for that project in read-only form. [CODE]
3. Preview a dependency-free static result in a sandboxed frame. [CODE]
4. If the owner has enabled execution with a budget, run one of the four allow-listed checks and see its status/checkpoint. [CODE, not run here]
5. Edit a file, run a real build, debug a failure, or preview a React app: **not yet**.

## 5. Prerequisites to run A–D

| Block | Needs | Owner action |
|---|---|---|
| File writes | additive tables + API (Phase 2) | approve schema |
| Builds/tests | E2B or Daytona env + budget + concurrency | authorize spend; set env |
| Vite preview | E2B preview template | confirm template exists and is named in env |
| Verification record | audit-log schema fix (F-14) | decide which `mcp_audit_log` definition is canonical |
| CI confirmation | `gh` auth | provide GitHub authentication |

## 6. Test plan once unblocked

Each project test will record: id, expected, actual, pass/fail, evidence (command output, run id, screenshot path), outstanding issues. A project is only called working when the built app renders and the described interactions were exercised; a model's statement that it works is never evidence.
