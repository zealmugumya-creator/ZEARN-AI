# ZEARN — Advanced workspace, plugins and computer operation: requirements map

Source: owner brief "ZEARN — ADVANCED WORKSPACE, PLUGINS AND AUTONOMOUS COMPUTER OPERATION
REQUIREMENTS" sections A–L plus FINAL REQUIREMENT (2026-10-30), and the research document it came
from (sections 7–16), whose closing instruction is: *"The immediate next step is to audit the current
repository and diagnose the preview failure before implementing this larger redesign."* This file is
that audit and that diagnosis. It does not repeat the earlier master prompt; it extends it, and where
the two conflict the conflict is recorded rather than silently resolved.

Standing rules still binding: preserve existing functionality and data (§2 of the first brief), never
claim an unexecuted thing as working, no deploy/push/purchase/paid usage without explicit
authorization, small testable stages in dependency order.

---

## 1. Status of every named item, classified

Method: **V** = read the implementation and it is real; **R** = read the code, statically assessed;
**P** = partial, stated in the code's own error paths; **M** = nothing implements it;
**X** = exists but nothing reachable calls it.

| Section | Item | Status | Evidence |
|---|---|---|---|
| A | Conversation-first Home, uncluttered | **done** | `home(body)` at `client/index.html:3470`; Stage H shipped it |
| A | One microphone in the composer | **exists, and it is not the only control** | composer mic `client/index.html:1081` (`toggleVoiceInput`); also top-bar `#autospeak-btn` `:1016`, top-bar `#talk-btn` `:1017` ("🤖 TALK" → avatar panel), avatar panel mic `:1121`, and a per-message "▶ Speak" button `:2190` |
| A | Top-toolbar clutter removed | **partial** | `.tb-actions .tb-btn:not(#talk-btn):not(#tb-more){display:none}` at `:324` and `:337` hides most actions on narrow screens, but `#talk-btn` and `#autospeak-btn` remain permanent top-bar controls on desktop |
| A | Merge Command Center + Command Monitor | **not a merge of two like things** | `client/command-center.html` (analytics `:430`, security summary `:480`, thoughts `:501`, network topology `:521`) and `client/zearn-monitor.html` (chat `:626`, thoughts `:719`, test session `:781`, memory `:812`, **trigger-learning** `:847`) are two different admin dashboards. Neither one is the task/execution monitor §K describes. Both are reachable only as admin links in the overflow menu, `client/index.html:1029-1030` |
| A | Command palette | **M** | no palette implementation anywhere in `client/` |
| B | 14 expandable sidebar sections | **M as a list** — 8 exist as destinations | Conversations, Projects, Tasks, Knowledge, Models, Tools, Settings, Agents have real screens; **Plugins, Skills, Integrations, Images/creative assets, Templates, Command Center (unified)** have no screen and no data source |
| B | Search / filter / pin / recent / customise | **partial** | conversation and project lists exist with search; no pinning or recency persistence found |
| C | Plugin manifest, install, enable, update, uninstall, permission revocation | **M** | no plugin concept in code; the only install-shaped thing is MCP server registration (`server/mcpGateway.js`), which is per-session, single-server, and has enable/disable/remove but no versioning, publisher, or revocation of a bundle |
| C | Private / local / public registries | **M**, and a trust decision — see §4 |
| C | Skills library with progressive disclosure | **M** | no skill storage, loading or disclosure model in the repo |
| C | Plugin review and security process, no untrusted install scripts | **M** — and this is the part that must be designed before any installer exists |
| D | Universal tool registry | **first increment shipped** | `server/toolRegistry.js` (17 §4 fields, probed availability, MCP adaptation), `GET /api/tools/registry`, Tools screen. Ninth pass of `ZEARN_SYSTEM_AUDIT.md` |
| D | Shell, PowerShell, filesystem, editor, debugger, package managers, build/test tools | **M as tools** — execution exists as a *sandbox adapter* only | `server/e2bProjectRuntime.js`, `server/daytonaProjectRuntime.js` run fixed commands inside a provider microVM; there is no host shell tool and that is deliberate: `docs/architecture/PROJECT_RUNTIME_DECISION.md:8` records that executing generated code in the Express process or mounting service secrets would cross the security boundary |
| D | Git and GitHub | **M** as a tool; the repo's own git is used by humans, not exposed to ZEARN | no `simple-git`, no git route, no GitHub write integration |
| D | Browser automation | **X for ZEARN** | browser automation exists in *this IDE session*, not in ZEARN's product; nothing in `server/` drives a browser |
| D | Local development servers, framework-aware previews | **P** — see §2 |
| D | Email, calendar, accounting, CRM, Adobe, Figma, Office connectors | **M** | no OAuth, no connector code for any of these |
| D | Vision and sensor adapters | **partial** | `server/visionScanStore.js`, `client/vision-*.js`, camera frame analysis tool declared in the registry |
| E | Executive orchestrator + 19 specialists | **P** | `server/orchestrator.js`, `server/agentRouter.js` and `docAgent.js` route to a small set of real roles; the 19 named teams are not implemented, and "no unnecessary always-on agents" means this stays request-scoped |
| F | Device agent / computer use | **M**, plus a platform decision — see §4 |
| G | Android / iOS automation | **M**; the brief itself forbids overclaiming here |
| H | Office and business workflows | **M** (document generation exists: `docAgent`, `document.generate`) |
| I | Gesture laboratory | **P** | vision/gesture code and tests exist (`client/vision-gesture.js`, `server/test/visionGesture.test.js`); the 10-gesture calibration/false-trigger matrix and history UI are not built |
| J | Framework-aware preview | **P, and the reported failure is a mislabel** — see §2 |
| K | Strict Planned/Implemented/Tested/Verified states | **P** | the workspace Progress pane reports evidence-backed states; `archive.acceptance_criteria_status = 'unverified'` at `server/index.js:2914-2915` is the honest default, and §K's definitions must be enforced against data sources, not prose |
| L | 15 pre-release test categories | **P** | 286 project tests + 141 core tests exist; categories 5, 6, 8, 10, 11, 12, 13 have no automated coverage because the features do not exist yet |

---

## 2. Diagnosis of the preview failure (brief J, research §9)

**What the user saw:** a generated Next.js + TypeScript project, 32 files, a ZIP, and the message that
*"A dependency-free project with a root index.html is required for this preview runtime."*

**What actually happens.** There are two preview systems and the delivered message only ever asks the
weaker one:

1. `createProjectPreview()` in `server/projectPreview.js` serves files from RAM in the Express process.
   It refuses a project if `package.json` declares any dependency (`:37-42`) or if there is no root
   `index.html` (`:55`). Called once, at `server/index.js:2924`, after the build.
2. `server/e2bProjectPreview.js` is a real isolated preview: it creates a provider microVM, writes the
   project files, runs `npm install --ignore-scripts --no-audit --no-fund` (`:137`), a Vite production
   build (`:142`), then `vite preview --host 0.0.0.0 --port 4173 --strictPort` in the background
   (`:147`), health-checks the URL with a 25 s readiness loop (`:68-81`, `:156`), validates that the
   returned host is an `https://*.e2b.app` origin before publishing it (`:153-155`), enforces TTL,
   per-owner reuse, concurrency and capacity limits, and kills the sandbox on any failure (`:166-171`).
   It is reached only through `POST /api/projects/:projectId/interactive-preview`
   (`server/projectSourceRoutes.js:29-56`).

**Four separate causes, and they need four different fixes:**

| # | Cause | Where | Effect |
|---|---|---|---|
| P-1 | The delivery message never consults the isolated preview. `archive.preview_status` is set to `'unsupported'` with the static-only reason text at `server/index.js:2937-2938` even though an isolated runtime may be configured and reachable | `server/index.js:2921-2943` | The user is told the project is unpreviewable when the real question was never asked. **This is the message in the screenshot** |
| P-2 | The isolated preview supports **Vite only**, and still requires a root `index.html`: `if (!Object.hasOwn(dependencies,'vite')) throw new Error('Interactive preview currently supports Vite projects only.')` | `server/e2bProjectPreview.js:42-51` | Next.js, plain Node API, Python projects cannot be previewed even with a configured sandbox. Brief J's "do not require a dependency-free root index.html" lands exactly here |
| P-3 | Six configuration gates must all pass before the isolated preview exists at all: `ZEARN_PROJECT_PREVIEW_ENABLED=true`, `ZEARN_PROJECT_EXECUTION_ENABLED=true`, `E2B_API_KEY`, a separate reviewed `E2B_PROJECT_PREVIEW_TEMPLATE`, a positive monthly budget, a positive concurrency limit | `server/e2bProjectPreview.js:22-40`; also `server/projectRuntimeSelector.js:45-85` | With any missing, the route returns 503 `Isolated interactive project preview is not configured.` (`server/projectSourceRoutes.js:35-37`). On this machine, none of these are set, so **no preview of any framework project can be demonstrated here at all** |
| P-4 | No framework detection exists to route a project to an adapter. Nothing reads lockfiles, `next.config.*`, `vite.config.*`, or `pyproject.toml` to choose a runtime | `server/projectPreview.js`, `server/e2bProjectPreview.js`, `server/projectRuntimeSelector.js` | Every non-static project gets the same generic rejection, which is why the failure looks like a policy about `index.html` rather than a missing adapter |

**Stage 1 delivered (2026-10-31) — P-1 and P-4 fixed, P-2 narrowed, P-3 unchanged by design.**

- `server/projectPreviewRouting.js` (new) classifies generated files without executing anything:
  `next` / `vite` / `python` / `node` / `static` / `unrecognized`, each with the marker it matched,
  and composes the failure sentence from the detected stack plus the isolated runtime's own
  `inspect()` result. Root-level matching only, so `frontend/requirements.txt` is not a Python project.
- **P-1 is closed**: `server/index.js` no longer asserts the static-only rule. It sets
  `archive.preview_stack` and builds `archive.preview_reason` with `describePreviewFailure({ stack,
  staticError, isolated: e2bProjectPreviewRuntime.inspect() })`. The string
  `A dependency-free project with a root index.html is required for this preview runtime.` now exists
  in no source file (asserted in `server/test/projectPreviewRouting.test.js`).
- **P-4 is closed** for routing purposes: the stack is detected once and shared by the delivery path
  and the isolated preview. It is *not* yet used to choose an adapter, because no non-Vite adapter exists.
- **P-2 is narrowed, not removed**: `server/e2bProjectPreview.js` still builds Vite only, but its
  rejection now names what it found — `Interactive preview currently supports Vite projects only;
  ZEARN detected a Next.js application (package.json declares "next")`.
- **P-3 is deliberately untouched.** Enabling the isolated runtime means provider credentials and paid
  seconds, which §18 reserves for the owner. When the runtime *is* configured, the message says so and
  points at the explicit interactive preview; it never starts one on its own.
- Measured on this machine against the real `server/.env` (values never printed): all six preview gates
  are absent, `inspect()` returns `{available:false, reason:"Interactive project previews are disabled
  by the operator."}`, and a representative React+Vite project now reads:
  *"ZEARN detected a Vite project (package.json declares "vite"). The browser-only preview serves
  dependency-free files with a root index.html; it never installs packages or runs server code. The
  isolated build runtime is not configured on this deployment: Interactive project previews are
  disabled by the operator."*
- Tests: `server/test/projectPreviewRouting.test.js` (10) added to `npm test` and `npm run check`.
  Project suite 286 → **296 pass / 0 fail** (38,455 ms); core suite 141/141 (7,206 ms); 9/9 mutations
  caught. **Unverified:** the production deployment's env, and the browser rendering of the new note
  inside a streamed build (no SSE build mock exists; the static-preview path is browser-verified by
  `server/test/projectBrowserAcceptance.test.js` with real Chromium).

**Secret scanning — Stage 1b delivered (2026-10-31).**

- `server/projectSecretScan.js` (new) scans every generated file before packaging. Filename rules
  (`.env*`, private keys, credential-named files) and content rules (private keys, provider token
  prefixes, JWTs, credential assignments, long encoded blobs) produce findings with a path and line,
  never the value: every match is reported as `<masked, N characters>`.
- `server/index.js` records `archive.secret_scan` `{status, blocking, review, files, truncated}` and
  appends a factual sentence to the delivery text. The ZIP is still saved so the owner can inspect it,
  but `assertNoSecretsForHosting` refuses a public preview: both `server/projectPreview.js` (static)
  and `server/e2bProjectPreview.js` (isolated) call it before serving anything.
- `server/e2bProjectRuntime.js` no longer keeps a second copy of the regexes; it imports
  `SECRET_PATH`/`SECRET_CONTENT` from the scanner, so one enumeration governs both paths.
- The build-time normalizer (`server/projectBuilder.js:235`) keeps its narrower hard stop. It already
  rejected classic tokens with a different message; the scanner adds JWT and other-provider prefixes,
  per-file line numbers, and the hosting refusal.
- Tests: `server/test/projectSecretScan.test.js` (10) plus one new isolated-preview refusal test. The
  tests assert that no finding, summary or refusal sentence contains the planted value; 10/10
  mutations caught across two rounds (the three initial survivors were CRLF needle failures, re-run
  line-wise and caught).
- **Limits, stated rather than implied:** detection is pattern-based, so a credential that matches no
  rule is not detected; the ZIP is still written (report-only by design); and the production
  deployment's environment was not read.

**Consequence for the redesign.** Brief J is not a UI task. A framework-aware preview needs a runtime
that can install packages and start a dev server, and the documented security posture of this project
(`docs/architecture/PROJECT_RUNTIME_DECISION.md:8`) says that must not happen inside the ZEARN server
process. So the honest options are only these:

- **Managed sandbox (E2B or Daytona)** — adapters already exist and are carefully guarded. Needs
  provider credentials, a reviewed secret-free template/snapshot, and a declared paid budget. This is
  paid usage and cannot be enabled without the owner's explicit authorization.
- **Local runner** — the selector already models it and refuses it unless `ZEARN_LOCAL_RUNTIME_ENABLED`,
  a private HTTPS URL, a token, a *declared* VM/microVM isolation level and an explicit OS are all set
  (`server/projectRuntimeSelector.js:46-53`, reason text at `:74`). Pointing it at this Windows desktop
  without that isolation means executing untrusted generated code on the owner's machine, which the
  architecture document rejects. It is an owner decision, not an implementation detail.
- **Stay honest and improve the message** — detect the framework, say which runtimes ZEARN can preview,
  and state precisely what is missing to enable the rest. This is achievable now and is the first stage.

---

## 2a. Stage 2 delivered (2026-10-31) — one execution surface, strict §K states

Brief A asks for one unified Command Center and a 14-section sidebar; the still-binding first brief
fixes the rail at exactly eight destinations and forbids a ninth. **Resolution:** the execution surface
is the existing **Progress** pane, which already owned the live evidence columns (`#evi-cols`) and the
real approval queue (`#evi-approvals`). It gains **Run history** (`#evi-runs`) over
`GET /api/projects/:id/runs`, so rail, router and the eight-destination test all stay unchanged. The
two legacy admin dashboards remain reachable under Settings → Advanced — folded in, not deleted.

- The ladder is derived only from fields the server records (`status`, `checkpoint.phase`,
  `checkpoint.review.status`, `checkpoint.checks`, `acceptance_criteria_status`,
  `acceptance_criteria_count`, `preview_status`, `artifact_id`, `failure_summary`):
  `queued → Planned`, `running → Executing`, `paused/blocked → Awaiting approval`,
  `cancelled → Cancelled`, `failed → Failed`, `completed` without a passed check → `Implemented`,
  passed check without approved review → `Tested`, passed check + approved review + verified
  criteria → `Verified`, and passed check + approved review with unverified criteria → `Completed`.
- **"Never treat a model's self-report as independent verification" is enforced structurally:**
  `Verified` is the conjunction of three server-recorded facts. Because today's server always writes
  `acceptance_criteria_status: 'unverified'` (`server/index.js:2991`), `Verified` is currently
  unreachable — the best case renders **Completed** with the reason spelled out. The branch is tested
  so a future server that really verifies criteria activates it without a client change.
- Each row expands to facts: why the state was assigned, recorded status and phase, deliverable,
  independent review, executed checks, acceptance criteria, preview, recorded failure and run id.
  Rows are fetched once per project and on terminal stream events, not on every evidence repaint; a
  response for a project that is no longer open is discarded.
- Tests: one new `server/test/clientScript.test.js` case executes `runStateOf` in isolation across
  every transition, including approved+passed+unverified → Completed and failed-check outranks
  completion. **12/12 client mutations caught**, including dropping the criteria or review condition,
  mislabelling no-check runs as Tested, removing the refresh handler, and painting a stale project's
  runs. **Unverified:** the rendered layout at 1280/390 px — browser automation was blocked in this
  environment, so the surface is proven by executed state logic and source assertions, not a screenshot.

The not-yet-built parts of brief A (composer microphone consolidation, adaptive sidebar, palette) stay
in stages 3–5. No existing control was removed to make room for run history.

---

## 3. Dependency-ordered stage plan

Ordered so that nothing is built on an assumption, and no stage requires a feature that does not exist.
Each stage is one reviewable increment with tests and a browser or CLI measurement.

| Stage | Work | Depends on | Owner decision needed |
|---|---|---|---|
| **1. Honest preview routing** | Framework detection module; the delivery path asks the isolated runtime what it supports instead of asserting the static rule; per-framework messages that name the missing gate | nothing | no — **delivered 2026-10-31**, see §2 |
| **2. Command Center, one surface** | A destination that reads real task state (project runs, approvals, evidence, builds, preview status, test results) with the strict §K definitions; the two legacy admin dashboards folded in as advanced panels, not deleted | nothing | no — **delivered 2026-10-31** inside the Progress pane, see §2a |
| **3. Composer audio consolidation** | One microphone in the composer; Speak/TALK moved into contextual and settings surfaces with their behaviour intact | stage 2 for placement | no |
| **4. Command palette (Ctrl+K)** | Searchable palette filtered by registry availability — the increment already queued as task #46 | tool registry (shipped) | no |
| **5. Sidebar and libraries** | The §B sections that have real data (conversations, projects, tasks, agents, knowledge, models, tools, settings) with search/pin/recent; the six that have no data stay absent until their subsystem exists | stages 2–4 | no |
| **6. Real tools: git, terminal, filesystem** | Registry entries with genuine executors, P2-level permissions, audit, timeouts, cancellation | registry-driven execution (task #48), which needs F-14 | **yes**: where the commands run |
| **7. Framework-aware preview adapters** | Next.js and Node-API adapters beside the Vite one, health checks, log streaming, stop/restart | stages 1 and the runtime decision | **yes**: paid sandbox or declared local isolation |
| **8. Plugin and skill packages** | Manifest contract, install/enable/update/uninstall with permission revocation, review process, progressive disclosure | stages 4–6 | **yes**: which registries, and trust |
| **9. Specialist agent teams** | Orchestrator + the roles that have real tool access; no always-on agents | stage 6 | no |
| **10. Device agent and computer use** | Separate local companion, scoped autonomy modes, emergency stop, action history | stages 6–8 | **yes**: new executable surface on the owner's machine |
| **11. Voice, gesture lab, connectors** | §H and §I | earlier stages | **yes**: account authorization, paid services |

Stages 1–5 need no external authorization and can proceed step by step. Stage 6+ cannot be started
truthfully without the decisions in §4.

---

## 4. Decisions this brief requires from the owner

Nothing here is guessable from the repository, and each one changes what can honestly be built.

1. **Sandbox provider for previews and tool execution.** E2B and Daytona adapters are written and
   guarded; both are paid. Enable one (with a budget and a reviewed template), or declare a local
   runner with stated isolation, or keep framework previews unsupported and only fix the message.
   Recommendation: stage 1 now (free, fixes the lie), then E2B with a small declared monthly budget
   when ready to preview real Next.js output — the guard code already refuses to run without it.
2. **Computer use.** Brief F asks for a local device companion that opens applications and drives the
   desktop. That is new, persistent, host-level code on the owner's Windows machine running generated
   instructions. It should be a separate process with its own scoped permissions and an emergency
   stop, and it should be built last, not first.
3. **Plugin registries.** Public marketplace packages execute third-party code and request
   permissions. Local/private first, with review, is the only posture that keeps §C's
   "do not automatically execute untrusted installation scripts" true.
4. **External accounts** (email, calendar, accounting, CRM, Adobe). Each needs explicit account
   authorization, and several are paid. Not implementable silently.
5. **Two conflicts with the first brief**, to resolve rather than decide by accident: the earlier
   instruction fixed the primary navigation at eight destinations, and §B lists fourteen sidebar
   sections — these can coexist (rail = destinations, sidebar = libraries), but it should be stated.
   Earlier Stage H deliberately demoted Deployments into Settings → Advanced; §B's Command Center
   promotion now partly re-elevates what was demoted.

---

## 5. What is not in doubt

Preservation is verified, not promised: no endpoint, table, page or agent is removed by this plan. The
two admin dashboards, the avatar/TALK panel, the per-message Speak button and the vision pages stay
reachable; A's "remove permanent clutter" is implemented as *relocation into contextual and advanced
surfaces*, exactly as the first brief's rule requires. The project suite (502 tests) and core suite
(194 tests) on merged `main` are the regression baseline (measured 2026-10-31), and stage 2 did not
reduce their coverage.
