# ZEARN — Master Development Blueprint & Implementation Roadmap

> Authoritative engineering reference for the ZEARN project. It separates what exists from what is planned, ties every status to evidence, and orders the work by dependency. It is a living document: update it only when new evidence exists, and never rewrite history to make progress look better.

## 1. Cover and document metadata

| Field | Value |
|---|---|
| Document | `docs/blueprint/ZEARN_MASTER_DEVELOPMENT_BLUEPRINT.md` |
| Companions | [`ZEARN_TASK_REGISTER.md`](ZEARN_TASK_REGISTER.md) (all 167 task cards) · [`ZEARN_IMPLEMENTATION_LOG.md`](ZEARN_IMPLEMENTATION_LOG.md) (dated evidence) |
| Version | 1.0 |
| Date | 2026-10-31 (Africa/Kampala) |
| Repository | `https://github.com/zealmugumya-creator/ZEARN-AI` |
| Code basis | origin/main c8fc950 merged into branch claude/build-part1 (merge commit 4a2c2e5) plus this commit |
| Owner | Mugumya Zeal |
| Prepared by | Claude (AI assistant), at the owner's request |
| Supersedes | `docs/roadmap/ZEARN_MASTER_DEVELOPMENT_ROADMAP.md` (earlier, P-numbered; kept for history) |
| Existing documents | Read, not overwritten: `ZEARN_SYSTEM_AUDIT.md`, `ZEARN_ROADMAP.md`, `docs/audit/*`, `docs/architecture/*`, `docs/design/*`, `docs/ZEARN_*.md` |

### 1.1 What was and was not inspected

**Inspected:** the repository source, tests, CI workflow, existing documents, and the git history of `main`.
**Executed in this work (tagged `[V-now]`):** the full backend test suite (`npm test`: 436 passed, 0 failed, 1 skipped because it needs Chrome; `npm run test:core`: 182 passed) against a throwaway PostgreSQL 16 with the CI environment variables and project schema; syntax checks; the real-corpus retrieval benchmark; `npm audit`.
**Not inspected:** Render, Cloudflare, the production database, GitHub Actions runs, live AI providers, any physical device, the client `npm ci`/build in CI. These appear as **Blocked** tasks, not as guesses.

## 2. Executive summary

ZEARN is today a **text-chat platform with a knowledge base, project generation, a tool gateway and a growing evidence-control layer**. It is real, tested at the unit level, and moving quickly. It is not yet a voice, gesture, device-control, sensor or robotics system: those parts are prototypes or absent.

**What is solid (Verified):** project ZIP/artifact handling, prompt budgeting as one budget per turn, `http_api` path validation, credential hiding in tool listings, tool-call validation and cap, document-request routing, a frozen retrieval holdout, a deterministic grounding check, a promotion gate for machine-derived facts, and a tamper-evident audit ledger.
**What is partial (In progress):** the workspace UI (checked headlessly against a mock API only), sandboxed execution (mock-tested), memory, the permission model (inside the tool gateway only), CI gating (never observed running).
**What is broken:** 8 of the 11 `client/`–`server/` page pairs differ (checked with `cmp`), and the deploy step copies `server/` over `client/`. For `admin.html` and `vision-panel.html` the client copy is far larger, so a deploy would likely replace it with an older, smaller page (FND-011).
**What is blocked on you:** Cloudflare rate limits and WAF, backups, production verification, real-device voice tests, and a real-user question set. I cannot reach those from here.

Task totals (167): 13 Verified, 66 In progress, 1 Broken, 66 Not started, 15 Research, 6 Blocked.

**Top recommendations**
1. Make CI trustworthy first (FND-005, FND-011, FND-008). Everything else depends on a deploy that cannot silently regress.
2. Build the real-user question set (LRN-017). The current retrieval numbers come from questions the author wrote.
3. Finish the security basics that precede every new capability: encrypted stored credentials (SEC-008), the injection red-team set (SEC-013), and the Cloudflare rules (SEC-014).
4. Keep Parts 8–11 (device control, sensors, fruit-fly research, robotics) as Research or Not started until Parts 1, 5 and 13 meet their completion conditions.

## 3. ZEARN vision and objectives

ZEARN is intended to be a **modular, extensible AI operating and development workspace**. The outside should stay simple; the inside can be sophisticated, and users should not need to understand it. It combines:

1. Conversational AI. 2. Generative software development. 3. Autonomous engineering workflows. 4. Multi-agent collaboration. 5. External tools and integrations. 6. Computer and browser automation. 7. Voice and gesture interaction. 8. Camera and sensor perception. 9. Persistent knowledge and memory. 10. Research and controlled self-improvement. 11. Simulation and robotics. 12. Personal, educational and business productivity.

**Measurable objectives** (each is tracked by tasks, not by aspiration):

| Objective | Measured by |
|---|---|
| Answers are grounded or say "I don't know" | LRN-003, LRN-006, LRN-007, LRN-018 |
| A project goes from requirements to a tested, downloadable app | ENG-002, ENG-005, ENG-006 |
| Nothing consequential happens without approval | SEC-001, SEC-004, SEC-012, SEC-013 |
| Works within a student's hardware and budget | OPS-007, OPS-010, ENG-004 |
| Every change is recoverable | OPS-005, LRN-015, per-task rollback |

## 4. Product principles and engineering priorities

1. **Conversation first, complexity hidden.** Simple mode by default.
2. **Evidence over assertion.** A feature is Verified only with a test or direct observation.
3. **Model output is untrusted.** Web pages, files, voice and gestures never grant permissions.
4. **"I don't know" must stay possible.** Retrieval gates and the grounding check protect it.
5. **Preserve working code.** Each existing component is retained, repaired, consolidated, redesigned or replaced for a written reason (section 7).
6. **Incremental.** Respect dependencies; foundational work before autonomy, sensors or robots.
7. **Resource-aware.** Free and local options first; paid services opt-in with a budget.
8. **Security is continuous**, not a final phase.
9. **Recoverable.** Every task has a rollback.

**Engineering standards:** modular boundaries; typed schemas for tool inputs and agent contracts (proposed, TOOL/AGT); versioned APIs (proposed); configuration through environment variables with names documented and values never committed; structured logging (OPS-011); automated tests at every level (section 13); versioned database migrations (FND-013); backup and recovery (OPS-003); secrets management (SEC-008, SEC-018); resource and cost limits (OPS-007).

## 5. Master system architecture

Fifteen layers. The **Today** column says what exists; the rest is target.

| # | Layer | Responsibility | Interfaces | Depends on | Boundary rule | Today |
|---|---|---|---|---|---|---|
| 1 | User interface and interaction | Present chat, projects, files, progress; capture input | HTTPS + SSE to the API | 2 | Never holds secrets; shows only backend-reported states | `client/index.html` shell, 13 other pages, React/Vite app in `client/src` |
| 2 | Conversation and session management | Identity, history, idempotent turns | `/api/chat/:id`, auth routes | 12 | Owner-scoped; every read filters by owner | `chatTurnStore`, `conversationHistory`, `sessionIdentity` |
| 3 | Executive orchestration | Decide what to do for a turn; plan; enforce budgets | internal calls | 4–7 | One planning path per turn | Chat route in `server/index.js`; `orchestrator.js` exists but is deliberately unused |
| 4 | Specialist agents | Research, code, design, database, security, testing | typed contracts (proposed) | 3, 6, 7 | Cannot widen the caller's permissions | 15 prompt-only agents with keyword triggers |
| 5 | Tool and integration registry | One list of tools with schema and risk | `/api/mcp/*` | 13 | Unclassified tool = denied | Five bespoke server types in `mcpGateway.js` |
| 6 | Model and inference | Choose and call models; fallback; budgets | provider adapters | 15 | No provider call without a budget check (proposed) | `aiProviders`, `modelRouter`, `localModelGateway`, diagnostics |
| 7 | Memory and knowledge | Store, retrieve, admit, promote, audit | SQL + retrieval API | 12 | Machine-derived facts quarantined until promoted | `knowledgeLoader`, `retrieval*`, `workspace`, `promotionGate`, `auditLedger`, `memorySystem` |
| 8 | Project and workspace management | Projects, runs, tasks, artifacts | `/api/projects/*` | 9, 12 | Owner-scoped; checkpoints immutable | `projectStore`, `projectRunStore`, `taskStore`, `artifactStore` |
| 9 | Execution and sandbox | Run generated code safely | runtime adapters | 13 | No host execution path | Opt-in E2B/Daytona adapters; static preview |
| 10 | Voice, vision, perception | Speech, still images, gestures | browser APIs; `/api/vision/*` | 1, 13 | Processing on-device where possible; indicator when active | `zearn-voice.html`, `vision-*.js`, `zearnVision.js` |
| 11 | Device and computer-use | Act on the user's machines | companion app (proposed) | 13 | Per-action approval; kill switch | Not started |
| 12 | Data and persistence | PostgreSQL, local store | SQL | — | Versioned migrations (proposed) | `services/database/schema.sql`, `setup*Tables()` at boot |
| 13 | Security and permission | Policy, approvals, audit, rate limits | policy module (proposed) | all | Default deny; no silent grant | Tool-gateway approvals, auth guards, in-process limiter |
| 14 | Monitoring and observability | Traces, baselines, health | `/health`, admin endpoints | 3 | Stores no user text | `turnTrace`, `turnBaseline`, `aiDiagnostics`, `/health` |
| 15 | Deployment and infrastructure | Build, release, hosting | GitHub Actions, Render, Cloudflare Pages | — | Deploy only after tests; rollback documented | `.github/workflows/deploy.yml`, `render.yaml`, `wrangler.toml` |

**Conflicts between existing and target architecture** (each has a task):
- Two orchestration paths exist (chat route and `orchestrator.js`). AGT-001.
- The "MCP gateway" is a bespoke registry, not a Model Context Protocol client. TOOL-008.
- Permission checks live inside one gateway, not a central policy. SEC-001.
- Schema is applied by `CREATE TABLE IF NOT EXISTS` at boot, with no versions. FND-013.
- Previews, the rate limiter and the baseline are in-process, so they are per instance. OPS-012, SEC-021.
- `fix.cjs` copies `server/*.html` over `client/` at deploy time. FND-011.

## 6. Architecture diagrams

### 6.1 Layers

```mermaid
flowchart TB
  UI[1 UI: shell, voice, vision, admin] --> SES[2 Sessions]
  SES --> EXEC[3 Executive orchestration]
  EXEC --> AG[4 Specialist agents]
  EXEC --> REG[5 Tool registry]
  EXEC --> MOD[6 Model layer]
  EXEC --> MEM[7 Memory and knowledge]
  EXEC --> PRJ[8 Projects]
  PRJ --> SBX[9 Sandbox]
  UI --> PER[10 Voice, vision]
  REG --> DEV[11 Device layer]
  MEM --> DB[(12 PostgreSQL)]
  PRJ --> DB
  SEC[13 Security and permissions] -.governs.-> EXEC
  SEC -.governs.-> REG
  SEC -.governs.-> DEV
  OBS[14 Observability] -.watches.-> EXEC
  OPS[15 Deployment] --> UI
```

### 6.2 One chat turn today ([Code])

```mermaid
sequenceDiagram
  participant U as Browser
  participant A as Express API
  participant R as Retrieval
  participant W as Evidence workspace
  participant P as Prompt budget
  participant M as Model provider
  participant T as Tool gateway
  U->>A: POST /api/chat (SSE)
  A->>R: candidate pool (60), BM25 rerank, evidence gate
  R-->>A: ranked facts or none
  A->>W: admit claims under a character budget
  A->>P: fit agent, project, tools, knowledge, memory to one budget
  A->>M: call with provider fallback
  M-->>A: reply
  A->>T: validate and cap tool calls, approvals for medium and high risk
  A-->>U: stream reply + turn_trace
```

## 7. Existing-system audit and feature inventory

Evidence tags are explained in the task register. "Decision" follows the rule to preserve working code: **Retain**, **Repair**, **Consolidate**, **Redesign**, or **Replace** (only with a documented reason).

| Area | What exists | Status | Evidence | Decision |
|---|---|---|---|---|
| Chat SSE, server-owned history | `/api/chat/:id`, idempotency | Verified | [V-prior] tests; [V-now] suite passes | Retain |
| Provider routing and fallback | `aiProviders`, `modelRouter`, diagnostics | In progress | [V-prior] 35 provider tests; live providers never probed | Retain; add OPS-001 |
| Local model gateway | loopback gateway for Ollama | In progress | [V-prior] unit-tested; no successful remote request shown | Retain |
| Prompt budgeting | one budget per turn (`promptBudget.js`) | Verified | [V-now] tests; main 6eb9fcd | Retain |
| Retrieval | Postgres FTS + BM25 rerank + evidence gate | In progress | [V-now] real corpus: held-out recall@6 0.86, MRR 0.69, 6/12 no-evidence leak | Repair (LRN-018) |
| Knowledge base | about 11.6k facts from 572 JSON files | Verified (loads) | [V-now] loader ran: 12,432 normalized facts | Retain |
| Evidence workspace, grounding, promotion, ledger | `workspace`, `grounding`, `promotionGate`, `auditLedger` | Verified | tests on main; [V-now] suites pass | Retain |
| Frozen holdout | `eval/holdout.js` | Verified | tests/holdout.test.js | Retain; rotate per its rule |
| Memory | profiles, summaries, episodic, consent | In progress | [V-prior]; cross-account isolation unproven | Repair (LRN-001/002) |
| Curiosity engine | bounded learning from the web | In progress | [V-prior] one live cycle +3 facts | Retain |
| Projects, runs, tasks, artifacts | stores, routes, ZIPs | In progress | [V-prior] tested; no live executor | Retain |
| Generated-project validation | path/manifest/content checks | Verified | [V-prior] | Retain |
| Static preview | owner-bound, expiring | Verified | [V-prior] | Retain |
| Sandboxed execution | E2B, Daytona adapters | In progress | [V-prior] mocked | Retain; ENG-003 |
| Tool gateway | five server types, approvals, audit | In progress | [Code]; unit tests for paths/secrets/calls | Retain; rename honestly (TOOL-008) |
| Authentication | JWT sessions, admin guard, public registration with limiter | Verified | [V-prior] authorization tests | Retain; MFA 501 (SEC-022) |
| Rate limiting | in-process (login 8 per 10 min per IP) | In progress | [Code] resets on restart | Redesign (SEC-014/021) |
| Workspace UI | nav rail, workpane, evidence ledger | In progress | main c8fc950 headless checks on a mock | Retain |
| Legacy pages | 13 other client pages | Broken (sync) | [V-now] `cmp`: 8 of 11 copied pairs differ | Consolidate (FND-011, UI-011) |
| Voice page | Web Speech API | In progress | [Code] no tests | Retain; audit (VOI-001) |
| Gestures | MediaPipe via CDN | In progress | [Code] unit test only | Retain |
| Still-image vision | `/api/vision/analyze`, local OCR | In progress | [V-prior] live round trip unverified | Retain |
| Continuous video, RTSP/ONVIF | none | Not started | [V-prior] relay missing; legacy routes return 410 | Build later |
| Device control | plan-only control agent | Not started | [Code] | Build later |
| Multi-agent | 15 prompt agents, router unused in chat | In progress | [Code] | Redesign (AGT-001) |
| CI/CD | tests, client build, deploy `needs` both | In progress | [Code]; never observed running | Repair (FND-005) |
| Deploy script | `npm run deploy` | Broken on main (pushes main), fixed on branch | [Code], [V-now] | Replace with safe version (FND-008) |
| Observability | traces, baseline, diagnostics, `/health` | In progress | [V-now] tests | Retain |

## 8. Target architecture and subsystem specifications

### 8.1 Retrieval and knowledge
Candidate pool of 60 from Postgres (full-text, optional vectors) → BM25 rerank in process → gate: best fact must cover at least two question terms and clear the lexical floor → admission under a character budget → prompt. Unranked candidates are restored only when vector search is active, so "no evidence" can stay an answer. Machine-derived facts enter quarantined (`verified=false`) and become retrievable only through the promotion gate, which logs to the hash-chained ledger. The ledger is tamper-evident, not tamper-proof.

### 8.2 Project-type run specifications (target, ENG-005)

| Type | Install | Start | Health check | Logs | Preview | Stop | Limits |
|---|---|---|---|---|---|---|---|
| Static HTML/CSS/JS | none | static server | HTTP 200 on `/` | server log | iframe | close | size, time |
| Vite + React | `npm ci` | `vite preview` after `vite build` | 200 on `/` | build + serve | proxied port | kill tree | CPU, RAM, 10 min |
| Next.js | `npm ci` | `next start` after build | 200 on `/` | build + serve | proxied port | kill tree | CPU, RAM, 10 min |
| Node service/API | `npm ci` | `npm start` | declared `/health` | stdout/stderr | proxied port | kill tree | CPU, RAM, network off by default |
| Python app | `pip install -r requirements.txt` in a venv | declared command | declared `/health` | stdout/stderr | proxied port | kill tree | same |
| Desktop/mobile | unsupported for preview | report "unsupported" | — | — | — | — | — |

Today only static preview and Node `scripts.test` checks are verified. Unsupported projects must say so rather than fake a preview.

### 8.3 Agent contracts (target, AGT-002)
Each agent has: a **purpose**, a typed **input** (task, context refs, budget), a typed **output** (result, evidence refs, confidence, next-step request), an **owner** for each file or artifact, **delegation rules** (an agent may request help; the executive decides), **conflict resolution** (one owner per file; conflicting edits go back to the executive), **retry policy** (bounded, with the failure reason recorded), **verification** (a different run checks the output), and **escalation** (to the user when blocked or when a tier-2/3 action is needed). No agent can raise its own permission tier.

### 8.4 Taxonomy

| Term | Meaning in ZEARN |
|---|---|
| Tool | A single callable action with a schema and risk level |
| Connector | A credentialed link to an external service that exposes tools |
| Plugin | An installable bundle of tools, connectors, skills or UI |
| Skill | A reusable, versioned procedure learned or authored, promoted only after passing evaluation |
| Agent | A role with a contract that plans and calls tools and models |
| Model | An inference endpoint (hosted or local) |
| Integration | The whole arrangement of connector + permissions + lifecycle for one external system |

Lifecycle for each: discovery → installation → authentication → configuration → permissions → updates → compatibility check → audit → removal (removal revokes credentials).

### 8.5 Perception, device and robotics layering
Perception (voice, vision, gestures, sensors) produces **observations with source and timestamp**, never commands. Device control and robotics sit behind the permission layer: the **AI proposes**, a **deterministic controller executes within limits**, and an **independent safety mechanism** can stop everything without the AI's cooperation. Physical movement is the highest tier and is never enabled before a written safety case and a simulation pass (ROB-005).

## 9. The 14 master development parts

### 9.1 Part 1 — Foundation and existing-system audit (`FND`)

**Completion condition:** A stable, documented foundation with verified tests and no unresolved critical security issues.

**Entry criteria:** Repository access.
**Exit criteria:** All FND tasks Verified or explicitly accepted; CI blocks deploy on failing tests; vulnerability register has no open critical item.
**Deliverables:** Inventory, architecture/dependency maps, bug and vulnerability register, feature-status register, test baseline, performance and cost baseline, prioritized repair plan.
**Status mix:** 2 verified, 8 in progress, 1 broken, 2 not started, 1 blocked.

| Task | Feature | Status | Priority |
|---|---|---|---|
| FND-001 | Codebase audit | Verified | High |
| FND-002 | Architecture and dependency maps | In progress | High |
| FND-003 | Bug and vulnerability register | In progress | Critical |
| FND-004 | Feature-status register | In progress | High |
| FND-005 | CI gates deploy on tests | In progress | Critical |
| FND-006 | Portable test runner | Verified | High |
| FND-007 | Reproducible install (`npm ci`) | In progress | High |
| FND-008 | Safe deploy script | In progress | Critical |
| FND-009 | Dependency vulnerabilities | In progress | High |
| FND-010 | Performance and cost baseline | In progress | High |
| FND-011 | Client/server page pairs in sync | Broken | Critical |
| FND-012 | One-off scripts review | Not started | Low |
| FND-013 | Versioned database migrations | Not started | High |
| FND-014 | Production state verification | Blocked | High |

### 9.2 Part 2 — ZEARN interface and workspace redesign (`UI`)

**Completion condition:** Users can understand, create, inspect and manage projects without needing to understand the underlying engineering.

**Entry criteria:** FND-005 (CI gate) and FND-011 (client/server page pairs in sync), otherwise a deploy can overwrite the new UI.
**Exit criteria:** Browser end-to-end checks on real desktop and phone browsers; evidence ledger shows only reported states.
**Deliverables:** Workspace shell, simple/advanced modes, project workspace, preview, deliverable views, responsive layout, accessibility report.
**Status mix:** 1 verified, 9 in progress, 3 not started.

| Task | Feature | Status | Priority |
|---|---|---|---|
| UI-001 | Workspace shell | In progress | High |
| UI-002 | Simple and advanced modes | In progress | Medium |
| UI-003 | Conversations, projects, files, tasks organisation | In progress | High |
| UI-004 | Project file navigation | In progress | Medium |
| UI-005 | Live code preview and testing | In progress | High |
| UI-006 | Deliverable states: generated / running / tested / verified | In progress | High |
| UI-007 | ZIP export and reopen | Verified | Medium |
| UI-008 | Task progress, logs, agent activity | In progress | Medium |
| UI-009 | Responsive layout | In progress | High |
| UI-010 | Accessibility | In progress | Medium |
| UI-011 | Consolidate legacy pages and Command Center | Not started | Medium |
| UI-012 | Voice controls in the composer | Not started | Medium |
| UI-013 | Searchable tools and command palette | Not started | Low |

### 9.3 Part 3 — Generative coding and autonomous engineering (`ENG`)

**Completion condition:** ZEARN can take a project from requirements to a working, tested and deliverable application.

**Entry criteria:** FND-005; SEC-009 (isolation) before any new execution path.
**Exit criteria:** Benchmark of representative requests scored on required files, criteria, test/build status and preview; every supported project type has a run specification.
**Deliverables:** Project-type run specifications, generation benchmark, repair loop, Git integration, sandbox cost controls.
**Status mix:** 1 verified, 7 in progress, 6 not started.

| Task | Feature | Status | Priority |
|---|---|---|---|
| ENG-001 | Project generation pipeline | In progress | High |
| ENG-002 | Generation benchmark | Not started | High |
| ENG-003 | Isolated execution (E2B/Daytona) | In progress | High |
| ENG-004 | Local execution adapter | Not started | Medium |
| ENG-005 | Framework-aware run specifications | Not started | High |
| ENG-006 | Generated-test execution and storage | In progress | High |
| ENG-007 | Dependency management in sandbox | In progress | Medium |
| ENG-008 | File editing and refactoring | In progress | Medium |
| ENG-009 | Git and GitHub integration | Not started | Medium |
| ENG-010 | Debugging and repair loop | Not started | High |
| ENG-011 | Resume runs after restart | In progress | Medium |
| ENG-012 | Deployment of generated apps | Not started | Low |
| ENG-013 | Document requests routed correctly | Verified | Medium |
| ENG-014 | Acceptance report in every project | In progress | Medium |

### 9.4 Part 4 — Tool ecosystem and external software integration (`TOOL`)

**Completion condition:** ZEARN can use external applications and tools rather than being restricted to capabilities built directly into ZEARN.

**Entry criteria:** SEC-001 (central permission manager).
**Exit criteria:** One registry, one consent model, install/update/remove lifecycle tested for at least two integrations.
**Deliverables:** Taxonomy, registry, discovery, at least one real MCP client connection, VS Code and GitHub integrations.
**Status mix:** 3 verified, 2 in progress, 8 not started, 1 research.

| Task | Feature | Status | Priority |
|---|---|---|---|
| TOOL-001 | Unified tool registry | In progress | High |
| TOOL-002 | Taxonomy definitions | Not started | Medium |
| TOOL-003 | Discovery and capability detection | Not started | Medium |
| TOOL-004 | Owner-scoped tool gateway with approvals and audit | In progress | High |
| TOOL-005 | http_api path validation | Verified | Critical |
| TOOL-006 | Secret config fields hidden from listings | Verified | High |
| TOOL-007 | Tool-call validation and cap | Verified | High |
| TOOL-008 | Real MCP client | Not started | Medium |
| TOOL-009 | VS Code integration | Not started | Medium |
| TOOL-010 | GitHub integration | Not started | Medium |
| TOOL-011 | Browser and web-app tool | Not started | Medium |
| TOOL-012 | Adobe and creative tools | Research | Low |
| TOOL-013 | Business and productivity integrations | Not started | Low |
| TOOL-014 | Install, update, remove lifecycle | Not started | Medium |

### 9.5 Part 5 — Multi-agent intelligence and coordination (`AGT`)

**Completion condition:** ZEARN can coordinate complex work across specialist agents while maintaining one coherent project objective.

**Entry criteria:** LRN-005/006 (evaluation sets) so delegation can be compared with a single-agent baseline.
**Exit criteria:** Delegation beats the single-agent baseline on at least one benchmark, with recovery and human stop tested.
**Deliverables:** Executive agent, agent contracts, delegation rules, conflict resolution, verification agent.
**Status mix:** 7 in progress, 3 not started, 1 research.

| Task | Feature | Status | Priority |
|---|---|---|---|
| AGT-001 | Executive agent entry point | In progress | High |
| AGT-002 | Specialist contracts | Not started | Medium |
| AGT-003 | Routing accuracy evaluation | Not started | Medium |
| AGT-004 | Task decomposition and planning | In progress | Medium |
| AGT-005 | Delegation and collaboration | Not started | Medium |
| AGT-006 | Shared evidence context with boundaries | In progress | High |
| AGT-007 | Agent-to-agent communication | Research | Low |
| AGT-008 | Independent verification | In progress | High |
| AGT-009 | Failure recovery | In progress | Medium |
| AGT-010 | Persistent project memory lifecycle | In progress | Medium |
| AGT-011 | Progress reporting and human intervention | In progress | Medium |

### 9.6 Part 6 — Voice intelligence: repair and expansion (`VOI`)

**Completion condition:** Users can reliably communicate with ZEARN by voice and execute authorized commands.

**Entry criteria:** Real devices and browsers for testing.
**Exit criteria:** Test matrix passes on Chrome, Edge, Safari, Android and iOS; word error rate measured.
**Deliverables:** Voice test matrix, diagnostics page, streaming TTS, interruption, command routing with confirmation.
**Status mix:** 4 in progress, 5 not started, 2 research, 1 blocked.

| Task | Feature | Status | Priority |
|---|---|---|---|
| VOI-001 | Voice audit on real devices | Blocked | High |
| VOI-002 | Microphone permission and device selection | In progress | High |
| VOI-003 | Speech-to-text | In progress | High |
| VOI-004 | Text-to-speech | In progress | Medium |
| VOI-005 | Turn detection | Research | Medium |
| VOI-006 | Streaming voice responses | Not started | Medium |
| VOI-007 | Interruption and cancel | Not started | Medium |
| VOI-008 | Push-to-talk and hands-free | In progress | Medium |
| VOI-009 | Language and accent support | Research | Medium |
| VOI-010 | Voice command routing | Not started | Medium |
| VOI-011 | Confirmation for consequential voice actions | Not started | High |
| VOI-012 | Voice diagnostics and recovery | Not started | Low |

### 9.7 Part 7 — Gesture and body-language interaction (`GST`)

**Completion condition:** ZEARN can recognize approved gestures and use them as an additional interaction method.

**Entry criteria:** SEC-011 (camera indicator).
**Exit criteria:** False-activation rate measured; gestures only trigger reversible UI actions until approved otherwise.
**Deliverables:** Calibration flow, gesture-to-action map, indicator, privacy notice.
**Status mix:** 3 in progress, 5 not started.

| Task | Feature | Status | Priority |
|---|---|---|---|
| GST-001 | Hand tracking | In progress | Medium |
| GST-002 | Configurable gestures | In progress | Medium |
| GST-003 | Temporal tracking | Not started | Low |
| GST-004 | Calibration | Not started | Low |
| GST-005 | Gesture to command mapping | Not started | Low |
| GST-006 | Confidence and accidental-trigger guard | In progress | Medium |
| GST-007 | Camera-active indicator | Not started | High |
| GST-008 | Self-hosted model files | Not started | Low |

### 9.8 Part 8 — Computer, browser and phone control (`DEV`)

**Completion condition:** ZEARN can operate authorized devices and applications within clearly defined permission boundaries.

**Entry criteria:** SEC-001, SEC-005, SEC-007 complete.
**Exit criteria:** Companion pairs, previews every action, logs it, and stops on the emergency control.
**Deliverables:** Windows companion MVP, browser tool, action log, kill switch.
**Status mix:** 10 not started, 2 research.

| Task | Feature | Status | Priority |
|---|---|---|---|
| DEV-001 | Local companion app | Not started | Medium |
| DEV-002 | Authorized desktop control | Not started | Low |
| DEV-003 | Windows first | Not started | Low |
| DEV-004 | Browser navigation and interaction | Not started | Medium |
| DEV-005 | File and application access | Not started | Low |
| DEV-006 | Android | Research | Low |
| DEV-007 | iOS | Research | Low |
| DEV-008 | Device pairing | Not started | High |
| DEV-009 | Execution monitoring | Not started | Medium |
| DEV-010 | Emergency stop | Not started | High |
| DEV-011 | Action logs | Not started | High |
| DEV-012 | Approval for consequential actions | Not started | High |

### 9.9 Part 9 — Camera, sensors and environmental intelligence (`SNS`)

**Completion condition:** ZEARN can perceive its authorized environment, interpret sensor information and adapt its behaviour based on verified observations.

**Entry criteria:** SEC-011, privacy and retention policy approved.
**Exit criteria:** One sensor works end to end with replayable recordings before a second is added.
**Deliverables:** Sensor schema, one camera pipeline, replay harness, retention controls.
**Status mix:** 1 in progress, 5 not started, 2 research.

| Task | Feature | Status | Priority |
|---|---|---|---|
| SNS-001 | Sensor framework and schema | Not started | Low |
| SNS-002 | Webcams and still-image vision | In progress | Medium |
| SNS-003 | RTSP and ONVIF | Not started | Low |
| SNS-004 | Audio events | Not started | Low |
| SNS-005 | Motion and object detection | Research | Low |
| SNS-006 | Fusion, state estimation, anomaly, prediction | Research | Low |
| SNS-007 | Simulation and replay | Not started | Low |
| SNS-008 | Retention and privacy controls | Not started | High |

### 9.10 Part 10 — Fruit-fly brain and neuroscience research (`BIO`)

**Completion condition:** ZEARN has a research programme that tests biologically inspired approaches rather than merely copying biological diagrams.

**Entry criteria:** LRN-006 (frozen holdout) so a result can be compared with a baseline.
**Exit criteria:** At least one reproduced published result and one pre-registered comparison.
**Deliverables:** Reading notes, one reproduction, one pre-registered experiment.
**Status mix:** 4 research.

| Task | Feature | Status | Priority |
|---|---|---|---|
| BIO-001 | Reading programme | Research | Low |
| BIO-002 | Reproduce one published simulation | Research | Low |
| BIO-003 | Pre-registered engineering hypothesis | Research | Low |
| BIO-004 | Adopt only reproducible gains | Research | Low |

### 9.11 Part 11 — Robotics and embodied intelligence (`ROB`)

**Completion condition:** ZEARN can operate within simulated and eventually physical environments through safe, controlled feedback loops.

**Entry criteria:** SNS and DEV foundations; written safety case.
**Exit criteria:** Simulation passes before any hardware; physical emergency stop tested.
**Deliverables:** Simulator choice with comparison, world-state model, deterministic motor layer, safety case.
**Status mix:** 4 not started, 1 research.

| Task | Feature | Status | Priority |
|---|---|---|---|
| ROB-001 | Simulator choice | Research | Low |
| ROB-002 | World-state model and planning | Not started | Low |
| ROB-003 | Deterministic motor layer and independent safety | Not started | Low |
| ROB-004 | Adapters, fault detection, recovery | Not started | Low |
| ROB-005 | Safety case and hardware gate | Not started | Low |

### 9.12 Part 12 — Learning, memory and self-improvement (`LRN`)

**Completion condition:** ZEARN improves through measured, controlled learning rather than simply accumulating conversations or changing its own code without verification.

**Entry criteria:** A frozen holdout (exists).
**Exit criteria:** Every promoted change passes the holdout; rollback tested; no self-modification path without evaluation.
**Deliverables:** Evaluation sets, promotion gate, audit ledger, versioning, rollback, skill pipeline.
**Status mix:** 5 verified, 6 in progress, 4 not started, 2 research, 1 blocked.

| Task | Feature | Status | Priority |
|---|---|---|---|
| LRN-001 | Persistent memory | In progress | High |
| LRN-002 | Separate user, project and general knowledge | In progress | High |
| LRN-003 | Retrieval with source tracking | In progress | High |
| LRN-004 | Record outcomes and errors | In progress | Medium |
| LRN-005 | Development benchmark | Verified | Medium |
| LRN-006 | Frozen holdout | Verified | High |
| LRN-007 | Deterministic grounding check | Verified | High |
| LRN-008 | Promotion gate for machine-derived facts | Verified | High |
| LRN-009 | Hash-chained audit ledger | Verified | High |
| LRN-010 | Reusable skills from verified experience | Not started | Low |
| LRN-011 | Curated learning datasets | In progress | Medium |
| LRN-012 | Evaluate candidate model improvements | Not started | Medium |
| LRN-013 | Specialized training | Research | Low |
| LRN-014 | Versioning of models, prompts, skills | Not started | Medium |
| LRN-015 | Rollback on regression | Not started | Medium |
| LRN-016 | Block unverified self-modification | In progress | High |
| LRN-017 | Real-user question set (>=200) | Blocked | High |
| LRN-018 | Reduce no-evidence leakage | Research | Medium |

### 9.13 Part 13 — Security, permissions and governance (`SEC`)

**Completion condition:** ZEARN cannot exceed the permissions granted to it, and consequential actions are visible, controlled and auditable.

**Entry criteria:** Runs in every phase.
**Exit criteria:** Red-team set passes with zero unapproved tool calls; rate limits and WAF verified against real-user flows.
**Deliverables:** Permission manager, tier model, red-team suite, rate/WAF configuration, credential encryption, audit coverage.
**Status mix:** 1 verified, 11 in progress, 8 not started, 2 blocked.

| Task | Feature | Status | Priority |
|---|---|---|---|
| SEC-001 | Central permission manager | In progress | Critical |
| SEC-002 | Permission tiers | In progress | High |
| SEC-003 | Ask before restricted access | In progress | High |
| SEC-004 | Ask before send, publish, deploy, push | In progress | High |
| SEC-005 | Stronger confirmation for destructive or financial actions | Not started | High |
| SEC-006 | Permission revocation | In progress | Medium |
| SEC-007 | Secure device pairing | Not started | High |
| SEC-008 | Encrypt stored credentials at rest | In progress | High |
| SEC-009 | Isolate project execution | In progress | Critical |
| SEC-010 | Audit log coverage | In progress | High |
| SEC-011 | Camera and microphone activity indicators | Not started | High |
| SEC-012 | Prompt-injection defences | In progress | Critical |
| SEC-013 | Prompt-injection red-team set | Not started | High |
| SEC-014 | Cloudflare rate limits | Blocked | High |
| SEC-015 | Bot protection and OWASP WAF | Blocked | Medium |
| SEC-016 | False-positive testing | Not started | Medium |
| SEC-017 | Dependency scanning in CI | Not started | High |
| SEC-018 | Secret scanning | Not started | Medium |
| SEC-019 | Tenant isolation tests | In progress | High |
| SEC-020 | Credentialed http_api calls need approval | Verified | High |
| SEC-021 | Durable rate limiting | In progress | Medium |
| SEC-022 | MFA delivery | Not started | Medium |

### 9.14 Part 14 — Deployment, scalability and operational reliability (`OPS`)

**Completion condition:** ZEARN can operate reliably within the user's available hardware and budget while supporting future growth.

**Entry criteria:** FND-005.
**Exit criteria:** Restore drill passed; deployed SHA matches pushed SHA automatically; cost per turn recorded.
**Deliverables:** Backup/restore drill, deploy verification, rollback procedure, cost ledger, single install guide.
**Status mix:** 8 in progress, 3 not started, 1 blocked.

| Task | Feature | Status | Priority |
|---|---|---|---|
| OPS-001 | Provider health monitoring | In progress | High |
| OPS-002 | Readiness and failure detection | In progress | Medium |
| OPS-003 | Backup and restore drill | Blocked | High |
| OPS-004 | Deployment verification | In progress | High |
| OPS-005 | Rollback procedure | Not started | High |
| OPS-006 | Server-side usage analytics | In progress | Medium |
| OPS-007 | Per-turn cost ledger | Not started | High |
| OPS-008 | Local and cloud environments | In progress | Medium |
| OPS-009 | One installation and maintenance guide | In progress | Low |
| OPS-010 | Local model gateway end to end | In progress | Medium |
| OPS-011 | Structured logging | In progress | Medium |
| OPS-012 | Multi-instance safety | Not started | Medium |


## 10. Overall implementation sequence

Default order, **not a rigid waterfall**; independent tasks run in parallel once their dependencies are met. Security and governance run in every phase.

1. Foundation and audit (FND) · 2. Workspace redesign (UI) · 3. Generative coding engine (ENG) · 4. Tools and integrations (TOOL) · 5. Multi-agent intelligence (AGT) · 6. Voice and gestures (VOI, GST) · 7. Computer and phone control (DEV) · 8. Sensors and environmental learning (SNS) · 9. Fruit-fly and neuroscience experiments (BIO) · 10. Robotics (ROB) · 11. Continuous learning (LRN) · 12. Scale and operations (OPS) · **continuously:** SEC.

**Two deliberate deviations from the default** (reasons in the register):
- **LRN-005/006/007 (evaluation) and SEC-012/013 (injection defence) are pulled forward.** They already exist in part and everything later is compared against them.
- **VOI/GST can start in parallel with ENG**, because they use browser APIs and need only real-device testing, not the generation engine.

## 11. Dependency graph and critical path

**Critical path (blocks the most downstream work):** FND-005 (CI gate) → FND-011 (page pairs in sync) → UI-001/UI-009 (verified shell) → ENG-003/ENG-005 (sandbox and run specs) → ENG-006 (executed tests) → AGT-008 (verification) → AGT-005 (delegation). In parallel: SEC-001 → SEC-004 → TOOL/DEV; LRN-017 → LRN-018.

```mermaid
flowchart LR
  FND005[FND-005 CI gate] --> FND011[FND-011 page pairs]
  FND005 --> FND008[FND-008 safe deploy]
  FND011 --> UI001[UI-001 shell verified]
  FND005 --> ENG001[ENG-001 generation]
  SEC009[SEC-009 isolation] --> ENG003[ENG-003 sandbox run]
  ENG003 --> ENG005[ENG-005 run specs]
  ENG005 --> ENG006[ENG-006 executed tests]
  ENG006 --> AGT008[AGT-008 verification]
  AGT008 --> AGT005[AGT-005 delegation]
  SEC001[SEC-001 permission manager] --> SEC004[SEC-004 approval gate]
  SEC004 --> TOOL010[TOOL-010 GitHub]
  SEC004 --> DEV012[DEV-012 device approvals]
  SEC001 --> DEV001[DEV-001 companion]
  LRN017[LRN-017 real questions] --> LRN018[LRN-018 no-evidence leak]
  LRN006[LRN-006 frozen holdout] --> BIO003[BIO-003 pre-registered test]
  SNS008[SNS-008 privacy] --> SNS002[SNS-002 vision]
  DEV001 --> ROB005[ROB-005 safety case]
```

**Parallelizable now:** FND-005/008/009/013, LRN-017, SEC-008/013/017/018, VOI-001 (needs devices), OPS-003/005.
**Blocking dependencies (need you):** Cloudflare dashboard (SEC-014/015), database access (OPS-003), real devices (VOI-001), real questions (LRN-017), production access (FND-014).
**Optional future capabilities:** TOOL-012 (Adobe), DEV-006/007 (phones), SNS-003 (RTSP/ONVIF), SNS-006, all BIO and ROB.

## 12. Detailed task register

All 167 tasks, each with the 17 required fields, are in [`ZEARN_TASK_REGISTER.md`](ZEARN_TASK_REGISTER.md). IDs: FND, UI, ENG, TOOL, AGT, VOI, GST, DEV, SNS, BIO, ROB, LRN, SEC, OPS. Summary by phase:

| Part | Phase | Tasks | Verified | In progress | Broken | Not started | Research | Blocked |
|---|---|---|---|---|---|---|---|---|
| 1 | FND — Foundation and existing-system audit | 14 | 2 | 8 | 1 | 2 | 0 | 1 |
| 2 | UI — ZEARN interface and workspace redesign | 13 | 1 | 9 | 0 | 3 | 0 | 0 |
| 3 | ENG — Generative coding and autonomous engineering | 14 | 1 | 7 | 0 | 6 | 0 | 0 |
| 4 | TOOL — Tool ecosystem and external software integration | 14 | 3 | 2 | 0 | 8 | 1 | 0 |
| 5 | AGT — Multi-agent intelligence and coordination | 11 | 0 | 7 | 0 | 3 | 1 | 0 |
| 6 | VOI — Voice intelligence: repair and expansion | 12 | 0 | 4 | 0 | 5 | 2 | 1 |
| 7 | GST — Gesture and body-language interaction | 8 | 0 | 3 | 0 | 5 | 0 | 0 |
| 8 | DEV — Computer, browser and phone control | 12 | 0 | 0 | 0 | 10 | 2 | 0 |
| 9 | SNS — Camera, sensors and environmental intelligence | 8 | 0 | 1 | 0 | 5 | 2 | 0 |
| 10 | BIO — Fruit-fly brain and neuroscience research | 4 | 0 | 0 | 0 | 0 | 4 | 0 |
| 11 | ROB — Robotics and embodied intelligence | 5 | 0 | 0 | 0 | 4 | 1 | 0 |
| 12 | LRN — Learning, memory and self-improvement | 18 | 5 | 6 | 0 | 4 | 2 | 1 |
| 13 | SEC — Security, permissions and governance | 22 | 1 | 11 | 0 | 8 | 0 | 2 |
| 14 | OPS — Deployment, scalability and operational reliability | 12 | 0 | 8 | 0 | 3 | 0 | 1 |
| | **Total** | **167** | **13** | **66** | **1** | **66** | **15** | **6** |

## 13. Testing and verification strategy

| Level | What it proves | Exists today | Gap |
|---|---|---|---|
| Unit | pure logic (budget, ranking, validators, ledger) | Yes, 436 + 182 tests | — |
| Integration / API | routes with a real Postgres | Partial; CI-style run [V-now] | Route-wide inventory (SEC-019) |
| Database and migration | schema applies from scratch and from old | Schema applies [V-now] | Versioned migrations (FND-013) |
| Authentication and authorization | owner scoping | Yes [V-prior] | Adversarial cross-account (SEC-019, LRN-001) |
| Frontend component / end-to-end | UI behaviour | Headless Chrome vs mock API (main) | Real login, real phones (UI-001/009) |
| Agent workflow | planning and delegation | None | AGT-003/005/008 |
| Tool execution | gateway and approvals | Unit; no E2E | TOOL-004 |
| Project generation / preview / runtime | generated apps work | Static + mocked sandbox | ENG-002/003/005/006 |
| Security | injection, SSRF, secrets | Path/secret/call tests | SEC-013, SEC-017 |
| Performance and cost | latency, tokens | Baseline endpoint only | OPS-007 |
| Voice | STT/TTS/turns | None | VOI-001..012 |
| Computer-use | actions within scope | None | DEV-* |
| Sensor / simulation / robotics | perception, safety | None | SNS-*, ROB-* |
| Regression | no loss of quality | Dev benchmark + frozen holdout | Enforce floor in CI (LRN-012) |

**Rule:** a successful build is not proof a feature works. Every task names its test, expected input and output, environment, pass/fail condition, required evidence and recovery procedure (register). Skipped tests are reported as skipped, never as passing.

## 14. Security, permissions and governance

### 14.1 Permission model

| Permission | Tier | Approval | Notes |
|---|---|---|---|
| Read files (project, own) | 1 read-only | none | owner-scoped |
| Read private data | 1–2 | first use | per source |
| Write files | 2 reversible | per project, undoable | |
| Execute commands | 2 | sandbox only | no host execution (SEC-009) |
| Install packages | 2 | sandbox only | audit on install |
| Access networks | 2 | allowlist | SSRF-safe URL building |
| Connect applications | 2 | explicit consent | credentials encrypted (SEC-008) |
| Use camera / microphone | 2 | browser prompt + visible indicator | SEC-011 |
| Change databases | 3 high-impact | per action | |
| Send messages / publish content | 3 | per action | |
| Push code | 3 | per action; never to main | |
| Deploy applications | 3 | per action + rollback ready | |
| Control devices | 3 | per action + kill switch | DEV |
| Financial operations | 3 | typed confirmation | SEC-005 |
| Physical robot movement | 3 (highest) | independent safety layer | ROB |

A prompt, web page, plugin, voice command or gesture **never** silently grants permission. Permissions have scope, expiry, revocation, and an emergency stop for anything that acts outside the server.

### 14.2 Security verification

Authentication and session security [V-prior]; least privilege (SEC-001/002); secrets (SEC-008/018); isolation and sandboxing (SEC-009); dependency scanning (FND-009, SEC-017); prompt-injection defences (SEC-012/013); audit logging (SEC-010); integration authentication (TOOL-004/014); Cloudflare rate limiting, bot protection, OWASP WAF and false-positive testing (SEC-014/015/016, **Blocked on dashboard access**); usage quotas and model budgets (OPS-007); resource limits (ENG-005); provider fallback policy (OPS-001).

### 14.3 Security findings now

- Closed on main: prompt truncation of memory (F-01), broken ranking query (F-02), prompt text in the fact store (F-04), unused router import (F-06), `http_api` host escape and credentialed GET risk (F-07), deploy without tests and `git add -A` (F-10), Chrome discovery (F-11).
- Closed on the branch: secret fields in tool listings now derived from the registry; tool-call flood capped.
- **Open:** credential encryption is built and verified but not switched on until you set `ZEARN_SECRET_KEY` (SEC-008); 8 dependency findings, 4 high, need major upgrades or `e2b` bump (FND-009); no injection red-team (SEC-013); rate limiter resets on restart (SEC-021); Cloudflare rules unset (SEC-014/015); MFA returns 501 (SEC-022); public self-registration is open (limited by an in-process limiter).

## 15. Deployment, infrastructure and cost strategy

**Hosting:** Cloudflare Pages (client), Render (API), PostgreSQL (Supabase or Render, to be confirmed in FND-014), GitHub Actions (CI). Optional: E2B/Daytona sandboxes, local Ollama gateway.

| Cost area | Model | Control |
|---|---|---|
| Hosting | monthly plan | Right-size after OPS-007 data |
| AI providers | per token; free tiers with limits | Per-provider budget, fallback order, cheapest-capable model per task |
| Sandboxes | per minute | Per-run budget and hard timeout before any live run (ENG-003) |
| Local models | RAM/disk | Check free RAM before loading; do not load large models on a low-memory PC |
| Embeddings/rerankers | compute or API | Measure benefit on the frozen holdout before enabling (LRN-018) |
| Cloudflare WAF/bot | plan-dependent | Start with free managed rules in log-only mode |

**Rules:** no paid service is mandatory when a free or local option meets the need; no spend, large download or production change without the owner's approval; every deploy has a rollback (OPS-005); backups are real only after a restore drill (OPS-003). Prices are not quoted here because they change and I did not check them this session.

## 16. Progress tracking system

### 16.1 Overall status
167 tasks: **13** Verified, **66** In progress, **1** Broken, **66** Not started, **15** Research, **6** Blocked.

```mermaid
pie showData title Task status (167 tasks)
  "Verified" : 13
  "In progress" : 66
  "Broken" : 1
  "Not started" : 66
  "Research" : 15
  "Blocked" : 6
```

### 16.2 Phase-by-phase
| Part | Phase | Tasks | Verified | In progress | Broken | Not started | Research | Blocked |
|---|---|---|---|---|---|---|---|---|
| 1 | FND — Foundation and existing-system audit | 14 | 2 | 8 | 1 | 2 | 0 | 1 |
| 2 | UI — ZEARN interface and workspace redesign | 13 | 1 | 9 | 0 | 3 | 0 | 0 |
| 3 | ENG — Generative coding and autonomous engineering | 14 | 1 | 7 | 0 | 6 | 0 | 0 |
| 4 | TOOL — Tool ecosystem and external software integration | 14 | 3 | 2 | 0 | 8 | 1 | 0 |
| 5 | AGT — Multi-agent intelligence and coordination | 11 | 0 | 7 | 0 | 3 | 1 | 0 |
| 6 | VOI — Voice intelligence: repair and expansion | 12 | 0 | 4 | 0 | 5 | 2 | 1 |
| 7 | GST — Gesture and body-language interaction | 8 | 0 | 3 | 0 | 5 | 0 | 0 |
| 8 | DEV — Computer, browser and phone control | 12 | 0 | 0 | 0 | 10 | 2 | 0 |
| 9 | SNS — Camera, sensors and environmental intelligence | 8 | 0 | 1 | 0 | 5 | 2 | 0 |
| 10 | BIO — Fruit-fly brain and neuroscience research | 4 | 0 | 0 | 0 | 0 | 4 | 0 |
| 11 | ROB — Robotics and embodied intelligence | 5 | 0 | 0 | 0 | 4 | 1 | 0 |
| 12 | LRN — Learning, memory and self-improvement | 18 | 5 | 6 | 0 | 4 | 2 | 1 |
| 13 | SEC — Security, permissions and governance | 22 | 1 | 11 | 0 | 8 | 0 | 2 |
| 14 | OPS — Deployment, scalability and operational reliability | 12 | 0 | 8 | 0 | 3 | 0 | 1 |
| | **Total** | **167** | **13** | **66** | **1** | **66** | **15** | **6** |

### 16.3 Blocked tasks
- **FND-014** Production state verification — No access to Render, Cloudflare, GitHub Actions or the production DB in any session so far.
- **VOI-001** Voice audit on real devices — No voice test exists [None]. Needs physical devices.
- **LRN-017** Real-user question set (>=200) — Needs your questions; not obtainable from the repo.
- **SEC-014** Cloudflare rate limits — Cannot access Cloudflare. App has an in-process limiter (login 8/10 min/IP; resets on restart, per instance) [Code].
- **SEC-015** Bot protection and OWASP WAF — Same.
- **OPS-003** Backup and restore drill — No DB access.

### 16.4 Broken functionality
- **FND-011** Client/server page pairs in sync — [V-now] `cmp` on the 11 pairs fix.cjs copies: 3 identical (index, mcp-panel, zearn-living), 8 differ: admin (server 14.9 KB vs client 24.3 KB), vision-panel (35.1 vs 53.4 KB), zearn-home, command-center, network, notebook, zearn-console, zearn-monitor. In admin and vision-panel the client copy is much larger, so a deploy would replace it with the smaller server copy. index.html was fixed and is test-guarded on main c8fc950. [V-now] added `npm run pages:check` (read-only report), pagePairs.js with 6 tests, and a warning in fix.cjs before it overwrites a client page that is >5% larger. The reconciliation itself still needs the owner to decide which copy is newer for each pair.

### 16.5 Pending research
- **TOOL-012** Adobe and creative tools
- **AGT-007** Agent-to-agent communication
- **VOI-005** Turn detection
- **VOI-009** Language and accent support
- **DEV-006** Android
- **DEV-007** iOS
- **SNS-005** Motion and object detection
- **SNS-006** Fusion, state estimation, anomaly, prediction
- **BIO-001** Reading programme
- **BIO-002** Reproduce one published simulation
- **BIO-003** Pre-registered engineering hypothesis
- **BIO-004** Adopt only reproducible gains
- **ROB-001** Simulator choice
- **LRN-013** Specialized training
- **LRN-018** Reduce no-evidence leakage

### 16.6 Critical dependencies
FND-005 → FND-011 → UI-001; SEC-001 → SEC-004 → TOOL/DEV; SEC-009 → ENG-003; LRN-017 → LRN-018; owner access → SEC-014, OPS-003, FND-014.

### 16.7 Test results (latest)
- `[V-now]` `npm test`: **436 pass, 0 fail, 1 skipped** (browser test needs Chrome). `npm run test:core`: **182 pass**. Both on Node 22 against PostgreSQL 16 with the CI environment variables and schema.
- `[V-now]` Retrieval on the real corpus (author-written questions, vector search off): dev recall@6 0.90 / MRR 0.71; held-out recall@6 0.86 / MRR 0.69; 6 of 12 no-evidence questions still return facts; mean 78–94 ms.
- On main (from commit messages, not re-run): headless Chrome 61/61 desktop and 58/58 mobile checks on a mock API.
- Not run: Windows, Node 20, GitHub Actions, the client build, any live provider.

### 16.8 Cost and resource estimates
See section 15. Effort per task is in the register (S/M/L/XL).

### 16.9 Recent verified changes
- **2026-10-30** (main `1d37848`): evidence workspace with admission under a budget, grounding check, frozen holdout, promotion gate, hash-chained audit ledger.
- **2026-10-30** (main `6eb9fcd`): one prompt budget for the whole turn; Postgres ranking query fixed (`ts_rank_cd` in a subquery); persona/prompt text filtered out of the fact store; `http_api` paths validated and credentialed tools gated on untrusted turns; deploy job gated on tests and client build; Chrome discovery on any platform.
- **2026-10-30** (main `c8fc950`): workspace shell redesign, evidence ledger that records only reported states, document-request routing fix, `server/index.html` pair realigned (F-12).
- **2026-10-30/31** (branch `claude/build-part1`): wider gated retrieval pool; MCP secret-field hiding derived from the registry; tool-call validation and cap; safe deploy script; turn baseline endpoint; portable test runner; non-breaking dependency fixes (12 → 8 findings, 0 critical); merge with main resolved.

### 16.10 Next recommended tasks
1. **FND-005** — CI gates deploy on tests (In progress). Resolve PR conflicts, watch first run, fix whatever fails. Duplicate "Unit Tests" step removed in this commit.
2. **FND-011** — Client/server page pairs in sync (Broken). Run `npm run pages:check`; for each differing pair decide which copy is newer (admin.html and vision-panel.html first), copy it to both places, then re-run until clean.
3. **FND-008** — Safe deploy script (In progress). Keep the branch version when merging.
4. **LRN-017** — Real-user question set (>=200) (Blocked). Collect, label, split into dev and frozen.
5. **SEC-013** — Prompt-injection red-team set (Not started). Fixtures and a runner.
6. **SEC-008** — Encrypt stored credentials at rest (In progress). Owner sets ZEARN_SECRET_KEY (64 random hex chars) on Render; later add key rotation.
7. **FND-009** — Dependency vulnerabilities (In progress). Upgrade one package per PR with tests; accept in writing what is not exploitable.
8. **ENG-002** — Generation benchmark (Not started). Write 3 requests, scorer, record results honestly.
9. **VOI-001** — Voice audit on real devices (Blocked). Owner runs a checklist; record results.
10. **SEC-014** — Cloudflare rate limits (Blocked). Owner sets rules; log-only first.

**Update rule:** change a status only with new evidence, record the evidence in the log, keep the task ID, and never edit past log entries.

## 17. Release gates and completion definitions

A phase is **complete** only when all of these hold:

1. Implementation finished. 2. Required tests pass (skips reported). 3. Security checks pass. 4. Dependencies documented. 5. Acceptance criteria met. 6. Evidence recorded in the log. 7. Known limitations written down. 8. Rollback understood and, for risky changes, rehearsed.

**Gate per phase:** each phase's exit criteria (section 9) must hold in addition. A merge to `main` is a production deploy, so it is the owner's decision.

## 18. Risks, assumptions and unresolved questions

**Risks**
| Risk | Why it matters | Mitigation |
|---|---|---|
| A deploy overwrites a newer client page with a stale server copy | Hidden UI regression | FND-011 |
| CI has never been observed running | "Tests gate deploy" is unproven | FND-005 |
| Retrieval quality is measured on author-written questions | Numbers may not match real users | LRN-017 |
| Credentials stored as plain JSON until the key is set | A database leak exposes integrations | SEC-008 (set ZEARN_SECRET_KEY) |
| Prompt injection through web or file content | Could drive tools | SEC-012/013 |
| Single-instance state | Breaks when scaled | OPS-012 |
| Scope creep into robotics and neuroscience | Large safety and cost surface, no measured need | Gated by exit criteria |

**Assumptions:** Node 20 in CI; Windows is the owner's main machine; Render and Cloudflare Pages remain the hosts; the owner approves merges.

**Unresolved questions for the owner**
1. Which database hosts production (Supabase or Render Postgres)? (FND-014)
2. Should the eight stale legacy page pairs be consolidated or retired? (FND-011, UI-011)
3. Do you want the tool gateway renamed, or a real MCP client added? (TOOL-008)
4. Which 30–50 questions do your users actually ask? (LRN-017)
5. What monthly spend ceiling applies to models and sandboxes? (OPS-007)

## 19. Next implementation actions

1. **FND-005** — CI gates deploy on tests (In progress). Resolve PR conflicts, watch first run, fix whatever fails. Duplicate "Unit Tests" step removed in this commit.
2. **FND-011** — Client/server page pairs in sync (Broken). Run `npm run pages:check`; for each differing pair decide which copy is newer (admin.html and vision-panel.html first), copy it to both places, then re-run until clean.
3. **FND-008** — Safe deploy script (In progress). Keep the branch version when merging.
4. **LRN-017** — Real-user question set (>=200) (Blocked). Collect, label, split into dev and frozen.
5. **SEC-013** — Prompt-injection red-team set (Not started). Fixtures and a runner.
6. **SEC-008** — Encrypt stored credentials at rest (In progress). Owner sets ZEARN_SECRET_KEY (64 random hex chars) on Render; later add key rotation.
7. **FND-009** — Dependency vulnerabilities (In progress). Upgrade one package per PR with tests; accept in writing what is not exploitable.
8. **ENG-002** — Generation benchmark (Not started). Write 3 requests, scorer, record results honestly.
9. **VOI-001** — Voice audit on real devices (Blocked). Owner runs a checklist; record results.
10. **SEC-014** — Cloudflare rate limits (Blocked). Owner sets rules; log-only first.

## 20. Technical references and research sources

The verified Phase 0 candidate map, checkout architecture review, license/activity notes, acquisition manifest, integration boundaries and shortlist are maintained in [`ZEARN_OPEN_SOURCE_TECHNOLOGY_MAP.md`](../research/ZEARN_OPEN_SOURCE_TECHNOLOGY_MAP.md) and [`ZEARN_UPSTREAM_RESEARCH_MANIFEST.json`](../research/ZEARN_UPSTREAM_RESEARCH_MANIFEST.json). These are source-level engineering reviews, not full security/legal audits.

**Repository documents (read for this blueprint):** `ZEARN_SYSTEM_AUDIT.md`; `ZEARN_ROADMAP.md`; `docs/audit/ZEARN_CAPABILITY_MATRIX.md`, `ZEARN_CURRENT_ARCHITECTURE.md`, `ZEARN_FAILURES_AND_BASELINE.md`, `ZEARN_EXAMINATION_2026-10-29.md`; `docs/architecture/*`; `docs/design/ZEARN_WORKSPACE_UX_REDESIGN.md`; `docs/roadmap/ZEARN_CAPABILITY_STRENGTHENING_PLAN.md`; `docs/ZEARN_*.md`.

**External pointers (names only; I did not fetch or verify these pages in this session, so check before relying on them):** OWASP Top 10 for LLM Applications; OWASP Top 10 (web); Google MediaPipe Tasks (hand/gesture); W3C Web Speech API; ONVIF specifications; FlyWire connectome project; NeuroMechFly and FlyBody simulation projects; Model Context Protocol specification.

Research claims in the ZCDA memo shared earlier remain **unverified**. Nothing in Parts 10–11 relies on them.

## Simulation and experimentation engine

The cross-cutting simulation capability is specified in [`ZEARN_SIMULATION_ENGINE.md`](../architecture/ZEARN_SIMULATION_ENGINE.md) and tracked in [`ZEARN_TASK_REGISTER.md`](ZEARN_TASK_REGISTER.md), section 20. A first bounded marketplace operations model and owner-scoped API are implemented; the general experiment orchestration is still incomplete. Sensor replay and robotics simulation remain specialized tracks that can adopt shared experiment contracts; they do not define the general engine.
