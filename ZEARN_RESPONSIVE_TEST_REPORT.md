# ZEARN Responsive Test Report

**Date:** 2026-10-31
**Scope:** Phase 1 responsive foundation (`ZEARN_IMPLEMENTATION_ROADMAP.md`).
**Commit under test:** revision 2, `ba1a978` on `main`, shared by both production surfaces (HTML hash-identical to the repository; see `ZEARN_SECURITY_AND_RELEASE_REPORT.md` §7). Revision 1 (bottom bar, `4b39a22`) shipped and was rejected in use because the destinations belonged on the side and a persisted `pane=progress` opened the panel on every phone load. Both are fixed here.
**Verdict:** layout gate **PASSED** in Chromium. Real-device keyboard and safe-area behaviour remains **UNVERIFIED**.

Every number below is labelled by how it was obtained:

- **[MEASURED]** — read from the running DOM with `getBoundingClientRect`, `scrollWidth`, `clientWidth` or `getComputedStyle` inside a browser.
- **[CODE]** — asserted from source in `client/index.html` / `server/test/clientScript.test.js`.
- **[TEST]** — produced by the Node test runner.
- **[NOT RUN]** — not exercised; no claim made.

## Method

A Node static server (`127.0.0.1:8099`, scratch, not in the repo) served `F:/ZEARN-AI/client` plus a same-origin harness page containing 11 iframes at exact CSS widths. Same-origin iframes make media queries respond to the iframe's own viewport, so each frame is an independent device simulation. The app inside each frame loaded at:

```
#/workspace?pane=ask&rwd=<W>x<H>
```

Measurements were taken with `evaluate_script` against each frame's `contentDocument`; screenshots were captured with the browser-use MCP tool. All eight destinations were visited in every frame.

## Width matrix

| # | Frame | Orientation | Class |
|---|---|---|---|
| 1 | 320 × 568 | portrait | smallest supported phone |
| 2 | 360 × 640 | portrait | small Android |
| 3 | 375 × 667 | portrait | iPhone SE/8 class |
| 4 | 390 × 844 | portrait | iPhone 12/13/14 class |
| 5 | 430 × 932 | portrait | iPhone Pro Max class |
| 6 | 844 × 390 | landscape | phone landscape |
| 7 | 768 × 1024 | portrait | tablet |
| 8 | 1024 × 768 | landscape | tablet landscape / small laptop |
| 9 | 1280 × 800 | landscape | laptop |
| 10 | 1440 × 900 | landscape | desktop |
| 11 | 1920 × 1080 | landscape | large desktop |

## Results

### 1. Horizontal overflow

**[MEASURED]** `documentElement.scrollWidth - clientWidth` was **0** in every one of the 11 frames for:

- Ask mode (`pane=ask`),
- each of the four workspace panes (Ask, Progress, Files, Preview),
- all eight destinations (Home, Workspace, Projects, Agents, Knowledge and Memory, Models, Tools, Settings).

No horizontal scrollbar appeared at any width. This is the hard Part 2 requirement.

### 2. Composer reaches the viewport bottom (phones)

**[MEASURED]** With the side rail there is no bottom bar, so the composer's bottom edge equals the viewport bottom (safe-area padding is inside the composer):

| Width | Composer bottom | Viewport height |
|---|---|---|
| 320 | 568 | 568 |
| 360 | 640 | 640 |
| 375 | 667 | 667 |
| 390 | 844 | 844 |
| 430 | 932 | 932 |

**[MEASURED]** On first load at ≤ 900 px the app opens in Ask even when the URL says `pane=progress` (the desktop default): the pane is `display:none` and `#main` is visible. Files and Preview deep links still open. This was the "panel is always up" defect: `writeHash()` persists the previous pane, so a phone reload landed on Progress. **[MEASURED / CODE]**

**[MEASURED]** After opening a pane (e.g. Files) and tapping Ask in the tab strip, `#main` is visible again, the composer is present, and the pane is hidden — the old behaviour where Ask left an empty 62% sheet over the conversation is gone. Asserted in source as well: the old `#app[data-pane="ask"] #workpane{display:flex}` rule and `min(62%,480px)` height are absent. **[CODE]**

### 3. Top bar containment

**[MEASURED]** The right-most top-bar control never exceeded the frame; with the 60 px side rail the bar still fills the remaining width rather than overflowing:

| Width | Top-bar right | Frame width | Main column x |
|---|---|---|---|
| 320 | 320 | 320 | 60 |
| 768 | 768 | 768 | 60 |
| 1024 | 1024 | 1024 | 328 (68 px rail + 260 px sidebar) |

At 320–380 px the build button is hidden by design (`@media(max-width:380px){.tb-build-btn{display:none}}`), because the remaining controls could not be laid out with readable labels. Build remains reachable from Home and inside the pane. **[CODE]**

### 4. Workspace pane

**[MEASURED]**

| Width | Pane rect | `#main` |
|---|---|---|
| ≤ 900 | `{x:0, y:0, w:viewportW, h:viewportH}` | hidden while a non-Ask pane is open |
| 1024 | `{x:664, y:0, w:360}` | visible |
| 1280 | `{x:820, y:0, w:460}` | visible |

- Pane tab strip top = 0 on phones (safe-area padding applied), and `scrollWidth == clientWidth` at 320: Ask, Progress, Files and Preview fit without clipping. **[MEASURED]**
- The `.wp-menu` drawer button is 44 × 44 px and visible only ≤ 900 px. **[MEASURED]**
- Selecting Ask from the tab strip restores conversation and composer at every width. **[MEASURED]**

### 5. Side rail

The owner rejected the bottom-bar placement: on desktop the destinations are on the side, so on a phone they stay on the side too. All eight destinations remain visible, with labels.

| Width | Rail width | Button width | Last button bottom / viewport |
|---|---|---|---|
| 320 | 60 px | 56 px | 560 / 568 |
| 360 | 60 px | 56 px | 632 / 640 |
| 390 | 60 px | 56 px | 836 / 844 |
| 844 × 390 | 60 px | 56 px, 38 px icon-only in short landscape | 382 / 390 |
| 768 × 1024 | 60 px | 56 px | 1016 / 1024 |

**[MEASURED]** No label is clipped (`scrollWidth == clientWidth` for every button after the rail was widened from 56 to 60 px). On short landscape screens labels are hidden and targets shrink to 38 px so Settings stays on screen without scrolling. The rail itself scrolls if a future destination pushes it past the viewport. **[MEASURED / CODE]**

### 6. Sidebar drawer

**[MEASURED]** At 768 × 1024 (tablet) and at phone widths:

- Menu button opens the drawer. After the 280 ms transition the drawer is at `x = 0`, width 260 px.
- `scrollWidth − clientWidth` with the drawer open = **0**.
- The drawer is full height (`bottom:0`) and sits above the side rail; it no longer reserves space for a bottom bar. **[CODE]**
- The drawer is exposed ≤ 900 px, which fixed a real 768 px regression: with a 260 px inline sidebar, the top bar's own controls reached x = 792 in a 768 px frame. **[MEASURED before/after]**

### 7. Keyboard simulation

The harness forced the visual-viewport height to 400 px in the 390 × 844 frame and dispatched resize events; `syncAppViewport()` reads `visualViewport.height` and toggles `html.kb-open` when `innerHeight − height > 120`.

| State | `--app-h` | Composer bottom | Side rail | Overflow X |
|---|---|---|---|---|
| Keyboard open (simulated) | 400 | 400 | visible, scrolls | 0 |
| Keyboard closed | 844 | 844 | visible | 0 |

**[MEASURED]** With the keyboard open the shell shrinks to the visual viewport and the composer's bottom sits exactly at the keyboard edge. The side rail does not claim height from the composer, so no dead band appears. **[MEASURED]**

### 8. Landscape phone

At 844 × 390 the shell uses the phone rules (height < 560 triggers the dialog constraint). **[MEASURED]** No horizontal overflow; no control outside the frame; the avatar/preferences dialog is limited to `calc(var(--app-h,100dvh) − 16px)` with its own scroll (`@media(max-height:560px) and (max-width:900px)`). **[CODE]**

### 9. Dialog content

**[MEASURED]** The avatar panel was shown by adding its `show` class (no camera or microphone started) and measured at all 11 widths:

| Width × height | Inner panel | Inside frame | Scroll |
|---|---|---|---|
| 320 × 568 | 301 × 378 at (10, 95) | yes | none needed |
| 390 × 844 | 367 × 378 at (12, 233) | yes | none needed |
| 844 × 390 | 440 × 350 at (202, 20), bottom 370 | yes | `max-height:374px`, `overflow-y:auto` |
| 1920 × 1080 | 440 × 378 at (740, 351) | yes | none needed |

No horizontal overflow appeared with the panel open at any width. The panel's voice/camera session was deliberately not started (`openAvatar()` also calls `startAvConv()`), so only the layout of its content was measured.

## Automated regression tests

The client test file now has 19 tests. The shell-related ones are:

*"the mobile shell keeps the composer above the keyboard and never floats an empty pane over it"*:

- viewport meta contains `viewport-fit=cover` and `interactive-widget=resizes-content` **[TEST]**
- `#app` height is `var(--app-h,100dvh)` **[TEST]**
- `syncAppViewport` exists, listens to `visualViewport` resize/scroll, computes `innerHeight − height > 120` **[TEST]**
- `#workpane{position:fixed;inset:0;width:auto;flex:none;height:auto`; no `inset:0 0 var(--rail-h) 0` remains **[TEST]**
- the removed 62% sheet rule stays removed **[TEST]**
- `.wp-menu` exists with a 44 px minimum **[TEST]**
- coarse-pointer 44 px floor present **[TEST]**

*"the side rail keeps every destination visible on a phone"*:

- mobile rail is `position:static;width:var(--rail-w);flex:0 0 var(--rail-w);height:100%;flex-direction:column` **[TEST]**
- `.rail-foot` pins Settings at the rail foot **[TEST]**
- no bottom-bar geometry (`bottom:0;top:auto` / `height:var(--rail-h)`) at the mobile breakpoint **[TEST]**
- phone rail gap/padding and 56 px buttons **[TEST]**

*"a deep link reaches the destination it names"*:

- `applyRoute()` runs before any pane default **[TEST]**
- the default triggers only on the workspace with no pane or `pane=progress` at ≤ 900 **[TEST]**
- the boot default does not call `selectPane()` (whose focus would raise the keyboard) **[TEST]**

*"the client build stamps a fresh service worker version"*:

- `client/vite.config.js` rewrites `zearn-v…` and `__BUILD__`, writes `sw.js` into the output, and no longer copies it verbatim **[TEST]**
- committed `client/sw.js` has a concrete `zearn-v5-…` version and no `__BUILD__` **[TEST]**

Results:

- `node --test test/clientScript.test.js` → **19 / 19 pass**, 0 fail. **[TEST]**
- `cd server && npm test` (full custom runner) → **506 / 506 pass**, 0 fail, 80.8 s. **[TEST]**
- `npm run check` → exit 0. **[TEST]**
- `client/index.html` and `server/index.html` byte-identical (`cmp` after the final rail edit). **[TEST]**

## What was not tested

| Item | Status | Why it matters |
|---|---|---|
| Real iOS Safari keyboard, safe-area insets, rubber-band scroll | **NOT RUN** | Requires a physical device; Chromium's visual-viewport emulation is not Safari. `viewport-fit=cover` + `--app-h` is the documented approach, but only hardware confirms it. |
| Real Android Chrome keyboard (resize vs overlay modes) | **NOT RUN** | `interactive-widget=resizes-content` is Chrome-only; behaviour differs by keyboard and OEM. |
| `@media (pointer:coarse)` branch | **NOT RUN (asserted in source only)** | The harness reports a fine pointer; the 44 px floors are in the stylesheet and asserted by test, but the branch was not activated. |
| Dialog content on short landscape screens | **PASSED (static content)** | The avatar panel was shown by class (without starting camera/mic) at all 11 widths: inner box stayed inside the frame, and at 844 × 390 it used `max-height:374px` with `overflow-y:auto`, height 350, bottom 370 < 390. Voice/camera behaviour itself was not started. |
| Touch target feedback, momentum scrolling, pinch zoom | **NOT RUN** | No touch input hardware in the harness. |
| Very long conversation content, code blocks, tables inside messages | **NOT RUN** | Part 2 requires these to be manageable; they will be re-checked after the editor/terminal work. |
| Device pixel ratio other than the harness default | **NOT RUN** | Layout used CSS pixels; DPR only affects rendering sharpness. |

## Evidence artifacts (scratch, not in the repo)

- `C:\Users\HP\AppData\Local\Temp\qoder-zearn-rwd\phone-ask-390.png` — Ask at 390, full page (revision 1).
- `...\phone-ask-390-rail.png` — bottom rail and composer at 390 (revision 1, superseded).
- `...\phone-ask-390-bottom.png` — composer/rail junction at 390 (revision 1, superseded).
- `...\side-rail-harness.png` — revision 2 side rail across the harness widths.
- `...\side-rail-390.png` — revision 2 side rail and composer at 390.
- `...\phone-pane-390.png` — Files pane full-height at 390.
- `...\server.cjs` — the harness server (11 iframes).

The harness lives outside the repository deliberately: it is a measurement tool, not a product feature, and it depends on the browser-use MCP session.

## Files changed by Phase 1

| File | Change |
|---|---|
| `client/index.html` | viewport meta; `--app-h` shell height; `syncAppViewport()`; full-screen mobile pane; tab-strip drawer button; drawer ≤ 900; safe-area padding; side rail with 56 px labelled buttons ≤ 900; phone default = Ask; touch floors; short-landscape dialog constraint; pane survives reload in the URL. |
| `server/index.html` | byte-identical mirror (deploy `fix.cjs` invariant). |
| `client/vite.config.js` | stamps a fresh `zearn-v5-…` version into the emitted `sw.js` at build time. |
| `client/sw.js` | committed cache version bumped to `zearn-v5-phoneside1`. |
| `server/sw.js` | `__BUILD__` template bumped to v5 for the server-side `fix.cjs` stamp. |
| `server/test/clientScript.test.js` | keyboard/pane, side-rail, deep-link and service-worker build regression tests (19 total). |

## Outstanding before Phase 1 can be called complete

1. Real iPhone and Android keyboard/safe-area verification.
2. Coarse-pointer emulation (Chrome DevTools or a real touch device).
