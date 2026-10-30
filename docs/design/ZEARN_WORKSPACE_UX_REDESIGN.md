# ZEARN Workspace — UX audit, information architecture, design system and implementation plan

**Status:** Stage 1 deliverable for the workspace redesign. It documents what exists today,
what is genuinely wired, and what must be built before a control can appear. No interface
code was changed by this document.

**Evidence basis:** working tree at `6eb9fcd` plus the uncommitted document-routing fix
(`client/index.html`, `server/docRequest.js`). Counts come from `wc`, `grep` and the test
runs recorded in section 7. Anything not observed is labelled *unverified*.

---

## 1. Existing application audit

### 1.1 How the product is delivered today

| Fact | Evidence |
|---|---|
| Express serves the **source** client folder, not the Vite build output | `server/index.js:370` `const CLIENT_DIR = path.join(__dirname, '..', 'client')`; `index.js:3122` catch-all sends `client/index.html` |
| 14 user-facing HTML pages, each with one inline script | `client/*.html` |
| The main page is 2,576 lines: 565 CSS lines inside `<style>`, 1,707 JS lines inside `<script>` | `client/index.html` |
| A separate React/Vite app exists and is **orphaned** | `client/src/App.tsx` (686 lines), `components/AdminPanel.tsx` (362), `CodeBlock.tsx` (55), `services/api.ts` (87), `services/stream.ts` (30); no HTML file references `/src/main.tsx` |
| Its API client talks to a stale contract | `client/src/services/api.ts:1` defaults to `http://localhost:3001/api`, and `api.ts:58` posts a browser-supplied `history` that the backend deliberately ignores (`server/index.js:643` comment "Never trust browser-provided history") |
| Service worker is network-first for HTML but **cache-first for JS/CSS** | `client/sw.js:44-59` (documents) vs `client/sw.js:61-70` (assets) — moving code into `.js` files creates a stale-version risk |
| Pages are a scatter, mostly reachable only by direct URL | `client/index.html:672-681` opens notebook/home/vision/monitor/command-center/mcp-panel; the other pages have no entry point |
| Six pages implement their own chat | `index.html`, `zearn-simple.html`, `zearn-voice.html`, `zearn-monitor.html`, `zearn-home.html`, `notebook.html` all call `/api/chat/...` with different payloads |
| No CSP is sent by the backend | `_headers` is Cloudflare-Pages-only; `server/index.js:211-244` sets CORS and JSON limits only |

### 1.2 Capability map: what the interface can really be built on

Status legend — **real**: endpoint + client path exist and are exercised by tests;
**partial**: exists but conditional; **absent**: no endpoint anywhere in the server.

| Capability | Endpoint(s) | Status | Notes |
|---|---|---|---|
| Chat turn, streaming, traces | `POST /api/chat/:conversationId` (`index.js:622`) | real | SSE events: `text`, `turn_trace`, `model_metadata`, `file_generated`, project `phase`, `cancelled`, `paused`, `[DONE]` |
| Identity and ownership | `resolveConversationIdentity` (`index.js:287`), `getConversationOwnerKey` (`authUtils.js:20`) | real | Bearer token, `x-zearn-token`, or guest id matching `^g_[a-f0-9]{48}$`; admin token |
| Turn idempotency | `chatTurnStore.js` (`claimChatTurn`, `hashChatPayload`) | real | `requestId` UUIDv4 + payload hash; retry reuses the key |
| Projects / tasks / artifacts | `index.js:1487-1627` | real | Owner-scoped, ZIP artifacts persisted to `zearn_artifacts` |
| Run lifecycle | `projectRunRoutes.js:12/34/55` (cancel, pause, retry, resume) | real | Leases survive restart; retry restarts code generation, not partial output |
| Project source | `projectSourceRoutes.js:12` | **read-only** | Returns `{project, files}` extracted from the saved ZIP. **No write, create, rename, move or delete endpoint exists** |
| Static preview | `projectPreview.js:33/69/79/88/94`, `GET /preview/:id/*` | real, bounded | In-RAM, 20 global / 3 per owner, 1 h TTL, 50 files / 3 MiB, dependency-free sites only; everything else returns `preview_status: unsupported` |
| Interactive preview | `projectSourceRoutes.js:29` | partial | Needs `E2B_API_KEY`; gated in `projectRuntimeSelector.js:54-56` |
| Sandbox build/test execution | `projectRuntimeExecution.js`, Daytona/E2B adapters | partial | Explicit opt-in (`executeChecks`), disabled by default, provider-key dependent |
| Document generation | `docAgent.js` + `docRequest.js` | real | pdf, docx, xlsx, pptx, csv, json, xml, md, txt, zip |
| Tools / MCP | `index.js:1892-1960` (types, servers, tools, execute, permissions, approvals, audit) | real | Per-tool `risk` and `schema` exposed by `/api/mcp/types` (`index.js:1892`) |
| Knowledge administration | `index.js:1256-1813` (stats, batch, quarantine, promote, promotions ledger, self-audit) | real | `requireAdmin` only — not owner-scoped, so it belongs in the admin surface |
| Model/provider status | `GET /api/providers` (`index.js:2119`), `GET/POST /api/admin/ai/*` (`2145/2168`) | real | Read-only; **there is no user-facing model configuration endpoint** |
| Memory / profile | `GET /api/memory/:sessionId` (`1814`), `GET /api/self` (`1162`) | real | Owner-scoped |
| Search | `index.js:1962-1987` (github, npm, mdn, web) | real | Server-side proxies |
| Vision | `index.js:1851/2264/2316` | real | Own limiter and payload validation |
| **Code editor save** | — | **absent** | No route accepts file content back |
| **Terminal / shell** | — | **absent** | Deliberate: `client/src/services/api.ts:79-80` throws "Code execution is disabled" |
| **Git operations** | — | **absent** | No route; the UI only opens `https://dash.cloudflare.com`, `dashboard.render.com`, `supabase.com/dashboard` (`index.html:797-799`) |
| **Diff view** | — | **absent** | No diff producer; source route returns whole files |
| **Deployment** | — | **absent** | GitHub Actions posts a Render deploy API call (`​.github/workflows/deploy.yml`), but no product endpoint or status feed |
| **Logs stream** | `GET /api/alerts/stream` (`index.js:2414`) | real but admin-only | Not project-scoped |
| Office/security/incident/business/rootnet | `index.js:2039-2098`, `2360-2477` | real | ~25 admin routes unrelated to a development workspace |

### 1.3 Interface defects that block the target experience

Measured in `client/index.html` unless stated otherwise.

1. **One dark theme.** `:root` defines 12 tokens (`index.html:16-23`); `prefers-color-scheme`
   appears 0 times; there is no light value set anywhere.
2. **Display faces used as UI and code fonts.** `--font:'Syne'`, `--mono:'Orbitron'`
   (`index.html:23`), loaded from Google Fonts (`index.html:16`). Orbitron as a code face is
   unreadable at 10-12 px, which is exactly the size used in the source dialog (`index.html:136`).
3. **Accessibility is thin.** 9 `aria-label`, 5 `aria-pressed`, 3 `aria-live`, 2 `role=` in
   2,576 lines; no `:focus-visible` rule; no `prefers-reduced-motion`; mobile file/code sizes
   are 10 px.
4. **No routing or deep links.** No hash router and no `history` use, so reload loses the
   selected project, the active file and the conversation position. The roadmap already
   requires resume-after-reload.
5. **Navigation is a mode strip, not a model.** `index.html:686-695` mixes real modes
   (auto/chat/code/debug/security/research/web/files) with page links (`notebook`, `vision`)
   inside the same `mode-btn` group — a control that looks like a mode changes the URL and
   loses chat context.
6. **State lives in globals and inline handlers.** 84 `onclick="..."` attributes bound to
   module-scope functions, 51 inline `style="..."` attributes, 64 `innerHTML` assignments
   (`md()` at `index.html:1876` renders model output into HTML).
7. **Decorative panels dilute the product.** `#avatar-panel` (744), `#monitor` (768) with a
   password-lock overlay (`index.html:2098`), canvas animation `startAvAnim` (`index.html:1992`).
   The prior audit already had to assert that `zearn-home.html` no longer fakes device,
   security and resource telemetry (`server/test/clientScript.test.js:196-203`).
8. **Message destination is invisible.** The document-routing bug fixed today was caused by
   `buildMode` silently selecting `/api/agent/build` for any long text; users could not see
   which endpoint a message would hit. Any redesign must make the destination explicit.
9. **Errors are raw.** The server's validation string was shown verbatim, with a
   duplicate-build hint appended to a 400 response.
10. **Duplicated, drifting chat implementations** across six pages make any UX or security
    fix multiply (this page is the reason `clientScript.test.js` asserts behaviour strings
    rather than unit-testing components).

### 1.4 Functionality that must survive the redesign

- The SSE contract and every event type listed in 1.2; `[DONE]` handling; heartbeat comments.
- `requestId` idempotency and the retry button that replays the original payload.
- Owner scoping (`conversationOwnerKey`), never trusting browser-supplied history or roles.
- Project/task/run/artifact persistence, ZIP artifacts, document files and their download routes.
- Security posture: 8 MB JSON limit, `x-frame-options`/`nosniff` headers, MCP risk gating and
  approval queue, path-safe document filenames, preview `sandbox` without `allow-same-origin`,
  `no-store` on project source, rate limiters on auth/chat/vision/diagnostics.
- Test assets: 139 core tests, 252 project tests, including `server/test/clientScript.test.js`,
  which asserts specific strings inside `client/index.html`. A rewrite must migrate those
  assertions, not delete them.

---

## 2. Proposed information architecture

Two planes, one state store. **Build** is what the brief calls the development workspace;
**Operate** is the admin surface that already exists (knowledge, providers, MCP audit,
security, incidents, network) and must stop competing with the workspace for screen space.

```
ZEARN
├── Build plane (owner-scoped, project-first)
│   ├── Home            recent projects, in-flight runs, unread results
│   ├── Workspace       Ask · Progress · Files · Preview        ← primary surface
│   ├── Projects        list, runs, tasks, artifacts            (existing endpoints)
│   ├── Agents          activity timeline, approvals queue      (turn_trace + phases + MCP)
│   └── Documents       generated files, expiry, download       (docAgent)
├── Knowledge plane
│   ├── Knowledge       retrieval test, own notes               (owner-scoped subset)
│   └── Models          provider status, cascade, diagnostics   (read-only)
└── Operate plane (admin token required)
    ├── Tools           MCP servers, tools, permissions, audit
    ├── Diagnostics     incidents, security, network, business
    └── Settings        theme, density, session, PWA install
```

Mapping the brief's eight sidebar items onto real data:

| Sidebar item | Data source | Deliverable today? |
|---|---|---|
| Home | `/api/projects`, `/api/conversations`, `/api/projects/:id/runs` | yes |
| Workspace | `/api/chat/:id`, `/api/agent/build`, `/api/projects/:id/source`, `GET /preview/:id/*` | yes, **read-only files** |
| Projects | `/api/projects`, tasks, runs, artifacts | yes |
| Agents | `turn_trace` SSE, project `phase` events, `/api/mcp/approvals` | yes — observe and approve, not direct agent control |
| Knowledge | `/api/knowledge/stats`, `/api/admin/knowledge*` (admin) | yes, gated |
| Models | `/api/providers`, `/api/admin/ai/diagnostics` | read-only status; **no config endpoint** |
| Tools | `/api/mcp/types`, `/api/mcp/servers`, `/api/mcp/audit` | yes |
| Deployments | none | **no** — must render "not connected" with the real external dashboards named |

Simple Mode and Advanced Mode are *densities over this one tree*, not two applications: the
same state object drives both, so switching never loses the project, conversation, open file
or run (brief §4). Mobile shows the same tree as stacked sheets: Ask → Progress → Preview →
Files, in that priority order.

Durable state: the URL carries `project`, `conversation`, `run` and `file` so a reload
resumes; the conversation is a *view* of canonical project state, matching Stage 2 of
`ZEARN_VIBE_ENGINEERING_ROADMAP.md`.

---

## 3. Screen and component inventory

### 3.1 Screens

| Screen | Panes | States required | Feeding endpoints | Build cost |
|---|---|---|---|---|
| Workspace / Ask | composer, thread, context chips | idle, streaming, awaiting-approval, error, offline | `POST /api/chat/:id`, `GET /api/conversations/:id` | on existing |
| Workspace / Progress | plan, steps, tool calls, evidence table | running, paused, cancelled, failed, done | project `phase`, `turn_trace`, `/api/projects/:id/runs/:runId` | on existing |
| Workspace / Files | tree, search, modified markers, code view, save status | empty, loading, read-only, unsaved, error | `GET /api/projects/:id/source` | read-only on existing; **write needs Stage D** |
| Workspace / Preview | frame, viewport sizes, reload, stop, runtime errors | unsupported, starting, live, expired, stopped | `/api/projects/:id/interactive-preview`, `GET /preview/:id/*`, `DELETE /api/project-previews/:id` | on existing |
| Projects | list, create, per-project runs/tasks/artifacts | empty, loading | `/api/projects*`, `/api/artifacts*` | on existing |
| Agents | timeline per run, approvals, error/recovery notes | empty, pending approvals | `/api/mcp/approvals`, `turn_trace` | on existing |
| Documents | list, format, expiry, download | empty | `/api/files/list`, `/api/files/download/:filename` | on existing |
| Knowledge | stats, search, quarantine, promote | empty, admin-only | `/api/knowledge/stats`, `/api/admin/knowledge*` | on existing, admin |
| Models | provider status, cooldowns, test run | partial (no keys) | `/api/providers`, `/api/admin/ai/*` | on existing, read-only |
| Tools | servers, tools, permissions, audit | empty | `/api/mcp/*` | on existing |
| Deployments | provider list, last attempt, health | **not connected** | none | honest empty state only |
| Settings | theme, density, session, install, logout | — | `/api/me`, `/api/auth/logout` | local + existing |

### 3.2 Components (design-system primitives)

`AppShell`, `NavRail`, `PanelSplit` (resizable/collapsible, persisted), `ContextBar`
(project · conversation · mode · destination), `Composer` (attachments, length meter,
destination indicator), `Thread`, `MessageRow`, `AgentPillBar`, `PlanCard` (approve/adjust),
`StepList` (planned / implemented / tested / verified), `EvidenceTable`, `ApprovalRequest`,
`ErrorNotice` (cause + action, never raw JSON), `EmptyState`, `Skeleton`, `Toast`,
`FileTree`, `EditorTabs`, `CodeView` (read-only now), `DiffView` (**blocked: no producer**),
`SaveStatus` (**blocked: no write endpoint**), `PreviewFrame` + `PreviewToolbar`,
`RunStatusChip`, `ArtifactCard`, `DocumentCard`, `ModelStatusCard`, `ToolCard`,
`KnowledgeRow`, `MetricTile` (only real values), `DataTable`, `Modal/Drawer`,
`Tooltip`, `Progress`.

Rules for every component: one owner-scoped endpoint or one local state; declared loading,
empty, error and unsupported states; no control without a handler; no status text that a
test cannot trace to a real response.

---

## 4. Design system specification

**Principles:** quiet chrome, loud content; state is always attributable to an endpoint;
colour supplements text, never replaces it; density is a user choice, not a different product.

### 4.1 Tokens

```css
:root[data-theme="dark"]{
  --bg:            /* page */            --surface:  /* panels */   --surface-2: /* insets */
  --border:        /* 1 px structure */  --border-strong:
  --text-1: --text-2: --text-3:          /* body, secondary, muted — 4.5:1, 4.5:1, 3:1 on --bg */
  --accent: --accent-hover: --accent-text:
  --ok: --warn: --danger: --info:        /* each paired with an icon and a word */
  --focus:                              /* 2 px ring, 3:1 against adjacent colours */
  --code-bg: --code-keyword: --code-string: --code-number: --code-comment:
}
:root[data-theme="light"]{ /* same names, independent values, no filter inversion */ }
```

Spacing on a 4 px base (`--s-1 … --s-8`), radii `6/10/14 px` (retire the single 16 px),
elevation by border + tint rather than stacked shadows, explicit `--z-panel/--z-modal/--z-toast`.

### 4.2 Type

- UI: system stack (`ui-sans-serif, system-ui, "Segoe UI", Roboto, Arial`), 13 px body in
  dense mode, 14 px in comfortable; scale 12/13/14/16/20/24.
- Code and terminal: `ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, monospace`,
  12.5-13 px, 1.5 line-height, tab width 2, never below 12 px on mobile.
- `Syne`/`Orbitron` are retired from UI text and code; at most one display face remains for
  the wordmark, self-hosted with `font-display: swap` so the product works offline.

### 4.3 Layout and responsiveness

Desktop ≥ 1280: nav rail 68 px + Ask column (min 380 px) + working column (Files/Preview).
1024-1280: two columns, third as a tab. 760-1024: collapsible rail, panels as tabs.
< 760: single column, tab bar Ask · Progress · Files · Preview, sheet modals, 44 px targets,
no horizontal scroll, no 10 px text. Panels keep size/collapse state per project.

### 4.4 Interaction, motion, a11y

- Every focusable element gets a visible `:focus-visible` ring; full keyboard operation of
  the composer, tabs, tree, approvals and panel resizers; `Escape` closes overlays and returns
  focus; arrow keys move in tree/tab lists (`role="tree"`, `aria-selected`).
- `aria-live="polite"` for run status, `"assertive"` for failures; `aria-pressed` on toggles;
  streaming text uses `aria-busy`.
- Motion: 120/180/240 ms, only for state change; all of it inside
  `@media (prefers-reduced-motion: no-preference)`.
- Icons: one inline SVG sprite (24 px grid, 1.5 px stroke) replacing the emoji labels; the
  `lucide-react` dependency already declared in `client/package.json` stays unused by the
  no-build shell rather than becoming a second icon source.
- Contrast checked per theme; status pills carry an icon + word.

### 4.5 Delivery constraint

The redesign ships as `client/design-system.css` plus `client/app/*.js` **only if** the
service-worker strategy changes first: `client/sw.js:61-70` caches JS cache-first, so a plain
`app.js` would serve stale logic after deploy. Either keep the script inline in the
`no-store` HTML (current behaviour, verified working) or use content-hashed filenames. This
is a decision, not an assumption.

---

## 5. Implementation plan

Each stage is independently shippable, keeps every existing contract, and states what it
proves. Nothing below authorises a push or a deploy.

**Stage A — design-system foundation, no behaviour change.**
Add the token layer (dark + light), system typography, focus rings, reduced-motion,
`data-theme` toggle in Settings, and restyle the existing shell, sidebar, composer and message
rows. Remove or relocate the avatar and monitor novelties behind a "Labs" flag.
*Preserved:* every function, the SSE loop, idempotency, project routing.
*Verification:* `server/test/clientScript.test.js` assertions carried over and still green,
`node --check`, core 139 + project 252, manual theme/density/keyboard pass.
*Rollback:* revert the stylesheet and the `<html>` attribute.

**Stage B — workspace shell with real navigation.**
Introduce the nav rail, the four workspace panes, resizable/collapsible panels, and URL state
(`project`, `conversation`, `run`, `file`), with resume-on-reload. Merge the six chat pages
into one composer; keep the standalone tools (Vision, Notebook, MCP panel) as destinations in
the rail rather than mode buttons.
*Preserved:* `/api/chat` and `/api/agent/build` request shapes, retry semantics, pending-turn
recovery.
*Verification:* add browser-level tests for reload/resume and panel state; keep clientScript.

**Stage C — evidence-first Progress.**
Render `turn_trace` and project phases as planned / implemented / tested / verified columns
with timestamps and per-item evidence, the MCP approval queue inline, and `ErrorNotice`
showing cause + action. No new endpoints required.
*Rule:* a status only appears when a real event produced it (section 1.2).

**Stage D — the write path (first backend change).**
Add owner-scoped project file operations — read is done, so: `PUT/PATCH` file content, create,
rename, delete, plus a diff producer that compares saved source against the model's proposed
change — with path-traversal defence equivalent to `assertSafeApiPath` in `server/mcpGateway.js`,
size caps, audit records and tests. Only then does the editor gain tabs, save status and the
diff view; until then Files is explicitly read-only and says so.
*Requires:* a plan review before implementation, because it changes data contracts.

**Stage E — runtime parity: terminal, logs, real preview.**
Surface commands, install output, build/test results and runtime logs **only when** the
Daytona/E2B adapter is configured (`projectRuntimeSelector.js:54-56`); otherwise show the
capability as unavailable, mirroring today's `preview_status: unsupported`. Follows Stage 3/5
of `ZEARN_VIBE_ENGINEERING_ROADMAP.md`.

**Stage F — knowledge, models, tools screens.**
Rebuild the admin pages onto the design system, split owner-scoped from admin-token views,
and keep Models read-only until a configuration endpoint exists.

**Stage G — deployments and Git.**
Blocked on real integrations. Until then Deployments is an honest "not connected" screen that
names the external dashboards a human must use — the current `window.open` links
(`client/index.html:797-799`) move there rather than pretending to be a feature.

**Security/ops notes carried forward:** add a CSP via Express middleware (currently only
Pages `_headers` exists), keep `Cache-Control: no-store` on stateful responses, and treat
Cloudflare rate limits/bot/WAF rules as owner-side configuration that cannot be verified
from this repository — they must be tested against real traffic before being enabled broadly.

---

## 6. Decisions needed before Stage A ships

1. **Foundation:** keep the no-build inline-script client (fastest, locally verifiable today)
   or adopt the orphaned React/Vite app (needs a working install/build, currently blocked here
   by registry TLS interception, and a serving change from `client/` to `client/dist`).
2. **Fate of the 13 legacy pages:** consolidate into the workspace with redirects, or keep as
   separate tools behind the nav rail.
3. **Stage D authorization:** whether to add project file-write endpoints now.

---

## 7. Verification performed for this audit

| Command / check | Result |
|---|---|
| `grep -n "app.(get\|post\|put\|patch\|delete)(" server/index.js` | 110 route registrations enumerated, tabled in §1.2 |
| `grep` of `projectRunRoutes.js`, `projectRuntimeRoutes.js`, `projectSourceRoutes.js` | 6 additional registered routes |
| `grep -oh "CREATE TABLE IF NOT EXISTS" server/*.js` | 43 code-created tables; `services/database/schema.sql` adds 32 more names |
| `grep` per page for `/api/...` | endpoint usage tabled in §1.1 |
| Counts in `client/index.html` | 2,576 lines; 565 CSS / 1,707 JS; 12 `:root` tokens; 51 inline `style=`; 84 `onclick=`; 64 `innerHTML`; 9 `aria-label`; 0 `prefers-color-scheme` / `prefers-reduced-motion` / `focus-visible` |
| `node --check` + `npm run test:core` | pass, 139/139 |
| `npm test` (project suite) | pass, 252/252, 0 skipped |
| Local boot, `POST /api/agent/build` with a 9,000-character task | HTTP 400 naming `9000` (today's routing fix, uncommitted) |

**Unverified:** what Cloudflare Pages actually serves (`client/dist` vs `client/`), whether the
CI `client` job passes (no `gh` access in this environment), live provider behaviour, and any
browser rendering of the proposed design system.

---

## 8. Stage A — what shipped, and what was measured (2026-10-30)

Scope held to the §5 definition: **design-system foundation, no behaviour change.** No endpoint,
request shape, SSE handler or storage key was touched. All work is in `client/index.html`, plus
two values in `client/manifest.json`.

### 8.1 What changed

| Area | Change |
|---|---|
| Theme model | `:root[data-theme="dark"]` and `[data-theme="light"]` token sets; `<html>` carries `data-theme="dark"` as the no-JS default |
| Boot | inline `<script data-theme-boot>` reads `localStorage.z_theme`, else `prefers-color-scheme`, and sets the attribute **before** first paint so there is no flash |
| Tokens | 71 tokens defined: colour, 4 px spacing scale, type scale, radii, z-layers, motion durations |
| Legacy aliases | `--cyan`, `--cyan2`, `--bg2`, `--s2`, `--bhi`, `--green`, `--r` now alias real tokens — `--bg2`, `--s2`, `--bhi`, `--green` were **referenced but never defined** before this stage |
| Type | Google Fonts link removed; `--font` is the system UI stack, `--mono` a system mono stack. `Syne` and `Orbitron` no longer appear in the file |
| A11y | `:focus-visible` ring, `prefers-reduced-motion` block, `color-scheme` per theme, 11 px text floor, mobile code ≥ 12 px, 44 px-row tap targets |
| Controls | 9 welcome chips and 5 clickable `div`/`span` controls converted to `<button type="button">`; `#send-btn`, `.sb-close`, the attachment clear button, `#ap-src-txt` given `aria-label`; `#inp` given `aria-label`; two click-to-dismiss backdrops marked `aria-hidden="true"`; `#sidebar` → `role="navigation"`, `#main` → `role="main"`; the welcome question became the page `<h1>` |
| Theme control | sidebar-footer button (`#theme-btn`) rather than a top-bar button, because `@media(max-width:700px)` hides `.tb-actions .tb-btn:not(#talk-btn)` |
| Meta | duplicate `<meta name="theme-color" content="#00d4ff">` removed — two conflicting values existed; `manifest.json` `theme_color`/`background_color` aligned to `#070c14` |
| Robustness | `loadConvs()` now rejects a non-array history payload at the boundary instead of throwing inside `renderConvs()` |

### 8.2 Measured

| Check | How obtained | Result |
|---|---|---|
| `npm run test:core` | run in `server/` | **139 pass / 0 fail / 0 skipped**, 7,957 ms |
| `npm test` (project suite) | run in `server/` | **252 pass / 0 fail / 0 skipped**, 40,377 ms |
| `node --test test/clientScript.test.js` | run in `server/` | **8 pass / 0 fail** — every string assertion carried over, none edited or deleted |
| Undefined CSS variables | script over `client/index.html`: collected `var(--x)` in style + body, compared to declarations | **0** (was 4) |
| Literal colours outside the theme blocks | same script, `<style>` body excluding the two `[data-theme]` blocks | **0 numeric `rgb()`/`rgba()`, 0 dark-only hex** |
| Literal colours in body markup | `grep 'style="[^"]*\(rgba\?([0-9#]\|#[0-9a-f]{3,8}\)'` | **0** — 16 remaining inline colour styles all resolve through tokens |
| Sub-11 px text | `grep 'font-size:\s*(9\|10)px'` | **0** (was 2 declarations) |
| Stylesheet size | line count of the `<style>` block | 565 → **662 lines**; file 2,576 → 2,706 lines |
| WCAG AA contrast, light | browser probe over 18 text/background pairs, alpha-composited through the parent chain, gradient stops evaluated per stop | **0 failures**, range **4.64 – 16.67** |
| WCAG AA contrast, dark | same probe | **0 failures**, range **4.68 – 16.79** |
| Accessible names | browser probe over 86 interactive elements, counting name from `aria-label`/text/`aria-labelledby`/`title`/`alt`/`placeholder`/implicit `<label>` | **0 unnamed** (was 8 with no name at all, 13 glyph-only) |
| Keyboard focus ring | real `Tab` keypress, then read `document.activeElement` computed outline | `:focus-visible` matched, `outline: 2px solid var(--focus)` with offset; first stop is the Sign In tab |
| Theme toggle | browser: `applyTheme()` both ways | flips `data-theme`, persists `localStorage.z_theme`, updates `meta theme-color` and its own label; **1** theme-color meta remains |
| Console errors | `list_console_messages` after load | none; the conversation list shows its honest "temporarily unavailable" state against a backend-less server |

Two light-theme pairs initially **failed** AA and were fixed by darkening the light accent tokens:
`.mode-btn.on` 3.97 → 5.41 (`--purple` `#6a51d8` → `#4f38c4`) and `#project-build-topbar`
3.84 → 5.15 (`--accent-2` `#0a7a5f` → `#03634a`). The earlier "1.12 on the send button" reading was
a probe artefact — it ignored the gradient and measured white text against the page — not a defect.

### 8.3 Deliberately left alone

- The avatar canvas and the monitor "rain" canvas keep hard-coded hex values: a 2D canvas context
  cannot resolve `var()`. Both are hidden under `[data-theme="light"]` instead of being faked.
- Generated-app preview iframes keep `background:#fff` — that is third-party markup being rendered,
  not ZEARN chrome.
- The other **13 pages** still carry the old single-theme stylesheet. This stage is one page; the
  token layer has not been shared, so `vision-panel.html`, `notebook.html`, `zearn-*.html`,
  `mcp-panel.html`, `command-center.html` and `admin.html` are visually unchanged and still
  light-on-dark only.
- `client/src` (the React/Vite app) untouched — §6 decision 1 is still open.
- No panel resizing, no URL state, no nav rail: those are Stage B.

### 8.4 Unverified for Stage A

- **Rendered appearance on a real device.** Measurements came from a headless browser at a 720 px
  viewport served by a loopback static file server, not from Cloudflare Pages with the Express API
  behind it. No authenticated session, no SSE stream, no project build was exercised.
- **Service-worker effect.** `client/sw.js` caches JS cache-first; the version comment was bumped to
  `v20261030a01`, but no real install/update cycle was observed.
- **The 27 defined-but-unused tokens** (71 defined, 44 used). They are the §4.1 vocabulary that
  Stages B–C will consume; nothing today renders with them, so they are unproven, not verified.
- **Simple/Advanced density, panel persistence, diff and save status** — not started.

### 8.5 Rollback

Revert `client/index.html` and `client/manifest.json`; delete `docs/design/`. No data, contract or
dependency is involved, and nothing was committed or pushed.

---

## 9. Stages B–G — what shipped, and what was measured (2026-10-30)

Stages B through G are one increment in one file: `client/index.html`. The server was not changed
for these stages — every screen reads a route that already existed, and the three stages that would
have needed new routes (D: project file-write and diff; the terminal panel; any deployment status)
were **not built** rather than faked. See §9.3.

### 9.1 What changed

| Stage | Area | Change |
|---|---|---|
| B | Navigation | `#nav-rail` with **9** real `<button class="rail-btn" data-view="…">` destinations: Home, Workspace, Projects, Agents, Knowledge, Models, Tools, Deployments, Settings |
| B | Routing | hash router `#/view?project=&conversation=&pane=&file=`; `readHash`/`writeHash`/`go`/`applyRoute` restore a pasted URL, and `hashchange` drives the view. Context owners (`openConv`, `openProject`, `newChat`, `showAllProjects`) are wrapped so a programmatic change also rewrites the URL |
| B | Workpane | `#workpane` with **4** tabs — Ask, Progress, Files, Preview — one state tree; `aria-selected`, `aria-controls`, `role="tablist"` |
| B | Panels | pointer-drag divider plus `ArrowLeft`/`ArrowRight` keyboard resize, width persisted in `localStorage.z_workpane_w`; a top-bar `#pane-toggle` that is always reachable, because choosing Ask on desktop previously hid the whole pane including the tabs that could restore it |
| B | Density | `data-density="simple|advanced"` on `#app`, persisted in `localStorage.z_density` — one state tree, two levels of visible chrome |
| B | Mobile | below 900 px the workpane becomes a bottom sheet and the app opens in Ask, so the pane can no longer cover the composer on load |
| C | Evidence | `recordEvidence(p)` is called with the **parsed SSE payload only**. Rows land in Planned / Implemented / Tested / Verified. Nothing is appended for an event that did not arrive: Packaging needs `project_files`, Execution needs `checks`, Preview needs `preview_status === 'available'` |
| C | Self-report | a model's own "complete" claim is recorded in the Verified column as a **warning** row reading `Model self-report — ZEARN did not independently confirm it.` |
| C | Workbench labels | project cards now say `isolated tests passed` **or** `static validation only`, plus `N acceptance criteria unverified`, pointing at `ZEARN_ACCEPTANCE.md` |
| F | Screens | 9 screen renderers over **15** allowlisted GET/POST/PATCH/DELETE calls; each shows the endpoint it read and the request it made while loading (`loadLine('Reading GET /api/providers…')`) |
| E/G | Honesty | Deployments: `Not connected. ZEARN has no deployment endpoint…` plus the three dashboards the owner actually uses. Files: `ZEARN has no file-write endpoint`. Models: `Read-only. GET /api/providers`. Tools audit failure: reported as `administrator-only and this session is not authorised`, i.e. a permission boundary, not an empty result. Preview: warns the sandbox URL is public and temporary |
| — | A11y | 8 previously unnamed legacy inputs given `<label for>` or `aria-label`; light theme needed a stronger accent on tinted selected chips (see §9.2) |

### 9.2 Measured

Every browser number below comes from **headless Chrome driven by a scratch loopback harness**:
a static server on `127.0.0.1:8123` that rewrites `const API=` to a shape-faithful mock on
`127.0.0.1:8124` and *refuses to serve any page whose API base it cannot rewrite*, so no request
could reach production and no production row was written. The harness and its logs were deleted
after the run.

| Check | How obtained | Result |
|---|---|---|
| `npm run test:core` | run in `server/` | **139 pass / 0 fail**, 7,044 ms |
| `npm test` (project suite) | run in `server/` | **254 pass / 0 fail / 0 skipped**, 37,159 ms |
| `node --test test/clientScript.test.js` | run in `server/` | **11 pass / 0 fail** (8 → 11: three new tests, no existing assertion edited or removed) |
| Desktop interactions | headless Chrome, 1440×900 window (innerWidth 1422), `?probe=1` | **61 / 61 checks pass** |
| Mobile interactions | headless Chrome, 390×844 window, same probe | **58 / 58 checks pass** |
| All 9 destinations | probe: navigate each `#/view`, read the rendered title and child counts | each renders a titled screen; cards = home 4, projects 2, agents 0, knowledge 1, models 3, tools 4, deployments 4, settings 3 |
| Route persistence | probe: click `#/tools`, then read `location.hash` | `#/tools` recorded |
| Panel resize | probe: focus the divider, press `ArrowLeft`, read `#workpane` width | **460px → 420px** |
| Composer reachable on mobile | probe at 390 px: check `#main` is not covered and the tab strip survives with pane = ask | pass; pane opens as Ask when no pane is in the URL |
| Uncaught errors | `window.__errs` collector injected before `<head>` parses, both viewports | **0** |
| Horizontal overflow | `document.documentElement.scrollWidth` vs `innerWidth` | desktop 1422; mobile scrollWidth **504 == innerWidth 504** → no overflow |
| Accessible names | probe over every visible control in 6 theme × context combinations | **0 unnamed** |
| WCAG AA text contrast | alpha-composited probe that walks the ancestor chain and evaluates every gradient stop; CSS colour **transitions frozen** before reading computed colour; **minimum across every element matching a selector**, not the first | **0 failures below 4.5:1.** Lowest per surface — light: `.pill` 4.63, `.new-btn` 4.81, `#input-hint` 5.08, `.tb-build-btn` 5.13, `.card-meta`/`.wp-tab` 5.16, `#send-btn` 5.22; dark: `.mode-btn` 4.82, `.wp-tab` 4.87, `.pill` 4.91, `#input-hint` 4.93. Non-text (rail icons, tabs, chips, notices, ledger rows) measured 4.63 – 18.05 |
| Type floor | probe: `parseFloat(getComputedStyle(el).fontSize)` per surface | **0** declarations below 11 px |
| Theme plumbing | probe: read `:root[data-theme]` blocks, `color-scheme`, `@media (prefers-reduced-motion)`, `:focus-visible` | all four present in both themes |
| Tokens | script over the `<style>` block (`matchAll` on declarations vs `var()` uses) | **73 declared, 55 used, 0 undefined** |
| Literal colour values | same script, style lines that are not token declarations | **0** numeric `rgb()`/`rgba()`; the **4** remaining hex literals are `theme-color` meta (×2, must be literal), one CSS comment, and `background:#fff` on preview iframes |
| Script structure | `grep '<script'` | **2** tags: `<script data-theme-boot>` and the one main `<script>` — no new bare script block, so the existing extraction test still finds the right range |
| Endpoint honesty | set of every `API+'/…'` literal in the page, compared to the routes registered in `server/index.js`, `projectSourceRoutes.js`, `serverPatch.js`, `projectRunRoutes.js`, `projectRuntimeRoutes.js` | **all registered** (118 routes found). The allowlist of 15 is now asserted by a test |

**The last AA failure and its fix.** Light-theme selected rail/tab labels sit on a chip tinted
`rgb(var(--accent-rgb)/.12)`; `#0b6fbd` on that chip measured **4.42:1**. Those two selectors now
use `--accent-strong` (`#085a99`) under `[data-theme="light"]`, re-measured at **6.06:1**. The
reading that made this hard to find: a probe that sampled during the colour transition reported
`rgb(157,176,196)` while `data-theme` was already `light`, so the freeze-and-wait step is part of
the measurement method above, not an optimisation.

### 9.3 Not built, on purpose

- **Stage D (project explorer with write and diff)** — the backend exposes
  `GET /api/projects/:projectId/source` and nothing else for files. Building an editor, a diff view
  or a save status would have meant inventing routes, so Files is a read-only source browser.
- **Terminal / live logs panel** — no route streams a shell or a log tail. The Progress pane and the
  Runs list show what the server actually reported (phase, provider, command, exit code) instead.
- **Deployment status** — `Deployments` shows links and an explicit "no endpoint" notice.
- **Live preview of the *actual running app*** — only what the sandbox provider already returns:
  `POST /api/projects/:projectId/interactive-preview` with its public, expiring URL.
- The other **13 pages** still carry the old single-theme stylesheet; only `index.html` was rebuilt.
- `client/src` (the React/Vite app) is still orphaned — §6 decision 1 remains open.
- There is no separate "Files tree" widget: the file list is the `GET …/source` archive listing.

### 9.4 Unverified after Stages B–G

- **The CI `client` build job.** `client/package.json` `build` is `vite build && node scripts/verify-build.mjs`,
  and CI installs with `npm ci`. On this machine both fail before reaching my code: `npm ci` aborts
  with npm's own *"Exit handler never called"* after every registry fetch returns
  `UNABLE_TO_VERIFY_LEAF_SIGNATURE` (same TLS interception recorded as F-09 in the system audit), and
  `--offline` reports `ENOTCACHED`. So the frontend build is **unverified locally** — the CI runner is
  the first real execution of that gate against this markup. The two static facts `verify-build.mjs`
  asserts were checked by script instead: `register('/sw.js')` and a `rel="manifest"` link are both
  present, and no `src`/`href` in the page points at a missing local file.
- **Authenticated, real-API behaviour.** The probe ran against the mock, with `requireLogin:false`.
  A real signed-in session, a real SSE stream and a real project build were not exercised. Payload
  *shapes* were copied from the server code, but a shape the mock got wrong would surface as an
  empty or error state, not a green one.
- **Rendered appearance on a device** and on Cloudflare Pages proper.
- **Service-worker update cycle.** `client/sw.js` still caches JS cache-first; all new CSS and JS are
  inline in the `no-store` document, but no install/activate cycle was observed.
- **Vision, notebook, monitor and the 13 legacy pages under the new chrome** — untouched, unmeasured.
- **Simple density** is wired to persisted state and hides secondary chrome; it was not
  screenshot-audited the way the Advanced layout was.

### 9.5 Rollback

`git revert` the redesign commit. It touches `client/index.html`, `client/manifest.json`, the two
copies of each under `server/` (see §9.6), and `server/test/clientScript.test.js`. No endpoint,
database table, request shape or storage key changes; the SSE handlers are additive.

### 9.6 A deploy hazard found while shipping this: `fix.cjs` copies `server/` over `client/`

`npm run deploy` runs `node fix.cjs`, and `server/fix.cjs` copies `server/index.html`,
`server/manifest.json` and ten other pages over their `client/` counterparts before committing.
`server/index.html` was **107,568 bytes** against `client/index.html`'s **164,112** at the commit
before this work — the two had diverged long ago, so the next deploy would have silently reverted
the entire interface. Both copies of `index.html` and `manifest.json` are now byte-identical, and
`clientScript.test.js` asserts that they stay that way (verified to fail on a single appended space).

**Left alone deliberately:** eight other pairs are also out of sync — `notebook`, `vision-panel`,
`zearn-monitor`, `command-center`, `admin`, `network`, `zearn-home`, `zearn-console` — and for those
the size difference goes both ways, so no mechanical comparison says which copy is newer. Reconciling
them needs a human reading of each page's intent, which is outside this brief. They are recorded as
finding **F-12** in `ZEARN_SYSTEM_AUDIT.md`.

