# ZEARN — Responsive UI Test Report

§11 of the redesign brief names ten viewport widths. All ten were measured on the shipped page
(`client/index.html`, byte-identical to `server/index.html`) in the same browser the app runs in.
This is §15 document 5. Every number is a reading; §5 lists what could not be read.

## 1. How it was measured

The automated browser surface here is 319×554 and cannot be resized, and it never gains focus.
Each target viewport was therefore rendered as a **same-origin iframe of the shipped page**
(`http://127.0.0.1:8099/index.html`), sized to the target box. An iframe's CSS viewport *is* its
element box, so media queries, `vw`/`dvh` units, `window.innerWidth` and every layout
calculation resolve exactly as they would on a window of that size.

Two deviations, both deliberate and disclosed:

- a probe stylesheet set `transition:none; animation:none` in the frame, because the first pass
  sampled `#sidebar` mid-slide and reported an off-canvas drawer as being at `x = 0`. At-rest
  geometry is what §11 asks about.
- `visualViewport` was read live in the frame and matched `innerHeight` at every size, so the
  iframe is not a stale-layout proxy.

Method for each row: resize → wait → `getBoundingClientRect()`, `getComputedStyle()`,
`scrollWidth - clientWidth`.

## 2. Drawer and navigation (≤900px)

| width | height | closed `x` | drawer width | open `x` | collapse control | min destination height | horizontal overflow |
|---|---|---|---|---|---|---|---|
| 320 | 568 | −256 | 256 | 0 | `display:none` | 44px | 0 |
| 360 | 640 | −280 | 280 | 0 | `display:none` | 44px | 0 |
| 375 | 667 | −280 | 280 | 0 | `display:none` | 44px | 0 |
| 390 | 844 | −280 | 280 | 0 | `display:none` | 44px | 0 |
| 430 | 932 | −280 | 280 | 0 | `display:none` | 44px | 0 |
| 768 | 1024 | −280 | 280 | 0 | `display:none` | 44px | 0 |

The drawer is `min(80vw, 280px)`: 256px at 320, clamped at 280 from 360 up. Closed, it sits fully
outside the viewport; `.open` brings it to `x = 0` with the scrim shown. The collapse control is
hidden at every drawer width — a remembered desktop collapse cannot leave a phone with a 64px
icon strip, and `applyNavState()` repeats that in JS.

## 3. Expanded shell (>900px)

| width | height | sidebar `x` / width | collapse control | min destination height | horizontal overflow | page height vs viewport |
|---|---|---|---|---|---|---|
| 1024 | 768 | 0 / 264 | `display:flex` | 38px | 0 | equal |
| 1280 | 800 | 0 / 264 | `display:flex` | 38px | 0 | equal |
| 1440 | 900 | 0 / 264 | `display:flex` | 38px | 0 | equal |
| 1920 | 1080 | 0 / 264 | `display:flex` | 38px | 0 | equal |

38px on a pointer viewport is deliberate; the 44px floor is applied at ≤900px and under
`(pointer:coarse)`.

Collapse was exercised, not assumed, at 1440×900: clicking the control measured 264 → 64px with
`.sb-label` and `.sb-search` computed to `display:none`, the tile becoming 51×44,
`aria-expanded` false and the title "Expand navigation"; a second click returned to 264px, and
`localStorage.z_nav` held the value between the two.

## 4. Composer and panel

| width | height | composer bottom | gap to the bottom edge | horizontal overflow |
|---|---|---|---|---|
| 320 | 568 | 540 | 28px | 0 |
| 360 | 640 | 612 | 28px | 0 |
| 375 | 667 | 639 | 28px | 0 |
| 390 | 844 | 816 | 28px | 0 |
| 430 | 932 | 904 | 28px | 0 |
| 768 | 1024 | 996 | 28px | 0 |
| 1024 | 768 | 740 | 28px | 0 |
| 1280 | 800 | 772 | 28px | 0 |
| 1440 | 900 | 872 | 28px | 0 |
| 1920 | 1080 | 1052 | 28px | 0 |

With the workspace panel open at 320×568, `#workpane` measured `0,0,320,568` — the preview is
full-screen, not a floating sheet — and `#main` is `display:none`, so nothing is left stranded
behind it. `⤢ Expand` is disabled there because the panel already fills the window; at 1440 it
took the panel from 460px to the full 1440px and back.

## 4b. The Files pane, measured after §9 was built

Same iframe method, `fetchJson` stubbed so the list is synthetic and no request leaves the
machine. Probe height was 740px below 900px and 900px above it, which is why the heights differ
from §2–§4. The list held three files, one of them `src/components/VeryLongDirectoryNamesHere/app.js`.

| width | search box | row height | per-file copy | doc / pane / list overflow |
|---|---|---|---|---|
| 320 | 286×34 | 43px | 27×28px | 0 / 0 / 0 |
| 360 | 336×34 | 43px | 27×28px | 0 / 0 / 0 |
| 390 | 356×34 | 43px | 27×28px | 0 / 0 / 0 |
| 430 | 406×34 | 43px | 27×28px | 0 / 0 / 0 |
| 768 | 441×34 | 43px | 27×28px | 0 / 0 / 0 |
| 1024 | 295×34 | 43px | 27×28px | 0 / 0 / 0 |
| 1440 | 295×34 | 43px | 27×28px | 0 / 0 / 0 |

Nothing scrolls sideways at any width. At 320px the long path is ellipsised rather than pushing
the row out: `clientWidth` 195 of `scrollWidth` 309, with the whole path still in the row's own
text (so a screen reader gets it) and in its title. Above 900px the search box drops back to
295px because the bar wraps the "Open these files in the panel" button onto its own line —
recorded, not re-tuned.

## 5. A defect this run caught, and what it changed

The first composer pass at 320×568 put `.input-row` with its bottom at **y = 872 in a 568px
viewport** — 304px below the fold, unreachable without scrolling a page that is supposed to be a
fixed shell. `#app` was 900px tall while `visualViewport.height` and `innerHeight` both reported
568.

The cause was not the drawer: `syncAppViewport()` wrote an inline `--app-h` from the visual
viewport on every resize, and that inline value only ever changes when an event arrives. The
height read correctly (568) but no `resize` had fired in the frame, so `#app` kept the 900px
snapshot from when the page booted. Any missed resize — keyboard, rotation, a restored page, an
embedder that resizes a frame — buried the composer with no event left to correct it.

`syncAppViewport()` now pins `--app-h` **only while the visual viewport is genuinely shorter than
the layout viewport** (the keyboard case, which is what iOS needs), and removes the override
otherwise, so `#app{height:var(--app-h,100dvh)}` falls back to `100dvh` — a value the browser
keeps correct by itself. `kb-open` logic is unchanged. A guard test asserts the new condition.

Re-measured after the change, at every one of the ten widths: `--app-h` absent, `#app` height
equal to the viewport, composer 28px above the bottom edge, zero horizontal overflow — with no
event dispatched by the probe.

## 6. What is NOT claimed

- **No screenshot.** The surface reported `visibilityState=hidden` and refused to produce a
  viewport image. Nothing in this report is a visual judgement; it is geometry and computed style.
- **No real device.** Touch is inferred from measured CSS (`min-height:44px` at ≤900px,
  `(pointer:coarse)` rules), not from a phone. The on-screen keyboard path is the mechanism the
  §5 defect describes; a hardware keyboard was never raised.
- **Safe-area insets measured as zero**, because no frame here has a notch or a home bar. The
  `env(safe-area-inset-*)` rules are present and asserted by test; they were never observed to do
  anything.
- **No backend data.** The production API is unreachable from this machine (TLS interception), so
  conversations, projects and artifacts were empty during measurement; the 40-row history used to
  test list scrolling was seeded in page state, for layout only.
- **Drawer interaction is verified; content is not.** Opening the drawer from the panel's ☰,
  choosing a destination, the scrim tap and Escape were all exercised with real events. Whether
  the drawer's *contents* are correct for a signed-in user is unverified here.
