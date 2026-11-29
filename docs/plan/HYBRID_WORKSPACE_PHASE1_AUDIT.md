# ZEARN Hybrid AI Workspace — Phase 1 read-only audit

Deliverables 1–10 required by §18 of `MASTER IMPLEMENTATION PROMPT: ZEARN HYBRID AI WORKSPACE
REDESIGN`. Nothing was changed to produce this file: no source edit, no DB connection, no deploy.

Evidence labels used throughout — **V** = re-read the exact line myself in this session;
**R** = reported by the three parallel read-only audit passes and consistent with surrounding code
but not personally re-verified; **U** = unverified, needs a live system.

Position: this repo is **mid-flight**. Phases 1–3 of the master plan are substantially done, Phase 4
is done but **wrong** against §3 (see §3.4 of this file), and Phases 5–15 have not started. The
feature-preservation matrix below is the contract that keeps them from being lost along the way.

---

## 1. Existing architecture report

| Layer | Reality today | Evidence |
|---|---|---|
| Backend | Single Express 4 ESM process, `server/index.js` ≈3,200 lines with ~118 registered routes; 40+ sibling modules | V (route parse found 118) |
| Data | PostgreSQL on Neon, ~35 tables. **No RLS policies anywhere.** Three competing provisioning paths: `services/database/schema.sql`, 10 dated files in `services/database/migrations/` with **no runner**, and ad-hoc `CREATE TABLE IF NOT EXISTS` at module import | R |
| Frontend | 14 static HTML pages, no build step for the served path; `client/index.html` (3,617 lines, inline style + one main `<script>`) is the product. Cloudflare Pages serves `client/`; the backend also static-serves `../client` and falls back to `client/index.html` (`server/index.js:370`, `:3126`) | V |
| Second frontend | `client/src` React/Vite app is **orphaned**: no HTML references `main.tsx`, and `client/vite.config.js` registers no React plugin and takes only `*.html` as rollup inputs — so it is never compiled into the served output | R, consistent with V (read vite.config.js earlier) |
| Deploy | GitHub Actions `test` → `client` → `deploy`; `deploy` runs on every push to `main` and redeploys Railway/Render. `npm run deploy` additionally runs `fix.cjs`, which copies `server/*.html` over `client/*.html` | V (finding F-12) |
| Delivery constraint | `client/sw.js` caches JS cache-first, so app chrome must stay inline in the `no-store` HTML | V |

## 2. Feature inventory + preservation matrix

Classified as the master prompt requires. "Accessible" means reachable from the product UI, not
merely present in code.

### VERIFIED — working and tested

| Capability | Where | Test evidence |
|---|---|---|
| Chat + SSE turn streaming (`text`, `turn_trace`, `model_metadata`, `file_generated`, `[DONE]`), idempotent `requestId` | `server/index.js` `/api/chat/:conversationId`, `client/index.html:1806` | 255/255 project suite, 139/139 core (`npm test`, `npm run test:core`, run in `server/`) |
| Conversation persistence and reopen-recovery | `chatTurnStore.js`, `conversationHistory.js` | `test/chatTurnStore.test.js`, `test/conversationHistory.test.js` |
| Project build → package → ZIP → extract round trip | `projectBuilder.js`, `docAgent.js` | `test/projectBrowserAcceptance.test.js` (real headless Chrome, 0 skipped) |
| Isolated preview with enforced CSP | `projectPreview.js`, `serverPatch.js:247` | same acceptance test asserts `sandbox allow-scripts`, `connect-src 'none'`, `no-referrer` |
| MCP approvals queue with risk gate | `mcpGateway.js:305-390`, `client/index.html:3045-3072` | suite + browser probe saw the queue render |
| Run cancellation + run timeouts | `projectRunCancellation.js:31`, `daytonaProjectRuntime.js:108`, `e2bProjectRuntime.js:17,93` | `test/projectRunCancellation.test.js` |
| Prompt budgeting and grounding metric | `promptBudget.js:916-920`, `index.js:987-995` | core suite (F-01 closed) |
| Design system: dual theme, tokens, AA contrast, focus, reduced motion | `client/index.html` style block | headless-Chrome probe: 61/61 desktop, 58/58 mobile, 0 AA failures, min ratio 4.63 |

### PARTIAL — implemented but incomplete

| Capability | Gap | Evidence |
|---|---|---|
| Knowledge store/retrieve | retrieval quality never benchmarked on a labelled set (F-03 open); grounding score is measured but **not enforced** | R (`index.js:987-995`) |
| Quarantine → promotion → ledger | no fact **versioning**; `LEDGER_ACTIONS` declares `'rollback'` but **no code path writes it**; approver defaults to `'admin-token'` | R (`auditLedger.js:17,64-96`, `index.js:1773`) |
| Voice | STT/TTS work behind a button in `index.html:2235,2255`; push-to-talk and hands-free exist **only** in the orphaned `zearn-voice.html` | R |
| Gesture | MediaPipe path with 0.65 stabiliser, 3 frames, 1200 ms cooldown, consent checkboxes, gesture set limited to "analyse still"/"stop camera" — but confined to `vision-panel.html`, not the product surface | R |
| Rate limiting | in-memory `200/15min`, `authLimiter 8/10min`, `chatLimiter 30/min` — **not multi-instance safe**; a DB-backed table also exists (`securitySystem.js:104`) | R |
| Model gateway | `aiProviders.js` fallback chain is live; `modelRouter.selectOptimalModel` (`modelRouter.js:133`) has **zero callers**, so the scoring layer never runs and only `getRouterStats` is wired | R |
| Sandbox execution | gated behind `ZEARN_PROJECT_EXECUTION_ENABLED`; budget and concurrency are checked for **presence**, never accumulated ⇒ no spend guard | R (`projectRuntimeSelector.js:63-80`, `daytonaProjectRuntime.js:87`) |
| Session identity | JWT path plus guest path; guest id is client-generated (`client/index.html:1295`) and acts as a **bearer secret** — possessing `g_<48 hex>` owns those conversations | R, matches V (that line exists) |

### BROKEN — exists but fails

| # | Defect | Effect | Evidence |
|---|---|---|---|
| **#13 → FIXED** | `server/mcpGateway.js:452` called `new Pool({...})` while the module imported only `getPool` (`:14`) | **Every `postgres` MCP tool threw `ReferenceError: Pool is not defined`**, caught at `:425` and returned as a string, so the model saw a message instead of a crash. `node --check` and CI could not see it. Worse than first reported: the `Pool` is constructed **before** the read-only guard, so the guard was unreachable too — the whole postgres capability was dead, not just queries. Fixed by importing `Pool` from `pg` (`pg@8.20.0` verified to export it); `tests/mcpPostgresTool.test.js` now fails with exactly that message when the import is removed and passes with it | **V** — symbol, both tests, and the negative proof |
| **F-14** | Two incompatible definitions of `mcp_audit_log`: `services/database/schema.sql:150` (`server_id, output, duration_ms`, no `session_id`) vs `mcpGateway.js:46` (`session_id, server_name, output_summary, risk_level`) with `CREATE TABLE IF NOT EXISTS` | Whichever runs first wins. Under CI provisioning (`psql -f schema.sql`, then app boot) the app-shaped INSERT columns do not exist, `logAudit` throws inside `catch {}` (`:430-438`) and **the audit log silently records nothing**; `getAuditLog` (`:442`) then errors and the Tools screen reports a permission boundary instead | **V** on both table shapes and the swallowing `catch {}`; **U** on which shape production actually has |
| **F-15** | Schema drift between code and `schema.sql` in at least 5 places (`knowledge.embedding`, `zearn_users.username`, `analytics_events.properties/page`, `zearn_sessions.last_activity` vs `last_active`, and `conversations`/`conversation_messages` existing only in code) | Re-applying `schema.sql` as canonical would drop columns that vector RAG and chat history depend on | R |
| **#16 → FIXED** | `newChat()` rebuilt the welcome screen from `document.getElementById('welcome').innerHTML` after `openConv()` had emptied `#chat` and destroyed that node | Opening a saved conversation then clicking *New chat* threw a `TypeError` inside a click handler: no visible error, no way to start a turn. Fixed by a boot-time `WELCOME_MARKUP` snapshot and a null-safe `hideWelcome()` | **V** — `clientScript.test.js` assertion + browser: send path reachable after `openConv` |
| **#17 → FIXED** | `@media(max-width:900px)` hid `.rail-brand,.rail-sep,.rail-foot`, and the Settings button lives in `.rail-foot` | One of the eight destinations was **unreachable on a phone** (0 × 0) and Tools was clipped by horizontal overflow. `.rail-foot` now joins the bottom bar; a new `≤560px` block makes the rail icon-only and shares the width across eight | **V** — 390 × 844 iframe: 8 buttons 47 × 52, Settings routes, `documentOverflowX:0` |
| **#18 → FIXED** | `--code-fg` (reserved for the always-dark code surface) and `rgb(var(--accent-rgb)/…)` (a translucent *fill*) were used as **text** colours | `.ap-title`/`.zfc-name`/`.file-card-name` measured **1.15:1** in the light theme; metadata rows 1.8–2.6; `.msg-ctx-btn` 4.39. Tokens retuned and rules moved to `--text`/`--text3`/`--accent-strong`; no surface was hidden | **V** — gradient-aware composite before/after; after: 16.73 / 16.53 and 0 AA failures over 11 states × 2 themes |
| **#19 → FIXED** | The Stage A focus rule used `:where(…):focus-visible` (zero specificity), so pre-existing `#inp{outline:none}` and `.auth-field input{outline:none}` beat it | Keyboard users had **no focus indicator on inputs**. Rule now `!important` with a comment marking it load-bearing | **V** — real `Tab`: 37 / 37 visible tabbables ringed, `ringProblems:[]` |
| **#22 → FIXED** | `bootShell()` ran the narrow-viewport default `selectPane('ask')` **before** `applyRoute()`, and `selectPane` writes the hash | Every deep link was rewritten on arrival: `#/tools` became `#/workspace?pane=ask`, so a shared or bookmarked destination could not be reached. `applyRoute()` now runs first; the pane default is gated on `route.view==='workspace'` | **V** — 8 destinations at 1280 px, 6 context cases × {390, 1280}; mutation `#22` (order restored) is caught by the suite |
| **#23 → FIXED** | The registry rows answered two §4 fields with a pointer (`'see the list above'`), and the same MCP tool rendered twice on one screen under two labels | A declared field displayed no value, and `Local postgres: listTables` sat beside `Local postgres.listTables`. Rows now bind label → declared value; the live tool read stays and reports agreement or names the disagreement | **V** — 14 rows per card in the browser; 20/20 client mutations caught after one survivor forced the binding to be tightened |
| **#24 → FIXED** | `GET /api/tools/registry` walked `MCP_SERVER_TYPES` itself — a second copy of `listAvailableTools`'s mapping | Two enumerations drift, and the second is the one the Tools screen silently stops showing. `listAvailableTools` gained `{includeDisabled}` (default `false`: both existing callers unchanged) plus `serverEnabled` | **R** — unit + source assertions; **U** in the browser, because the route needs a database and the probe mocks the HTTP layer |
| **#25 → FIXED** | MCP tool names with capitals (`listTables`) violated the registry id contract and fell into the error path | An advertised, working tool was displayed as a broken declaration. Ids are canonicalised; display names keep the server's spelling | **V** — live registry shows `Local postgres: listTables` as a normal entry |
| **#26 → FIXED** | `slug(undefined)` returns the non-empty string `'undefined'`, so a guard on the *output* never fired | A server that did not identify itself would have minted a **phantom capability** with a plausible id. Guards now read the input | **R** — `toolRegistry.test.js` reports it instead of dropping it |

### HIDDEN — exists, not reachable

| Capability | Where it lives | Why it is hidden |
|---|---|---|
| Multi-agent orchestration | `agentRouter.js`, `orchestrator.js` (15 personas), `Agents/*.js` (6 real classes + a parallel fan-out), `Agents/index_integration.js`, `localModelGateway.js` | **Zero importers from `index.js`** — deliberately left unwired when F-06 closed. Also `Agents/orchestrator.js:16` imports `./agents/…` with wrong path casing |
| Terminal | `zearn-monitor.html:95,344,470-590` | `client/_redirects:4` 302s `/zearn-monitor.html` |
| Network topology CRUD + ping | `network.html:143-250` | reachable only from `admin.html:66` / `command-center.html:535`, and those are 302'd or admin-only |
| `/api/admin/learn` | `zearn-console.html:297` | no page links to it; `_redirects:6` 302s it |
| `zearn-voice.html`, `zearn-simple.html` | own files | **referenced by nothing** |
| Ctrl+K command palette | `client/dist/index.html:1418,1458,2042` — `openCmdPalette()` and the `ctrlKey||metaKey` + `k` handler | Deleted from the source page in an earlier rewrite; survives only in the **stale `dist/` build artefact**. This is a real feature that disappeared |
| Role permissions | `zearn_roles.permissions` seeded at `securitySystem.js:113` | only JOINed for display at `:372`; never consulted to allow/deny |
| `requireAuth` middleware | `auth.js:95` | never imported by `index.js` |
| React workspace app | `client/src` (686-line `App.tsx`, `AdminPanel.tsx`) | never compiled (see §1) |

### MISSING — not implemented

Code editor with diff and save status · git/branch/commit tooling · diagnostics panel · test-results
panel · adaptive collapsible sidebar · contextual tools · **P0–P4 permission levels** (grep for
`P0`…`P4`/`permissionLevel`: zero hits) · global emergency stop (only vision consent reset) ·
migration runner · RLS · cost/spend accounting · camera/sensor framework beyond one webcam (no IP
cam, RTSP, ONVIF, GPS, IMU, environmental, depth) · perception-to-action loop · VS Code / Adobe /
external-app integration · local companion · fruit-fly research · tool-registry declaration fields
(see §6).

## 3. Proposed interface architecture

### 3.1 Navigation — eight destinations, not nine

The brief specifies Home, Workspace, Projects, Agents, Knowledge and Memory, Models, Tools,
Settings. The current rail (`client/index.html:904-918`, `VIEWS` at `:2876`) has nine: the extra is
`deployments`. Recommendation: **demote, do not delete** — move the deployment links into
Settings → Advanced, and remove the rail item. The Deployments screen is otherwise already honest
("ZEARN has no deployment endpoint"), and its content is one notice plus three external links.

### 3.2 Home — conversation-first, diagnostics removed

This is the direct conflict created by the work shipped minutes ago in `c8fc950`. Current Home
(`SCREENS.home`, `client/index.html:3219-3249`) renders `GET /health` status, database state, fact
count, revision, uptime, Node runtime, evidence-row counts, and a card explaining build phases and
sandbox internals. §3 forbids all six of those on Home.

Proposed Home, using only endpoints that exist:

| Element | Source | Note |
|---|---|---|
| Composer (the existing `#inp`/`#send-btn`) | already present | the page's centre of gravity |
| Four primary actions: Build software / Design something / Research and learn / Automate work | prefill `sendText()` with a task; mode chips already exist at `:978-989` | replaces the current welcome chips |
| Recent conversations | `GET /api/conversations` (registered) | sidebar list already renders it |
| Recent projects | `GET /api/projects` (registered) | project cards already exist |
| Task progress **only while work is underway** | existing project SSE `phase` events | absent when idle, so idle Home stays quiet |
| Attachment + voice + more-tools affordances | existing upload input, `SpeechRecognition` toggle, Tools destination | no new backend |

Everything currently on Home moves to Settings → Advanced and the administrative area, and stays
reachable — satisfying §2 ("do not delete an existing function because it does not fit the new
interface").

### 3.3 Three discovery methods

1. **Adaptive sidebar** — add collapse/expand to the existing `#sidebar` sections
   (`:921-947`, currently static) and let content change with `activeView` rather than only
   gating Tasks on project selection (`:1430`).
2. **Command palette (Ctrl+K)** — rebuild it in `client/index.html`, then restore the deleted one
   from `dist/index.html:1418-2042` as a reference. **Constraint the brief imposes: only show
   commands backed by real capability.** Commands that can exist today: open each of the 8 views,
   open a project, open a conversation, switch pane, toggle theme, toggle density, start a build,
   open preview, approve/deny a pending tool call, search knowledge stats. Commands that **cannot**
   and must not be listed: open terminal, run command, git status, create branch, run tests, open
   code editor — no route exists (§2: do not invent backend functionality).
3. **Contextual tools** — a per-activity strip driven from the same real-capability list, keyed on
   `activeView`/`activePane`.

### 3.4 What the shipped redesign must be corrected to

| Current | Required | Action |
|---|---|---|
| Home is a diagnostics dashboard (`:3219-3233,3248`) | simple, conversation-first | restructure per §3.2 |
| 9 rail items, 9 in a 56 px mobile bar (`:810`) | 8, uncrowded | demote `deployments` |
| Model-provider config in main nav (`:3317-3333`) | advanced area | move under Settings → Advanced |
| Agent internals in Agents (`:3276-3300`) | advanced area | keep the queue, move raw run rows |
| 12 top-bar buttons, several emoji-only (`:965-974`) | clean header | group into an overflow menu with accessible names |
| No palette, no contextual tools | 3 methods | build §3.3 |

## 4. Tool ecosystem inventory (what a registry needs, and what exists)

Today's tool object (`listAvailableTools`, `mcpGateway.js:349-357`) carries:

```
{ server, serverType, serverIcon, tool, description, risk, schema }
```

where `schema` is prose, not JSON Schema — e.g. `{ sql: 'string', params: 'array (optional)' }`
(`mcpGateway.js:94`) — and discovery iterates a **static catalog of 5 server types** (`:79`); no
`tools/list` is ever sent to a real MCP server. **R** (shape quoted at `:349-357`), **V** on the
catalog constant's existence.

Against §4's 17 required declarations, present: name, description, provider (as `server`), risk
level, availability (implicitly). **Absent: unique id, category, input schema, output schema,
version, required permissions (only the `auto_approve` boolean at `:41`), cost characteristics,
platform compatibility, health, dependencies, execution timeout (only a hardcoded 15 s at `:682`,
and only for `http_api`), cancellation support, audit requirements.** Risk is enforced at exactly
one site — `if (!skipApprovalCheck && effectiveRisk !== 'low')` (`:390`), with low auto-passing
(`:305`).

Consequence for the plan: the registry is the **critical dependency** for Phases 6, 7, 11 and 12 —
agents cannot be given scoped tools, permissions cannot be graded, and the palette cannot honestly
filter commands until tool declarations exist server-side. It is a DB-additive change (new
columns/table), not a rewrite. Do not start Phase 7 before Phase 6 lands.

The master plan's tool families map like this: research/web (`webCrawler.js`, `webSearchUtils.js` —
live), documents (`docAgent.js` — live), AI/model (`aiProviders.js` — live), sandbox execution
(Daytona/E2B — opt-in), vision (`zearnVision.js`, OCR — live), business (`goods_ledger`,
`business_*` tables — partial), developer/Git/shell/editor (**no backend at all**), design
(**no backend at all**), fine-tuning/datasets (**none**). Anything with no backend must be reported
as an integration contract with status, per §15's last paragraph — not as a UI button.

## 5. Agent architecture

**Today:** live path is `classifyTask` (`index.js:707`) → keyword-based provider ordering → one
`callAI`. The critique second-pass (`index.js:961-980`) is the only genuine output check. The 15
personas in `orchestrator.js:18-94` and the 6 real agent classes in `Agents/` are unreachable;
`Agents/orchestrator.js:33-50` fans out in parallel but its verification is `success: !threw`
(`:43-48`) — self-report, which §5 explicitly rejects.

**Target:** one executive orchestrator that (a) reads the registry's declarations to know which
tools exist and are healthy, (b) assembles the minimum capability set for a task, (c) delegates,
and (d) verifies by **observed evidence** — a run record, a file hash, a test exit code, an
artifact — never by an agent's claim. This is exactly the evidence discipline already built for the
Progress pane (`recordEvidence`, `client/index.html:2983`), so the pattern and the UI exist; the
execution layer does not.

Of the 20 requested roles, ~11 are prompt-personas achievable now (research, requirements,
architecture, frontend, backend, database, UI/UX, business analysis, finance, QA, AI/ML). The other
9 (graphic design, automation, external integration, DevOps, cybersecurity, computer operation,
camera/sensor, robotics, learning/evaluation) each **need a tool that does not exist yet** — they
should be created as declared-but-unavailable registry entries with honest status, not as fake
agents. §15: "Do not hardcode fake tool results, fake agents… or simulated success."

## 6. Database and API impact assessment

Additive-only is achievable through Phase 8. The exposure list:

1. **F-15 drift** — `schema.sql` is not the real schema. Before any migration tooling exists,
   re-applying it would destroy `knowledge.embedding` (vector RAG), `conversations` /
   `conversation_messages` / `chat_turns` (all history), `zearn_users.username`. `databaseSchemaAudit.js`
   already exists and is tested — use it as the drift detector, do not write a new one.
2. **No migration runner.** ~~10 SQL files with "running manually" in the header.~~ **Closed
   2026-10-30** — see §11. Phase 6 can now add its registry table as a reviewed migration instead of
   another hand-run file (§15 rule 5).
3. **Two auth systems** (`auth_users` JWT vs `zearn_users`/`zearn_sessions` DB tokens) plus
   `sessionIdentity.js` unused. Consolidating them logs users out and orphans
   `conversations.session_id` — the ownership key **is** the client-held `g_` string. Preserve
   dual-read or don't touch it.
4. **RLS cannot be enforced** on the current single shared Neon role; isolation is app-level.
   Adding policies would look like security without providing it. Cross-user isolation therefore
   depends on every query filtering correctly — which is why F-08 (two-account leakage test) must be
   closed before any multi-agent/registry work multiplies query paths.
5. **Audit tables are mutable** (`mcp_audit_log`, `zearn_security_events`, `analytics_events`);
   `promotion_ledger` is hash-chained but has no DB-level protection against UPDATE/DELETE.
6. No API removal is proposed anywhere in this plan.

## 7. Security and permissions assessment

**Existing mechanisms** (all found): `requireAdmin` single `ADMIN_TOKEN`, fails closed
(`auth.js:112-123`), used at 46 sites · `getConversationOwnerKey` requiring `^g_[a-f0-9]{48}$`
(`authUtils.js:20`) · three rate limiters · hand-rolled security headers (`index.js:226-232`, no
helmet) · preview CSP/sandbox + owner scoping + 3 MiB/50-file/1 h limits · path sandbox
(`mcpGateway.js:499`) · SSRF/URL-escape guard (`:646-673`) · credential-read escalation block
(`CREDENTIAL_READ_TOOLS`, `:366-369`) · multipart size caps.

**Gaps against §12**, with severity:

| Gap | Evidence | Severity |
|---|---|---|
| No P0–P4 concept; authorization is admin-token + boolean risk | grep zero hits for levels | blocks Phases 6/7/11 |
| `ADMIN_TOKEN` doubles as the JWT signing key (`auth.js:23-29`) | rotating one rotates the other; every session dies | high |
| Guest session id is a bearer secret in `localStorage`, sent as a header/body value | `client/index.html:1295` | high |
| `requireAuth` never used; missing `Origin` passes CORS (`authUtils.js:59`); `requireAdmin` plaintext-compares (`:50`) | R | medium |
| `zearn_roles.permissions` never enforced | `securitySystem.js:113` vs `:372` | medium |
| Audit write silently swallowed (`catch {}`) while the table shape is disputed (F-14) | `mcpGateway.js:430-438` | high — §12 requires audit logging |
| No spend accounting; budget presence-only | `daytonaProjectRuntime.js:87-89` | medium (paid-service exposure) |
| No global emergency stop | grep zero | medium |
| Secrets at rest on this machine: `server/.env` holds live `DATABASE_URL`, 4 Groq, 7 Gemini, 5 Mistral, 1 OpenRouter key, `ADMIN_TOKEN`, `CREATOR_KEY`; the last two are short/guessable. Not committed (`.gitignore:7`) | R — **values deliberately not read or printed** | high, owner action |
| `origin` remote URL embeds a plaintext GitHub PAT | `.git/config` | high, owner action |
| Cloudflare WAF/bot/rate rules cannot exist in-repo: `_headers` carries cache + `X-Frame-Options` only, `wrangler.toml` only sets an assets directory | R | owner dashboard work + false-positive testing per §12 |

## 8. Phased implementation plan, positioned against the master sequence

| Phase | State | What it actually needs |
|---|---|---|
| 1 Audit & preservation | **done as of this file** | keep the matrix updated per stage |
| 2 Bug fixes & security stabilisation | **partial** — F-01/02/04/06/07/10/11/12/13/16/17/18/19/22/23/24/25/26 closed; **F-14, F-15 open**; F-03/05/08/09 open | F-13 and F-16–F-19 are done, and the registry stage closed F-22–F-26. Only F-14 (canonical `mcp_audit_log`) and F-15 (schema drift + migration runner now exists but is unexercised) remain, and both need the owner's answer on read-only production schema inspection |
| 3 Design system | **done** for `index.html`; AA-clean in both themes | token layer still to be shared to the other 13 pages as each is touched |
| 4 Hybrid home & workspace | **done** — conversation-first Home, diagnostics moved to Settings → Advanced, eight-destination rail, top-bar overflow | `deployments` demoted rather than deleted per the owner's decision; verified in a browser, not on a device |
| 5 Nav, palette, contextual tools | **unblocked** | Phase 6 now answers "is this capability installed and available", so the palette can filter honestly instead of listing commands that do nothing |
| 6 Universal tool registry | **first increment shipped** — `server/toolRegistry.js` (17-field contract, probed availability, MCP adaptation), `GET /api/tools/registry`, registry section on the Tools screen | code-derived declarations, deliberately **no new table** (see §12); execution dispatch through the registry is the next piece, and it needs F-14 closed to audit honestly |
| 7 Specialist agents + orchestration | dead code exists to reactivate | blocked by 6; verification must use evidence, not `!threw` |
| 8 Dev workspace (editor/terminal/git/diff/tests) | missing | needs a real execution/filesystem backend + P2 permissions; this is where F-12's `fix.cjs` and `client/dist` staleness must also be settled |
| 9 VS Code / Adobe / external | research | §4's "do not falsely claim full integration" |
| 10 Voice & gesture repair | partial | pull orphaned `zearn-voice.html` push-to-talk into the product; keep gesture consent model |
| 11 Computer/browser/phone control | missing | local companion + pairing + scopes + stop; blocked by 6 and 12 |
| 12 Camera/sensor intelligence | missing | framework beyond one webcam |
| 13 Fruit-fly / robotics research | not started | separate programme, licensing check first; zero product coupling |
| 14 Memory/self-improvement | partial | add versioning + wire the already-declared `'rollback'` ledger action |
| 15 Full test, security review, release | not started | §17 acceptance table |

**Recommended next stage (smallest honest increment):** the migration runner plus F-15/F-14 schema
authority, then the universal tool registry (Phase 6) as one reviewable increment. Phases 3 and 4 are
closed for `index.html`; Phase 5 (command palette) deliberately waits for Phase 6, because a palette
that cannot filter to installed-and-authorized capabilities would be a decorative control.

**Superseded by §11 and §12:** the runner and the first registry increment are both built. The next
honest increment is Phase 5 (palette + adaptive sidebar + contextual tools) reading the registry, with
registry-driven *execution* waiting on F-14, because dispatch that cannot be audited should not be
offered as a button.

## 9. Decisions that genuinely need the owner

1. **Scope reality.** Phases 1–15 as written are a multi-quarter programme. **Answered 2026-10-30:**
   the owner chose "all, step by step" — execute every stage in dependency order rather than picking
   one, which is why Phase 5 waits for Phase 6 instead of shipping a palette that cannot filter.
2. **Deployments nav item**: **answered 2026-10-30** — demote into Settings → Advanced, do not delete.
   Implemented; `deployments` is no longer a routed destination and the live links are still reachable.
3. **Secrets and the PAT** (§7): rotation, and whether to move to per-request scoped credentials,
   is owner-only work and gates any Phase 11 authorization design. Still open.
4. **Schema authority** (§6.1): which is truth — `schema.sql` or runtime-created tables? Deciding
   wrong loses chat history and the vector store. **Still open, and it blocks F-14/F-15.** It also
   needs the owner's permission for a *read-only* production schema inspection, which is not the same
   as a write and has not been attempted.
5. **Paid execution**: Phase 6/8 sandbox runs cost money and no spend cap exists in code; does the
   owner want a hard cap enforced in ZEARN, or provider-side budgets only? Still open.

## 10. Verification performed for this audit

| Check | How | Result |
|---|---|---|
| Route inventory | parsed `app.<verb>('<path'` from the 5 route-owning server modules | 118 routes; every `API+'/…'` literal in `client/index.html` resolves to one of them |
| Wiring claims | grep for importers of each module named in §2/HIDDEN | matches the F-06 decision; `Pool` symbol appears once in `mcpGateway.js` |
| Defect reproduction | **static only** — `node --check` passes; the postgres path was **not executed** (would need an MCP-configured database) | F-13 confirmed by symbol analysis; F-14 confirmed by comparing the two `CREATE TABLE` shapes; production outcome **U** |
| Files touched | `git status` after writing this document | exactly one new file; no source, schema, or config edit; nothing committed; nothing pushed |

### 10.1 Re-verification after closing Phase 2 (partial), 3 and 4

The rows above are the audit-time state and are left as written. Two of them are now superseded.

| Check | How | Result |
|---|---|---|
| Postgres MCP path **executed** | `tests/mcpPostgresTool.test.js` against a closed loopback port, run by `npm run test:core` | F-13 confirmed at runtime, not only by symbol analysis: the failure is a connection refusal, and removing the `import { Pool }` reproduces `Pool is not defined` |
| WCAG AA, accessible names, focus, phone and desktop layout | headless Chrome through the loopback probe described in the UX design doc §10 | 0 AA failures over 11 view/pane states × 2 themes (worst dark 5.85, worst light 4.63); 0 unnamed elements across 8 views; 37 / 37 focus rings; 8 destinations reachable at 390 px; `documentOverflowX:0` at 390 and 1280 |
| Test suites | run in `server/` | `clientScript.test.js` **14 / 14**; `npm run test:core` **141 / 141**; `npm test` **258 / 258** |
| Measurement self-check | `assert-css.mjs` run against `git show HEAD:client/index.html` | the five new CSS assertions **fail 5 / 5 at HEAD and pass 0-failures on the working copy** — proof they are not vacuous. One earlier report (`.mode-btn.on` at 3.76:1) was a **measurement error**, not a defect; correctly composited it is 5.85 / 6.33 and was left unchanged |
| Still not verified | — | production `mcp_audit_log` shape (F-14), real device / authenticated / SSE behaviour, the CI `client` build job, `npm audit` (F-09), the 13 legacy page pairs (F-12) |

## 11. Phase 6 prerequisite: the migration runner (2026-10-30)

§6.2 recorded "no migration runner — 10 SQL files with *running manually* in the header". That is
now closed for the runner; the schema-authority decision (§9.4) is still the owner's.

**What exists.** `server/migrations.js` (logic) and `server/migrate.js` (CLI), plus
`server/test/migrations.test.js` (14 tests, no database required — one fake pool records every
statement). npm scripts: `db:migrate` (defaults to read-only `plan`), and `migrations.test.js` added
to `npm test` and to `npm run check`.

| Behaviour | Why it is shaped this way |
|---|---|
| Only `services/database/migrations/<8 digits>_<3 digits>_<slug>.sql` is considered; anything else is reported as `ignored` | a `schema.sql` dropped into that folder must never be executed by a tool meant for additive changes |
| Files run in filename order, each inside one `BEGIN … COMMIT` owned by the runner | the files already contained their own `BEGIN`/`COMMIT` (all 10, verified by grep); left in place, the inner `COMMIT` would end the transaction before the runner's, so a half-applied file could look applied. `transactionalBody()` strips them |
| `DROP TABLE/COLUMN/INDEX/CONSTRAINT`, `TRUNCATE`, `DELETE` and `UPDATE … SET` are **blocked** unless `--allow-destructive` | destructive and mutating are reported separately with the matched statement text, so approval is a reading task, not a trust task |
| Applied files are recorded with a sha256 in `zearn_schema_migrations` (`mode`: `applied` or `adopted`) | editing a file after it ran shows up as `modified`, never as a silent re-run; a ledger row with no file shows as an orphan |
| `plan` issues only `SELECT`s | asserted against the fake pool, which fails the test if any non-SELECT is emitted |
| `adopt` records files as already-applied without executing | the ten pre-runner files were run by hand, and *which* of them reached production is unknown (F-14's U); `adopt` is the honest way to get a baseline |
| `apply`/`adopt` require `--yes`, and in `NODE_ENV=production` also `ZEARN_ALLOW_PROD_MIGRATION=1` | pushing a deploy is not consent to a schema change; §18 |
| `42P07` (no ledger table) means "nothing recorded yet"; any other read error rethrows | otherwise a dead connection would be reported as an empty schema history |

**Measured on the real folder** (V, `node --test test/migrations.test.js` and a direct `discoverMigrations` call):
10 files discovered, 0 ignored, 9 pending as pure additions, **1 blocked** —
`20261013_003_project_run_leases.sql` contains
`UPDATE public.zearn_project_runs SET lease_expires_at = NOW() + INTERVAL '10 minutes' WHERE status =
'running' AND lease_expires_at IS NULL`. That is a bounded, re-runnable backfill, not data loss, so it
is recorded as finding **F-21** and left for an explicit `--allow-destructive` rather than being
loosened in the classifier. All 10 pass the idempotence check (no `CREATE TABLE/INDEX` or
`ADD COLUMN` without `IF NOT EXISTS`).

**Non-vacuity.** Ten mutations of the runner were applied one at a time and each was caught by at
least one test: drop the transaction `BEGIN` (1 failure), drop the `ROLLBACK` (1), disable the
destructive block (5), drop the ledger insert (1), swallow all ledger read errors (1), stop stripping
SQL comments (1), stop stripping the files' own `BEGIN`/`COMMIT` (1), continue after a failed file
(1), skip `client.release()` (1), make `adopt` execute (1). Baseline after restoring: 0 failures,
`diff -q` clean. One harness bug is worth recording: the first `ROLLBACK` pattern did not match the
source (spacing), so it reported "0 failures" for a mutation that had never been applied — the harness
now compares a checksum before and after each patch and says `MUTATION-DID-NOT-APPLY`.

**Not changed, deliberately:** `.github/workflows/deploy.yml:50` still runs
`psql $DATABASE_URL -f services/database/schema.sql`. Grep of both `schema.sql` and `schema_v4.sql`
finds **zero** `DROP`/`TRUNCATE`/`DELETE`/`UPDATE … SET` statements, so that line cannot destroy data —
but it creates tables in the older shape first, which is the mechanism behind F-14. Replacing it with
`npm run db:migrate -- apply --yes` is the right move and is **not** made here: editing a CI pipeline is
shared-infrastructure work and the schema-authority question (§9.4) is still open.

**F-15 status:** the drift *detector* is now wired into the same command (`plan` returns a
`schemaAudit` block from `compareDatabaseSchema` against live `information_schema`), so "what is the
real schema" has one answer instead of two documents. The drift itself is unresolved until the owner
permits a read-only production inspection — which the earlier clarification request covers and which
has not been retried.

**Unverified:** nothing has been run against a real PostgreSQL instance, so `ensureLedger`'s DDL,
the multi-statement simple-query execution path and the `adopt` baseline are **R** (written and
unit-tested against a fake pool) rather than V. This machine has no local PostgreSQL and the only
reachable database is production.

## 12. Phase 6 first increment: the universal tool registry (2026-10-30)

§4 requires every tool to declare seventeen properties and warns that ZEARN "must not depend
exclusively on tools visible in its interface". Before this stage the Tools screen read only
`GET /api/mcp/servers` and returned early when none was registered, so the seven capabilities ZEARN
actually ships were invisible on the one screen meant to list capabilities.

**Why there is no new table.** §15 permits a migration when DB changes are needed; it does not require
one. A declarations table would need F-14 (canonical `mcp_audit_log`) resolved first — the same
"two incompatible shapes" failure would be reproduced — and it would let a row claim a capability that
the code no longer implements. The registry is therefore derived from code beside the implementation,
validated against the seventeen-field contract at build time, and served read-only. When the owner
answers the schema-authority question, a persisted registry can be layered on this contract without
changing what the browser receives.

**What is enforced, and why each rule exists:**

| Rule | Consequence if dropped |
|---|---|
| A declaration missing any of the 17 fields is refused, and says which field | `outputSchema` and `cost` become whatever the author forgot, and the screen shows a gap as a fact |
| Invented risk / cost / health / category vocabularies are refused | "risk: minor" reads as reassurance while meaning nothing comparable |
| No spec may carry its own `availability`; it comes from a probe | a capability that lost its provider keeps reporting itself as working |
| A thrown probe becomes `unavailable` with the message quoted | the most common failure mode — a missing dependency — renders as a silent blank |
| An unrecognised health value maps to `unknown` and quotes the input | a typo in a provider status becomes `ok` |
| `registryEntry` copies fields explicitly and never copies `probe` | the browser would receive a callable and the server's trust boundary would move to the client |
| MCP fields the server does not declare are reported as unknown, not guessed | §15's "do not hardcode fake tool results" applies to metadata too |
| A tool whose server or name is missing is reported as a registry error row | a phantom capability with a plausible id is worse than a visible failure |

**What is deliberately not claimed:** registry-driven **execution** is not wired up. The registry
answers "what exists, what is declared, is it available right now, what will it touch". Dispatch
through it needs `mcp_audit_log` to be a real table (F-14), because §12 requires every tool call to be
auditable and the Tools screen currently cannot read the audit log for a non-admin session. Offering a
Run button before that is exactly the decorative control the shipped brief forbids.

**Measured:** see the ninth pass in `ZEARN_SYSTEM_AUDIT.md` for the numbered browser and test results.
The one finding worth carrying forward as method: the first mutation round **survived** on
`['cancellation', …]`, because the assertion grepped for the label rather than the value. Assertions
about a UI now bind label → source expression, and the harness re-run catches 20/20.
