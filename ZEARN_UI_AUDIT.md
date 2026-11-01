# ZEARN UI AUDIT — Phase 0

Brief: *ZEARN — Complete Claude-inspired interface, workspace & artifact presentation redesign* (§1–§16).
This is a redesign of the existing application. No new app, no replacement backend.

**How to read every number below.** `M` = measured by reading the committed source at the
stated file and line. `B` = measured in a browser against a locally served copy of the page.
`U` = not measured; the document says so instead of guessing. Line numbers refer to
`server/index.html` (4451 lines) and `server/index.js` at commit `7d07c7c`, the state this
audit started from. `client/index.html` is a byte-identical mirror of `server/index.html`
(`cmp` clean) and is what Cloudflare Pages actually serves.

---

## 1. What the shell is today

`#app` is a fixed, full-viewport flex row (`index.html:119`). Its children, in DOM order:

| Order | Element | Role | Evidence |
|---|---|---|---|
| 1 | `#nav-rail` | 68 px icon rail, eight destinations | M `index.html:907-920`, CSS `:537` |
| 2 | `#sidebar` | 260 px conversation/project column | M `index.html:923-949`, CSS `:123`, `:548` |
| 3 | `#sidebar-overlay` | mobile scrim | M `:955`, CSS `:124` |
| 4 | `#main` | topbar, modebar, chat, composer | M `:958-1040` |
| 5 | `#pane-split` | 5 px drag handle | M `:1042`, CSS `:550` |
| 6 | `#workpane` | right panel, head + tabs + body | M `:1044-1077` |
| 7 | `#screen` | destination renderer for non-workspace views | M `:1079`, CSS `:619-621` |

Two things follow directly from that table, and they are the two largest gaps in the brief.

### G-01 — There are two competing left navigation surfaces (M)

`#nav-rail` and `#sidebar` are siblings, both permanently visible on the Workspace view.
Together they consume **328 px** before the conversation starts (68 + 260, CSS `:536`, `:548`).
§2 says *"Create ONE flexible, collapsible left sidebar that contains all primary navigation"*
and *"Do not scatter navigation across multiple permanent sidebars."*

Worse, the sidebar is not always there. CSS `:626-628`:

```css
#app:not([data-view="workspace"]) #sidebar{display:none}
#app[data-view="projects"] #sidebar,
#app[data-view="agents"] #sidebar{display:flex}
```

So on Home, Knowledge, Models, Tools and Settings the conversation history **disappears
entirely** and the rail is the only navigation. The user moves between two different shells
depending on the destination — exactly the "several disconnected applications" feeling §1
asks us to remove.

### G-02 — No collapse control, and no remembered state (M)

`openSidebar()` / `closeSidebar()` (`:1435-1436`) only toggle the mobile `open` class and the
scrim. There is no desktop collapse, no expand affordance, and no persisted preference.
The localStorage keys the shell writes are `z_sid`, `z_token`, `z_user`, `z_theme`,
`z_workpane_w`, `z_wp_wide`, `z_density` (M, grep). **No navigation-state key exists.**
§2 requires *"Remember its preferred state."*

### G-03 — The sidebar has no search, and conversations have no rename or archive (M)

Sidebar contents, read in order (`:923-949`): logo, ✕ close, ＋ New Conversation, New Project,
All conversations, Projects list, Tasks (hidden until a project is open), Project Artifacts,
Recent conversations, theme toggle, user + Sign out.

- **Search:** absent. No input anywhere in `#sidebar`.
- **Rename:** absent in the UI *and* on the server. `server/index.js` registers
  `POST /api/conversations` (`:1557`), `GET /api/conversations` (`:1727`),
  `GET /api/conversations/:id` (`:1751`), `DELETE /api/conversations/:id` (`:1762`).
  **There is no PATCH route.**
- **Archive:** absent in the UI *and* in the schema. `CREATE TABLE IF NOT EXISTS conversations`
  (`index.js:550-557`) has exactly `id, session_id, project_id, title, created_at, updated_at`.
  **There is no `archived` column.**
- **Delete:** the server route exists (`:1762`, scoped by `session_id`, then clears
  `conversation_messages`), but **no client control calls it**. `renderConvs()` (`:1499-1503`)
  emits a bare `.conv-item` div with one `onclick="openConv(...)"` and nothing else.

So of the four conversation actions §2 lists, one is half-built (server only) and three are missing.

### G-04 — `title` is writable in principle; `archived` is not (M)

`title TEXT NOT NULL DEFAULT 'New conversation'` already exists (`index.js:554`), and the list
query already selects it (`:1733`, `:1740`). **Rename needs no schema change** — a PATCH route
and a client control are enough.

Archive needs one additive column. The file already uses that exact idiom one line below the
table definition: `ALTER TABLE conversations ADD COLUMN IF NOT EXISTS project_id TEXT`
(`index.js:558`). An additive `ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE`
touches no existing row's meaning and drops nothing. It is still a production schema change,
so it is called out in §6 below rather than assumed.

---

## 2. Destination map — what is real, and what the brief asks for

§2's list and the earlier MASTER IMPLEMENTATION PROMPT's list do not agree. The MASTER prompt
fixed the destinations at Home, Workspace, Projects, Agents, Knowledge, Models, Tools, Settings
(Brain being a Workspace *pane*, not a destination). §2 asks for Home, Projects, **Artifacts**,
Code/Workspace, Agents, Knowledge, **Customize/Skills**, **Integrations/Plugins**.

Resolved by the owner's standing instruction on collisions — *merge strengths, one surface,
never a duplicate system* — and by the MASTER rule that **every visible button must perform
its advertised action**. A nav entry with no backend behind it is a fake button, so none is added.

| §2 entry | Real capability today | Decision |
|---|---|---|
| Home / New chat | `SCREENS.home` (`:4033`), `newChat()` (`:1591`) | keep `home` |
| Projects | `GET /api/projects`, `SCREENS.projects` (`:4069`) | keep `projects` |
| **Artifacts** | `GET /api/artifacts` (`index.js:1689`) → `listArtifacts` (`artifactStore.js:29-38`) returns `id, project_id, filename, format, size_bytes, created_at`; download `:1700`, delete `:1715` | **add a real `artifacts` destination.** Today these rows only appear in a 18 vh sidebar strip (`:944`) |
| Code / Workspace | `workspace` view + `#workpane` | keep `workspace`, label carries "Code" |
| Agents | `SCREENS.agents` (`:4094`) | keep `agents` |
| Knowledge | `SCREENS.knowledge` (`:4136`), `GET /api/knowledge/stats` | keep `knowledge` |
| **Customize / Skills** | **No skills backend exists.** `grep -rn "skill" server/*.js -i` → **zero matches** (M) | **not fabricated.** "Customize" becomes the sidebar *section heading* over the real theme, density and Settings controls. A Skills screen would be a mockup, which §12 forbids |
| **Integrations / Plugins** | MCP servers + tools, `SCREENS.tools` (`:4169`), `mcpGateway.js` | keep the single `tools` destination, labelled **Tools & Integrations**. A second "Plugins" route over the same gateway would be the duplicate system the brief forbids |
| Models | `SCREENS.models` (`:4151`) | keep `models` (§2 omits it; removing it would delete a working capability, which §1 forbids) |
| Settings | `SCREENS.settings` (`:4263`) | keep `settings`, in the Customize group |

Result: **nine real destinations**, all backed by an endpoint or a local preference that
already works. Nothing invented, nothing removed.

---

## 3. Home, composer and conversation (§3, §4)

| Requirement | State | Evidence |
|---|---|---|
| Large central welcome + greeting | present, two of them | M `#welcome` (`:999-1014`) with orb, name, question and **nine** starter chips; `SCREENS.home` (`:4033-4067`) with its own composer and `HOME_TASKS` grid (`:3837`) |
| One elegant composer | **two composers** | M `#inputbar` (`:1017-1039`) in the workspace, `#home-inp` on Home. `homeSend()` (`:3847`) hands off to the workspace |
| Model selector in the composer | **not in either composer** | M `#voice-sel` is a *voice* selector in the topbar (`:967`); model choice lives on the Models screen |
| Chat / agent mode controls | present but scattered | M `#modebar` (`:985-996`) is **ten** permanent buttons: Auto, Chat, Code, Debug, Security, Research, Web, Notebook, Vision, Files |
| Mic, attachment, send, stop | present | M `:1030-1035` |
| Advanced options contextual, not permanent | **violated** | M the ten-button modebar plus `#build-runtime-options` (`:1021`) plus the topbar's build/pane/voice/talk/more cluster (`:962-969`) are all permanent on an ordinary chat |
| Bottom-anchored composer, no permanent dashboards while chatting | mostly present | M `#workpane` is hidden when `data-pane="ask"` (CSS `:622`); Progress/Files/Brain appear on request |
| Markdown, code highlighting, copy, streaming | present | M `md()`, the highlight map (`:3070`), `renderModelAttribution` (`:1532`), SSE recovery (`:1544`) |

The gap here is **consolidation, not capability**. §10 asks for exactly this audit.

---

## 4. Artifact delivery and the preview panel (§5–§9)

Most of this shipped in the earlier S1–S5 pass and is **already real**:

| Requirement | State | Evidence |
|---|---|---|
| Compact artifact card, icon + name + type + description | present | M `artifactCard(spec)` (`:3108`), CSS `.art-card` (`:598-612`) |
| Hover reveals Download; touch keeps it visible | present | M `.art-card:hover .art-dl,.art-card:focus-within .art-dl{opacity:1}` (`:607`) and `@media (hover:none){.art-dl{opacity:1}}` (`:610`) |
| Real ZIP, no placeholder | present | M `zearnDownload()` (`:2647`) → `GET /api/artifacts/:id/download` streams `BYTEA` content (`index.js:1700-1713`) |
| Right panel, conversation stays on the left | present | M `#workpane` is a flex sibling of `#main` (`:1044`) |
| Resizable, expand, close | present | M `beginSplitDrag` (`:2791`), `setPanelWide` (`:2886`), `selectPane('ask')` (`:2761`) |
| Eye = real render, honest about what ran | present | M `panelHeadInfo()` (`:2828-2846`) literally says *"nothing was executed"* and *"no visual preview for …, so this is the source"* |
| Code view, file switching, highlighting | present | M `setBuildMode` (`:2822`), `buildSwitcher` (`:2926-2941`) |
| Copy with feedback | present | M `copyPanelContent()` (`:2914-2925`) reports *Copied* / *Nothing to copy* / *Copy failed* |
| Phone: panel fills the screen, own ☰ | present | M CSS `:778-790` |

**G-05 — toolbar order does not match §6 (M).** §6 specifies
`eye · Code · name+type · Copy(menu) · Expand · ✕`.
The shipped head (`:1045-1059`) is
`☰ · name+type · [Preview | Code] · Copy · Expand · ✕`.
The name sits *before* the view controls, Preview is a word not an eye, and Copy has no menu.

**G-06 — Copy has no menu (M).** `copyPanelContent()` copies one thing: `panelCopyText()`
(`:2847-2852`). §6 asks for *"a clear choice where necessary, such as copying the current file
or relevant source."* With a multi-file build open there is no way to copy a file other than
the selected one.

**G-07 — no file search, no edit, no modified-file tracking (M).** `loadFilesPane()` listed the
archive read-only and flat. §9 asked for search, edit where supported, and tracking modified
files. **Edit stays deliberately unclaimed**: there is no write-back endpoint for a generated
project's source, so an Edit button would be fake. Search, directory structure, per-file copy and
change marks are now built and measured — see §10.

**G-08 — completion summary is not separated from the log (U/M).** The evidence ledger
(`.evi-cols`, CSS `:657`) reports planned/implemented/tested/verified from real server events,
which satisfies §8's *"actual test results, not invented results"*. Whether the *result-first*
ordering §8 asks for reads well on a finished build has **not been measured against a live
build** — see §7.

---

## 5. Responsive (§11)

Measured so far, in a browser against a locally served copy: **1100 px**, **389/390 px**, and
the 524×554 automation tab. **Not measured:** 320, 360, 375, 430, 768, 1024, 1280, 1440, 1920.
Nine of the twelve required widths are still `U`.

Known breakpoints (M): 1100 (`:764`), 900 (`:767`), 700 (`:801`), 560 (`:795`, `:815`),
380 (`:821`), plus `max-height:560px` (`:824`), `pointer:coarse` (`:808`) and
`prefers-reduced-motion` (`:829`).

**G-09 — the phone rail is a permanent 56–60 px column (M).** CSS `:771-776` and `:798-799`
keep `#nav-rail` on screen at every phone width. §2 requires the sidebar to *become* the drawer
on mobile; a permanent rail plus a drawer is two navigation surfaces again. The drawer itself
already exists and works (`:802-803`, `openSidebar()` `:1435`).

**G-10 — the composer's keyboard handling is real and must not regress (M).**
`syncAppViewport()` (`:4401-4409`) mirrors `visualViewport.height` into `--app-h` and sets
`.kb-open` when the difference exceeds 120 px. This was a deliberate fix for iOS. Any sidebar
restructure must leave it intact.

---

## 6. Performance, security and what needs the owner (§13)

- **Preview isolation, secret scanning, ownership scoping** are already implemented:
  `projectSecretScan.js`, `artifactStore.js` scopes every query by `owner_key`
  (`:33`, `:43`), conversations by `session_id` (`index.js:1734`, `:1764`).
- **Lazy loading:** destination screens render on `go(view)` only (`:2719-2729`); the preview
  pane renders on `selectPane('preview')` (`:2771`). No screen polls.
- **Cloudflare rate limiting / WAF:** owner-side configuration. **Not verifiable from this
  repository** — recorded as `U`, not as done.
- **Production schema change:** the additive `archived` column from G-04. Non-destructive
  (`IF NOT EXISTS`, `DEFAULT FALSE`, no row rewritten, nothing dropped) and it follows the
  existing idiom at `index.js:558`, but it *is* a change to the production database and is
  flagged here explicitly rather than slipped in.
- **Standing hazard, unchanged:** the `origin` remote URL embeds a plaintext GitHub PAT.
  The owner must rotate it and reset the remote to
  `https://github.com/zealmugumya-creator/ZEARN-AI.git`. This audit does not print the remote.
- **Mirror hazard, unchanged:** `server/fix.cjs` copies `server/*.html` over `client/*.html`
  during CI. Every change to `server/index.html` must be mirrored by hand and
  `client/sw.js` `SW_VERSION` bumped, or Pages serves a stale shell.

---

## 7. Honest limits of this audit

1. **No live build was run for this audit.** The artifact card, the preview panel and the
   completion summary are verified by *reading the code that renders them* and by the earlier
   S1–S5 browser pass — not by a fresh end-to-end build. §16 Test B/C/D remain `U`.
2. **No production endpoint was queried.** The earlier pass disclosed that loading the shipped
   page locally let its boot code attempt `/health`, `/api/projects`, `/api/conversations` and
   `/api/mcp/approvals` against production; all were refused by CORS preflight, no credential
   was sent and no write was attempted. That disclosure stands.
3. **No real device.** Touch behaviour is inferred from `@media (hover:none)` and
   `(pointer:coarse)` rules, not from a phone. The on-screen keyboard path is inferred from
   `syncAppViewport()`, not observed on iOS.
4. **Skills does not exist.** Zero matches for `skill` across `server/*.js`. §2's
   "Customize / Skills" cannot be delivered as a working destination without building a
   backend, which is outside a UI redesign. It is reported, not faked.
5. **`setupAuthTables` still has no caller** (found in the previous pass, task #74). Unrelated
   to this brief, still open, still the owner's decision.

---

## 8. Gap register

| ID | Gap | Brief | Severity | Phase | Status |
|---|---|---|---|---|---|
| G-01 | Two permanent left navigation surfaces; sidebar vanishes on five destinations | §2, §1 | high | 1 | closed — rail deleted, sidebar renders on all nine views |
| G-02 | No collapse control, no remembered state | §2 | high | 1 | closed — `#nav-collapse`, Ctrl/Cmd+B, `z_nav` |
| G-03 | No conversation search; no rename/archive UI; delete has no client control | §2 | high | 1b | closed — filter box + ⋯ menu with three real actions |
| G-04 | No PATCH route; no `archived` column | §2 | high | 1b | closed — route + additive column (see §7 disclosure) |
| G-05 | Panel toolbar order ≠ §6; Preview is a word, not an eye | §6 | medium | 3–5 | closed — measured order below |
| G-06 | Copy has no menu | §6 | medium | 3–5 | closed — one primary copy plus a three-choice menu |
| G-07 | No file search; no modified-file tracking; edit unsupported by any endpoint | §9 | medium | 3–5 | closed except edit, which no endpoint supports — see §10 |
| G-08 | Result-first summary ordering unmeasured against a live build | §8 | unknown | 6 | open — needs a real build |
| G-09 | Permanent phone rail instead of a drawer-only shell | §2, §11 | high | 1 | closed — drawer off-canvas at ≤900px, measured |
| G-10 | Keyboard/viewport handling must survive the restructure | §11 | guard | 1, 6 | partly closed — arrows, End/Home, Ctrl+B, Escape measured at 390×844 |
| G-11 | Two composers, ten permanent mode buttons, model selector not in the composer | §3, §10 | medium | 2 | open |
| G-12 | No Artifacts destination although the endpoint is real | §2 | medium | 1 | closed — `artifacts` screen over `GET /api/artifacts` |
| G-13 | Nine of twelve required widths unmeasured | §11 | high | 6 | closed for the ten §11 widths — see ZEARN_RESPONSIVE_UI_TEST_REPORT.md |
| G-14 | The six §15 documents did not exist | §15 | high | 0, 6 | two of six written (this file, the responsive report) + the design file |

This file closes the first half of G-14. The remaining documents are written after the work they
describe has actually been done and measured.

---

## 9. What the §6 header became, and how it was measured

The panel header renders, in this order, verified in the shipped page at a 1440×900 viewport:

```
👁 Preview · </> Code · <artifact name> / Source · <file path> · ⧉ Copy ⌄ · ⤢ Expand · ✕
```

`panelCopyOptions()` is the single source for what copy may offer, and it drops any choice whose
text is empty, so a label cannot promise nothing:

| state | choices offered |
|---|---|
| build open in code view | `This file · index.html`, `All 2 source files`, `What is on screen` |
| panel closed | none — Copy and its caret are disabled and the title says "The panel is closed — open a build, file or result to copy it" |

Observed in the rendered page (not inferred from source):

- selecting a menu row closes the menu and re-labels the button `Copy failed` with `warn` styling
  and the real reason in its title, then reverts to `⧉ Copy` after 2.2 s;
- the failure in this environment was `NotAllowedError: Document is not focused` — the automated
  surface never had focus. **The success path ("Copied") is therefore not verified on a real
  clipboard**, only the path that refuses to claim it;
- `⤢ Expand` measured `#workpane` 460→1440px with the sidebar removed from the row, label flipping
  to `Shrink` with the glyph intact, and back to 460px; it is disabled at 319px, where the panel
  already fills the screen;
- the conversation history list scrolls on its own: 40 rows in a 120px box (`scrollHeight` 1404)
  moved `#conv-list.scrollTop` while `#sb-nav` did not shift and `#sidebar` never scrolled
  (`scrollHeight` 900 = its own height, `overflow-y: visible`).

The 40 rows were seeded in the page's own state to measure layout only; no conversation was
written to any database, and the production list endpoint was never reached from this machine.

The measured slack is thin and that is a real finding, not a pass: on a 900px-tall window the
fixed sidebar chrome (top 65 + new chat 41 + search 42 + eight destinations 327 + footer 125 +
account 54 = 654px) leaves 222px for Projects *and* Chats, so history shows about three rows
before it scrolls. §2 asked for all of that chrome to be permanently present; the list does scroll
independently as required, and the density is recorded rather than quietly re-tuned.

---

## 10. What §9's file surface became, and how it was measured

`loadFilesPane()` is now one surface that browses, searches, copies and marks. Its bar is
`<count pill> · Read-only · Open these files in the panel · <search>`, and the list below it is:

```
(root) · 3 files                             index.html             [new]      22 B   Copy
                                             package.json           [changed]  16 B   Copy
                                             README.md                         18 B   Copy
src · 1 file                                 src/app.js             [changed]  18 B   Copy
src/util · 1 file                            src/util/format.js              16 B   Copy
In the archive this build replaced · 1 file  old/theme.css          [removed]
```

Method: the shipped page served locally at `127.0.0.1:8099`, driven in the in-app browser (top
document 492 CSS px) and in a same-origin iframe resized 320→768 px, with transitions disabled and
`fetchJson` replaced by a stub **before** the pane was called, so the file list itself never
touched the network. Everything below is observed output, not inference from source.

| check | observed |
|---|---|
| search input | `type=search`, `id=file-search`, `aria-label="Search files by path"`, 34px tall |
| typing `src` | count pill `2 of 5 file(s) match`; groups re-rendered to `src · 1`, `src/util · 1` |
| typing `format.js` | `1 of 5 file(s) match`; one group; opening it updates the code block, `aria-current` and `?file=src%2Futil%2Fformat.js` |
| typing `theme` | `0 of 2 file(s) match · 2 removed files also listed` — the removed rows stay searchable |
| typing `zzz-nothing` | `No file path contains "zzz-nothing". 5 file(s) are in the saved archive.` |
| clearing | back to `5 files`, all six rows, first file auto-opened |
| copy on a row | `Copy` → `Copy failed`, title carries `Clipboard write failed: … Document is not focused.` — never `Copied` |
| keyboard | search focusable; row and copy buttons focusable; Enter on a row opens it; the removed row's button is `disabled` |
| overflow | `documentElement.scrollWidth − clientWidth = 0` and pane/list overflow `0` at 320, 360, 390, 430 and 768 px |
| long path | `src/components/VeryLongDirectoryNamesHere/app.js` ellipsised (client 195px of 309px), full path in the row's title, and it is still the element's complete text for assistive tech |
| row geometry | rows 43px (40px for the removed row), copy control 27×28px |

**What is not verified, and why.** The marks come from `diffProjectFiles(previous, next)` in
`server/projectBuilder.js`, attached to the build's `file_generated` event. The producer is
unit-tested against five in-memory file sets (no baseline, added/modified/removed, unchanged
rebuild, `null`/`undefined`, malformed entries) and the client refuses to mark anything unless
`baseline === 'previous_archive'` and the record belongs to the project on screen — a diff from
another project was tested and applied nothing. **No real project build was run**, so the
end-to-end wire (model output → SSE → mark) is proven only by the two halves and a UI fed a
payload of exactly the shape the producer emits. That remains open next to G-08.

Edit is still not offered: no endpoint writes a generated project's source back, and the pane
says so in its own words rather than hiding the gap.
