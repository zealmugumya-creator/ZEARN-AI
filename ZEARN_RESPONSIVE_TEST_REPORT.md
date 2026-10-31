# ZEARN Responsive Test Report

**Date:** 2026-10-31
**Scope:** Phase 1 responsive foundation (`ZEARN_IMPLEMENTATION_ROADMAP.md`).
**Commit under test:** `4b39a22` (`main`), released on 2026-10-31. Production serves the same shell [PROD].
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

### 2. Composer above the rail (phones)

**[MEASURED]** In Ask mode on phones, the composer's bottom edge equals the rail's top edge (no gap, no overlap):

| Width | Composer bottom | Rail top |
|---|---|---|
| 320 | 512 | 512 |
| 360 | 584 | 584 |
| 375 | 611 | 611 |
| 390 | 788 | 788 |
| 430 | 876 | 876 |

**[MEASURED]** After opening a pane (e.g. Files) and tapping Ask in the tab strip, `#main` is visible again, the composer is present, and the pane is hidden — the old behaviour where Ask left an empty 62% sheet over the conversation is gone. Asserted in source as well: the old `#app[data-pane="ask"] #workpane{display:flex}` rule and `min(62%,480px)` height are absent. **[CODE]**

### 3. Top bar containment

**[MEASURED]** The right-most top-bar control never exceeded the frame width:

| Width | Max control right | Frame width |
|---|---|---|
| 320 | 310 | 320 |
| 768 | 754 | 768 |
| 1024 | 1010 | 1024 |

At 320–380 px the build button is hidden by design (`@media(max-width:380px){.tb-build-btn{display:none}}`), because the remaining controls could not be laid out with readable labels. Build remains reachable from Home and inside the pane. **[CODE]**

### 4. Workspace pane

**[MEASURED]**

| Width | Pane rect | `#main` |
|---|---|---|
| ≤ 900 | `{x:0, y:0, w:viewportW, h:viewportH − 56}` | hidden while a non-Ask pane is open |
| 1024 | `{x:664, y:0, w:360}` | visible |
| 1280 | `{x:820, y:0, w:460}` | visible |

- Pane tab strip top = 0 on phones (safe-area padding applied). **[MEASURED]**
- The `.wp-menu` drawer button is 44 × 44 px and visible only ≤ 900 px. **[MEASURED]**
- Selecting Ask from the tab strip restores conversation and composer at every width. **[MEASURED]**

### 5. Bottom rail

Eight destinations must remain reachable; they are never hidden.

| Width | Rail button width | Layout |
|---|---|---|
| 320 | 40 px × 8 | icon-only, `justify-content:space-between` |
| 360 | 45 px | icon-only |
| 375 | 47 px | icon-only |
| 390 / 430 | 48 px | icon-only |

**[MEASURED]** 40 px at 320 is the honest floor: keeping all eight destinations and removing both side paddings. It is below the 44 px touch guideline; the trade-off is documented in the source comment at the rail rule and in `ZEARN_RESPONSIVE_AND_CODING_AUDIT.md`. At 360 px and above the floor is met or nearly met. Labels are retained as `aria-label` / `title`, and labels reappear above 560 px. **[CODE]**

### 6. Sidebar drawer

**[MEASURED]** At 768 × 1024 (tablet) and at phone widths:

- Menu button opens the drawer. After the 280 ms transition the drawer is at `x = 0`, width 260 px.
- `scrollWidth − clientWidth` with the drawer open = **0**.
- The drawer's bottom is `var(--rail-h, 56px)`, so the rail and Settings stay tappable; safe-area inset is included in `--rail-h`. **[CODE]**
- The drawer is exposed ≤ 900 px, which fixed a real 768 px regression: with a 260 px inline sidebar, the top bar's own controls reached x = 792 in a 768 px frame. **[MEASURED before/after]**

### 7. Keyboard simulation

The harness forced the visual-viewport height to 400 px in the 390 × 844 frame and dispatched resize events; `syncAppViewport()` reads `visualViewport.height` and toggles `html.kb-open` when `innerHeight − height > 120`.

| State | `--app-h` | Composer bottom | Rail | Overflow X |
|---|---|---|---|---|
| Keyboard open (simulated) | 400 | 400 | `display:none` | 0 |
| Keyboard closed | 844 | 788 | `display:flex` | 0 |

**[MEASURED]** With the keyboard open, the app shell shrinks to the visual viewport, the rail yields its 56 px to the composer, and the composer's bottom sits exactly at the keyboard edge. **[MEASURED]**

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

New test in `server/test/clientScript.test.js` — *"the mobile shell keeps the composer above the keyboard and never floats an empty pane over it"*:

- viewport meta contains `viewport-fit=cover` and `interactive-widget=resizes-content` **[TEST]**
- `#app` height is `var(--app-h,100dvh)` **[TEST]**
- `syncAppViewport` exists, listens to `visualViewport` resize/scroll, computes `innerHeight − height > 120` **[TEST]**
- `html.kb-open #nav-rail{display:none}` and `#workpane{inset:0 0 0 0}` **[TEST]**
- the removed 62% sheet rule stays removed **[TEST]**
- `.wp-menu` exists with a 44 px minimum **[TEST]**
- coarse-pointer 44 px floor present **[TEST]**

Updated rail test expects the icon-only phone layout and the 40 px floor.

Results:

- `node --test test/clientScript.test.js` → **18 / 18 pass**, 0 fail. **[TEST]**
- `cd server && npm test` (full custom runner) → **505 / 505 pass**, 0 fail, 76.0 s. **[TEST]**
- `npm run check` → exit 0. **[TEST]**
- `client/index.html` and `server/index.html` byte-identical (`cmp` and `md5 b9dec5c8caef70c35c116fdc2cc9e7be` after the final sidebar edit). **[TEST]**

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

- `C:\Users\HP\AppData\Local\Temp\qoder-zearn-rwd\phone-ask-390.png` — Ask at 390, full page.
- `...\phone-ask-390-rail.png` — rail and composer at 390.
- `...\phone-ask-390-bottom.png` — composer/rail junction at 390.
- `...\phone-pane-390.png` — Files pane full-height at 390.
- `...\server.cjs` — the harness server (11 iframes).

The harness lives outside the repository deliberately: it is a measurement tool, not a product feature, and it depends on the browser-use MCP session.

## Files changed by Phase 1

| File | Change |
|---|---|
| `client/index.html` | viewport meta; `--app-h` shell height; `syncAppViewport()`; full-height mobile pane; tab-strip drawer button; drawer ≤ 900; safe-area padding; rail icon layout ≤ 560; touch floors; short-landscape dialog constraint; pane survives reload in the URL; sidebar stops above the rail. |
| `server/index.html` | byte-identical mirror (deploy `fix.cjs` invariant). |
| `server/test/clientScript.test.js` | new keyboard/pane regression test; rail assertions updated to the icon-only phone layout. |

## Outstanding before Phase 1 can be called complete

1. Real iPhone and Android keyboard/safe-area verification.
2. Coarse-pointer emulation (Chrome DevTools or a real touch device).
3. Owner review of the 40 px rail target at 320 px — the alternative is dropping a destination from the bar, which the brief forbids.
