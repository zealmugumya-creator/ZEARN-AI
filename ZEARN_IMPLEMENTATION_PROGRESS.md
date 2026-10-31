# ZEARN Implementation Progress

**Last updated:** 2026-10-31
**Current phase:** Phase 1 implemented and gate measured; Phase 2 not started.
**Release:** `4b39a22` pushed to `main` on 2026-10-31; backend and frontend production both serve the new shell.

## Phase status

| Phase | Status | Gate |
|---|---|---|
| 0 — Audit and baseline | **Complete** | `ZEARN_RESPONSIVE_AND_CODING_AUDIT.md`; 504/504 at baseline |
| 1 — Responsive foundation | **Implemented; gate measured, 3 verification items outstanding** | `ZEARN_RESPONSIVE_TEST_REPORT.md` |
| 2 — Coding workspace (files + editor) | **Not started** | Needs schema approval |
| 3 — Execution and live preview | **Not started** | Needs sandbox budget authorization |
| 4 — Autonomous engineering | **Not started** | Depends on 2–3 |
| 5 — Project delivery | **Not started** | Depends on 2 |
| 6 — Model routing and reliability | **Not started** | Partially scoped in audit |
| 7 — Security and cross-device release | **Not started** | Depends on all |

No phase is marked complete without a recorded gate.

## Phase 0 — Audit and baseline

| Field | Detail |
|---|---|
| ID | P0-01 |
| Description | Inspect the whole repository; classify every capability; answer the eight start-up questions; write the audit and roadmap. |
| Files | `ZEARN_RESPONSIVE_AND_CODING_AUDIT.md`, `ZEARN_IMPLEMENTATION_ROADMAP.md` (new) |
| Detail | Finding registers R-01…R-14, W-01…W-12, P-01…P-09, A-01…A-06, D-01…D-06, M-01…M-07, S-01…S-11, each with status, evidence, root cause, severity, solution. |
| Tests | `cd server && npm test` on the untouched tree. |
| Result | 504 pass / 504. |
| Evidence | Audit document; runner output captured in the session. |
| Limitations | Runtime/preview execution could not be exercised without authorization; database schema probe blocked. |

### The eight start-up answers (summary)

1. **What works:** project generation and validation, secret scanning, ZIP export, static preview, owner-scoped source read, guarded run lifecycle, Vite preview adapter (gated), eight-destination shell and conversation surface.
2. **What is broken:** mobile shell placed the composer under the keyboard, ignored safe areas, and Ask floated an empty 62 % pane over the conversation; tablet top bar overflowed at 768 px. (Fixed in Phase 1.) Beyond the shell: audit-log schema conflict (F-14).
3. **What is incomplete:** no file-write API, no editor, no revision history, no general runner, no Next/Node/Python preview, no per-response model display, no cost totals.
4. **Why mobile was inferior:** fixed `#app` height with no visual-viewport tracking; desktop-sized overlay semantics reused on phones; no safe-area padding; eight 60 px rail items could not fit 390 px and were horizontally scrollable, hiding destinations.
5. **Why coding tasks were unreliable:** generation is one-shot with no read-back of saved files; the runner accepts four fixed commands and is off by default; there is no file store to apply a fix to, so a failure cannot be corrected in place.
6. **Why previews were insufficient:** the static path only serves dependency-free sites and the interactive path only Vite; detected Next/Node/Python stacks are labelled but not served; readiness and failures are reported only for the gated path.
7. **Files/services to modify:** `client/index.html`, `server/index.html`, `server/index.js`, project route modules, `projectBuilder.js`, `projectPreview*`, `projectRun*`, `projectRuntime*`, `aiProviders.js`/`modelRegistry.js`, new migrations, `server/test/*`, `.github/workflows/deploy.yml`.
8. **Safest order:** shell → file store → editor → execution → preview → autonomy → delivery → model display → security/release. Implemented in `ZEARN_IMPLEMENTATION_ROADMAP.md`.

## Phase 1 — Responsive foundation

| Field | Detail |
|---|---|
| ID | P1-01 Shell viewport |
| Description | Track the visual viewport so the shell and composer follow the software keyboard; honour `viewport-fit=cover` and `interactive-widget=resizes-content`. |
| Files | `client/index.html` line 5, lines 116–119, `syncAppViewport()` at ~4022, listeners in `bootShell` |
| Detail | `--app-h` set from `visualViewport.height`; `kb-open` toggled when `innerHeight − height > 120`; keyboard-open hides the rail and gives its height to the composer; safe-area padding on top bar, composer, rail, pane tabs and screens. |
| Tests | New client regression test; harness simulation at 390×844 with a 400 px visual viewport. |
| Result | Slide-up: `--app-h` 400, composer bottom 400, rail hidden. Closed: 844 / 788 / visible. [MEASURED] |
| Evidence | `ZEARN_RESPONSIVE_TEST_REPORT.md` §7; scratch screenshots. |
| Limitations | Chromium emulation only; real iOS Safari and Android keyboard modes **NOT RUN**. |

| Field | Detail |
|---|---|
| ID | P1-02 Mobile workspace |
| Description | Replace the floating 62 % Ask sheet with one full-height surface selected by the pane tab strip; Ask returns to the conversation; add a drawer button in the tab strip. |
| Files | `client/index.html` `@media(max-width:900px)` at line 878, `.wp-menu` at 729, markup at 1156 |
| Detail | Pane is `inset:0 0 var(--rail-h) 0`; `#main` hides only while a non-Ask pane is open in Workspace; `.wp-menu` (44 px) opens the project/conversation drawer; the old ask-pane and `min(62%,480px)` rules were removed. |
| Tests | Client regression test asserts the removals and the new invariants. |
| Result | Pane fills the frame ≤ 900, inline 360 px at 1024 and 460 px at 1280 with `#main` visible; Ask restores composer. [MEASURED] |
| Evidence | Report §4; `phone-pane-390.png`. |
| Limitations | Conversation content inside the pane at extreme lengths **NOT RUN**. |

| Field | Detail |
|---|---|
| ID | P1-03 Tablet navigation |
| Description | Move the sidebar into a drawer below 900 px and make all eight destinations fit the bottom rail on phones. |
| Files | `client/index.html` lines 321–327, 878–913; `server/test/clientScript.test.js` rail test |
| Detail | Drawer 260 px, opens after a 280 ms transition, stops above the rail (`var(--rail-h)`) so Settings stays reachable; icon-only rail ≤ 560 with 40 px floor at 320 and 48 px at 390+. |
| Tests | Rail test updated; harness drawer measurement. |
| Result | 768 overflow fixed (top bar max right 754 < 768); drawer `x=0,w=260`, page overflow 0; rail `[40×8]` at 320, 48 at 390/430. [MEASURED] |
| Evidence | Report §5–6; `phone-ask-390-rail.png`. |
| Limitations | 40 px is below the 44 px guideline at 320; the alternative is hiding a destination, which the brief forbids. Owner review requested. |

| Field | Detail |
|---|---|
| ID | P1-04 Touch and short screens |
| Description | 44 px touch floor on coarse pointers; compact pane toggle ≤ 560; hide the build button ≤ 380; constrain dialogs in short landscape. |
| Files | `client/index.html` lines 920–939 |
| Detail | `.wp-tab`, `.send-btn`, `.icon-btn` 44 px; `.tb-btn`/`.tb-build-btn` 40 px; `#pane-toggle` becomes a 40 px icon; `.av-inner` scrolls within `--app-h − 16px`. |
| Tests | Asserted in the client test (coarse-pointer block presence). |
| Result | Source present; behaviour on a real touch device **NOT RUN**. |
| Evidence | Report §8 and limitations. |
| Limitations | `@media (pointer:coarse)` not emulated; dialog content not opened. |

| Field | Detail |
|---|---|
| ID | P1-05 URL state |
| Description | Keep the selected pane in the URL so a reload returns to the same surface. |
| Files | `client/index.html` `writeHash` |
| Detail | `pane=` is now written for every non-empty pane, not just non-Progress panes. |
| Tests | `clientScript.test.js` 18/18. |
| Result | Pane survives reload. [CODE] |
| Evidence | Test run. |
| Limitations | Hash-only; no server state. |

### Phase 1 verification summary

- Full suite: **505 / 505 pass**, 0 fail, 76.0 s (final run after all Phase 1 edits). [TEST]
- `node --test test/clientScript.test.js`: 18 / 18. [TEST]
- `npm run check`: exit 0. [TEST]
- Client/server HTML: `cmp` identical. [TEST]
- Layout: 11 widths × 8 destinations + 4 panes, zero horizontal overflow. [MEASURED]

### Phase 1 outstanding

1. Real iPhone/Android keyboard and safe-area verification.
2. Coarse-pointer branch on real touch hardware.
3. Owner decision on the 320 px rail target.

The avatar panel's content was measured at all 11 widths; it stays inside the frame and scrolls in short landscape. Voice/camera was not started. See `ZEARN_RESPONSIVE_TEST_REPORT.md` §9.

## Files touched in this work

| File | Nature |
|---|---|
| `client/index.html` | modified — Phase 1 shell |
| `server/index.html` | modified — byte-identical mirror |
| `server/test/clientScript.test.js` | modified — new/updated regression tests |
| `ZEARN_RESPONSIVE_AND_CODING_AUDIT.md` | new |
| `ZEARN_IMPLEMENTATION_ROADMAP.md` | new |
| `ZEARN_RESPONSIVE_TEST_REPORT.md` | new |
| `ZEARN_CODING_WORKSPACE_ARCHITECTURE.md` | new |
| `ZEARN_CODING_CAPABILITY_TEST_REPORT.md` | new |
| `ZEARN_SECURITY_AND_RELEASE_REPORT.md` | new |
| `ZEARN_IMPLEMENTATION_PROGRESS.md` | new (this file) |

No backend module, database table, provider key, workflow or paid service was changed.

## Tracked tasks

| Task | State |
|---|---|
| #1 Write Phase 1 audit and roadmap | Completed |
| #35 Confirm CI run for `c8fc950` | Pending — `gh` unauthenticated |
| #37 F-14 audit-log schema | Pending — owner decision |
| #46 Ctrl+K palette from registry | Pending — Phase 5a |
| #47 Adaptive sidebar / contextual tools | Pending — Phase 5b |
| #48 Registry-driven execution + audit trail | Pending — blocked by #37 |

## Next action

Phase 1 has shipped. Begin Phase 2 after the owner approves the additive schema for `project_files` / `project_file_revisions`; no database change is made before that approval.
