# ZEARN — Unified Interface Design

Phase 1 deliverable for §15 of the redesign brief. It describes the shell that exists in
`server/index.html` (mirrored to `client/index.html` by `server/fix.cjs`), not a proposal.
Every number below was read from the rendered page; §6 of this file says which readings are
inference rather than observation.

## 1. One navigation surface

There is exactly one primary navigation element: `#sidebar`, rendered on every destination.
The former `#nav-rail` is deleted and a guard test fails if `id="nav-rail"`, `.rail-btn`,
`--rail-w`, `.rail-foot` or `.rail-brand` returns — §2's "do not scatter navigation across
multiple permanent sidebars" is enforced by the suite, not by intent.

Three states, one element:

| state | when | geometry |
|---|---|---|
| expanded column | default, pointer viewport | `width: var(--nav-w)` = 264px |
| collapsed strip | `#app[data-nav="collapsed"]`, desktop only | 64px, labels/search/sections hidden |
| slide-out drawer | `≤900px`, always expanded while open | `min(80vw, 280px)`, `position:fixed`, `translateX(-100%)` until `.open` |

The drawer is off-canvas *closed by default* at every width the brief lists: measured
`x = -256 / -280 / -280 / -280 / -280 / -280` at 320 / 360 / 375 / 390 / 430 / 768, and
`x = 0` for all of them once `.open` is set. The collapse control is `display:none` below
901px — a 64px icon strip inside a 280px drawer would waste the width it just claimed — and
`applyNavState()` repeats that in JS (`navCollapsed && window.innerWidth > NAV_DRAWER_MAX`),
so a remembered collapse cannot leave a phone with an icons-only drawer.

Only one rule in the whole sheet pushes the drawer off-canvas (asserted by test), because two
breakpoints had grown a duplicate copy that fought the desktop shell rule for `width`.

## 2. Destinations

`#sb-nav` carries eight `.sb-nav-btn` controls; `VIEWS` has nine entries because Settings is
reached from the footer, which §2 asks for ("Settings" at the bottom, not in the main list).

Order and plain-language labels, as measured from the live DOM:
`Home · Workspace · Projects · Artifacts · Agents · Knowledge · Models · Tools & Integrations`,
with `Settings` in `.sb-foot` beside the theme and density controls.

Each was checked against a real endpoint before it was allowed on screen (see the audit's
resolution table). Two §2 names were deliberately **not** turned into buttons:

- **Skills / Customize** — no backend exists (`grep -rn skill server/*.js -i` → zero matches),
  so "Customize" became a real footer section (theme, density, Settings) rather than a dead tab.
- **Integrations** — mapped onto the single existing `tools` destination and renamed
  "Tools & Integrations", instead of a second screen over the same data.

## 3. Inside the sidebar

```
logo · collapse ◂ · ✕ (drawer only)
New conversation
Search conversations            #conv-search, filters by title, live
[nine destinations]
Projects            ＋  All conversations · project rows · Tasks · Project artifacts
Chats and tasks     🗄  archived filter
   conversation rows — independently scrolling
Customize           theme · density · Settings
account · Sign out
```

`.sb-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column}` and
`#conv-list{flex:1 1 auto;min-height:120px;overflow-y:auto}`. Measured with 40 rows in the list:
`#conv-list` `clientHeight` 120 / `scrollHeight` 1404 and its `scrollTop` moved, while `#sb-nav`
did not shift and `#sidebar` itself never scrolled (`scrollHeight` 900 = `clientHeight` 900).

Each row is built with DOM nodes rather than `innerHTML` string interpolation, so a conversation
title containing markup cannot inject into the shell. The `⋯` menu offers Rename, Archive/Restore
and Delete, all three bound to `PATCH /api/conversations/:id`; a failure writes into the sidebar
the user is looking at (`convFail`) and into the chat column, never only to the console.

## 4. Workspace and the §6 header

The workspace keeps `#main` (conversation + composer) and one optional `#workpane`; no file
explorer, terminal or dashboard is permanently resident while chatting. The header renders, in
order: `👁 Preview · </> Code · name and file type · ⧉ Copy ⌄ · ⤢ Expand · ✕`.

- Preview/Code are `aria-pressed` toggles in one segmented group, and their `title` says what the
  current file *can* do — "no visual preview for .js, so this is the source" — rather than
  promising a render that will not happen.
- Copy is one primary action plus a caret menu. `panelCopyOptions()` returns only choices that
  actually hold text, so the menu never lists an empty copy. The button re-labels itself `Copied`
  **after** `navigator.clipboard.writeText` resolves, and `Copy failed` with the reason in its
  title when it does not.
- Expand is disabled below 701px, where the panel already fills the window, and its label
  changes through `setToolLabel()` so the `⤢` glyph survives (`⤢ Expand` ⇄ `⤢ Shrink`).
- ✕ closes the panel to the conversation without deleting anything.

`#pane-split` remains a real separator (`role="separator"`, keyboard arrows) and the pane bodies
are lazy: a pane is only rendered when selected.

## 5. State, focus and keys

| thing | where it lives | reset |
|---|---|---|
| collapse preference | `localStorage.z_nav` | Settings → reset |
| panel width / wide | `z_wp_w` / `z_wp_wide` | Settings → reset |
| theme, density | `z_theme` / `z_density` | Settings → reset |
| route | URL hash (`#/artifacts`, `#/c/<id>`) | — |

Keys: `Ctrl/Cmd+B` collapses, `↑ ↓ Home End` walk the destination list with roving focus,
`Esc` closes — in this order — an open row menu, then the drawer, then the panel. One document
listener owns `Esc`; the top-bar overflow menu's own handler no-ops when its menu is already
hidden, so one press cannot close three things. Opening a conversation menu moves focus to its
first item; closing it returns nothing to the trigger on purpose, because the row it belongs to is
still on screen.

## 6. What this file does not claim

- No screenshot exists: the automated browser surface reported `visibilityState=hidden` and
  refused to produce a viewport image. All geometry here is `getBoundingClientRect` /
  `getComputedStyle` in that same surface, with transitions disabled in a probe stylesheet so a
  mid-animation sample could not be mistaken for an at-rest value.
- The clipboard success path is unverified. The observed result was `NotAllowedError: Document is
  not focused`. What was verified is that the interface refuses to report a copy it did not make.
- The production API was unreachable from this machine (TLS interception), so real conversation,
  project and artifact lists were empty during measurement. The 40-row history was seeded in page
  state, for layout only.
- Nine destinations and the drawer were measured as *rendered layout*. Whether the Artifacts screen
  shows a user's real artifacts, and whether rename/archive round-trips against Neon, still needs
  a run against a reachable backend — recorded as unverified, not as a pass.
