# ZEARN Coding Workspace Architecture

**Date:** 2026-10-31
**Status:** target design with an honest current-state column.
**Companion documents:** `ZEARN_RESPONSIVE_AND_CODING_AUDIT.md`, `ZEARN_IMPLEMENTATION_ROADMAP.md`, `ZEARN_CODING_CAPABILITY_TEST_REPORT.md`.
**Rule applied throughout:** a component is described as **PRESENT** only where the code exists today; anything else is labelled **PLANNED** and names the gate it must pass.

## 1. Current system (verified)

```
Browser (client/index.html — single-file legacy SPA)
  ├─ inline <style>  (design tokens, responsive shell)
  ├─ inline <script> (router #/view?project&conversation&pane&file, screens, panes)
  └─ fetch → same-origin /api/*        Cloudflare Pages serves the static client
                    │
                    ▼
Express 4 (server/index.js, ESM, Node 20)
  ├─ auth / identity            auth.js, authUtils.js, conversationIdentity
  ├─ conversations + memory     conversationHistory.js, memorySystem.js, chatTurnStore.js
  ├─ agents / orchestration     orchestrator.js, agentRouter.js, docAgent.js
  ├─ retrieval / grounding      knowledgeLoader.js, grounding.js, factSafety.js
  ├─ models                     modelRegistry.js, aiProviders.js, modelRouter.js
  ├─ tooling                    tools registry, mcpGateway.js
  └─ projects
       ├─ projectStore.js          projects table (owner-scoped)
       ├─ taskStore.js             project task rows
       ├─ projectRunStore.js       project runs + checkpoints + version column
       ├─ run routes               projectRunRoutes.js (cancel/pause/resume/retry)
       ├─ runtime                  projectRuntimeSelector.js → e2bProjectRuntime.js | daytonaProjectRuntime.js
       ├─ preview (static)         projectPreview.js (in-RAM, 50 files / 3 MiB / 1 h TTL)
       ├─ preview (interactive)    e2bProjectPreview.js (Vite only, template-bound)
       ├─ source reader            projectSourceRoutes.js (latest saved ZIP)
       └─ builder                  projectBuilder.js (normalize, manifest, acceptance, ZIP)
                    │
                    ▼
PostgreSQL (Neon) — projects, tasks, runs, artifacts, conversations, memory
```

**What the workspace can do today**

- Generate a project as a set of files, validate them, scan them for secrets, write an acceptance report, package a ZIP, and serve a static preview for dependency-free sites. **[CODE]**
- List and read the latest saved source ZIP for a project (`GET /api/projects/:projectId/source`), owner-scoped. **[CODE]**
- Run an allow-listed check in an isolated provider (`npm test`, `npm run build`, `npm run lint`, `python -m unittest`) **only** when execution is explicitly enabled, a positive budget is declared and concurrency allows. **[CODE]**
- Record run lifecycle with statuses `queued / running / paused / blocked / completed / failed / cancelled`, a version column for optimistic concurrency, and a checkpoint object. **[CODE]**
- Start a Vite interactive preview in the E2B template when configured; otherwise report it as unavailable. **[CODE]**

**What it cannot do today (by design or omission)**

- Edit an existing project file: there is no file-write, rename, delete or revision endpoint. The audit records this as R-series findings. **[CODE]**
- Run arbitrary project scripts: the runner accepts a fixed allow-list, not the project's own scripts. **[CODE]**
- Preview anything other than a static site or a Vite app. Next/Node/Python are detected for labelling, not served. **[CODE]**
- Show per-response token cost: usage records exist only where the provider reports them, and the Models screen is provider-level. **[CODE]**

## 2. Target workspace

One workspace, six cooperating surfaces, each with its own data source. Nothing here duplicates an existing surface; the shell, run store and preview machinery are extended, not replaced.

```
┌───────────────────────────── workspace ─────────────────────────────┐
│ Conversation │ Explorer │ Editor │ Preview │ Terminal │ Build logs  │
│   (memory)   │  (files) │ (text) │ (iframe)│ (stream) │  (stream)   │
└─────────────────────────────────────────────────────────────────────┘
        │            │         │         │          │            │
        ▼            ▼         ▼         ▼          ▼            ▼
  conversations  project_files  revisions  preview sessions  runs  run events
        └──────────────┴─────── PostgreSQL ────────┴────────────┘
                                   │
                          isolated runtime (E2B/Daytona)
```

### 2.1 File store (PLANNED — Phase 2)

| Table | Columns (proposed) | Notes |
|---|---|---|
| `project_files` | `id`, `project_id`, `owner_key`, `path`, `content`, `bytes`, `updated_at`, `revision` | Unique `(project_id, path)`. `owner_key` duplicated deliberately so every query can scope without a join; tests must prove cross-owner reads fail. |
| `project_file_revisions` | `id`, `project_file_id`, `revision`, `content`, `created_at`, `author` | Append-only; retention cap per file (e.g. 50) so storage stays bounded. |
| `project_file_events` | `id`, `project_id`, `owner_key`, `action`, `path`, `created_at` | Feeds the audit trail required by Part 10. |

Limits: text only, UTF-8, per-file ceiling (proposal 256 KiB), per-project ceiling (proposal 8 MiB), path validation identical to `normalizeProjectPath` in `server/projectBuilder.js` (no absolute paths, no `..`, no NUL). Binary assets stay in the artifact store, not the editor.

### 2.2 File API (PLANNED — Phase 2)

```
GET    /api/projects/:id/files                 → paths + sizes + revisions
GET    /api/projects/:id/files/*path           → content + revision
POST   /api/projects/:id/files                 → create {path, content}
PUT    /api/projects/:id/files/*path           → update {content, expectedRevision}
POST   /api/projects/:id/files/*path/rename    → {to}
DELETE /api/projects/:id/files/*path?confirm=  → requires explicit confirmation
POST   /api/projects/:id/files/*path/restore   → {revision}
GET    /api/projects/:id/files/search?q=       → path + line matches
```

Every handler: `resolveConversationIdentity`, owner check via `projectStore.getProject`, path validation before any I/O, size validation before insert, optimistic concurrency on `expectedRevision`, and a persisted event. No endpoint writes to the filesystem; content lives in PostgreSQL so Render's ephemeral disk is irrelevant.

### 2.3 Editor (PLANNED — Phase 2)

Textarea-based with a highlighting overlay is the lowest-risk option in a no-build client; CodeMirror/Monaco would add a build step and weight the phone bundle. Decisions:

- Line-number gutter and error markers from the validator response.
- Search/replace within the open file; project-wide search via the search endpoint.
- Dirty indicator; save shortcut; restore from revision list.
- Mobile: full-height editor, keyboard-aware shell (`--app-h` from Phase 1), no horizontal page overflow — long lines scroll inside the editor.
- Never silently reformat or lose content: a failed save keeps the buffer and shows the server error.

### 2.4 Execution (PLANNED — Phase 3)

The existing run pipeline is extended, not replaced:

1. Detect the stack from files (`detectProjectStack` already exists).
2. Read `package.json` scripts; show them; run only those the user or the plan selects.
3. Create an isolated environment (existing E2B/Daytona adapter path), upload files, install with `--ignore-scripts` and a lockfile when present.
4. Stream stdout/stderr into run events; record exit codes; enforce wall-clock, output-size, concurrency and budget ceilings.
5. Terminate on cancel; clean up on TTL; never execute generated code in the Express process.

Gate still closed: `ZEARN_PROJECT_EXECUTION_ENABLED` must be set by the owner together with a budget and concurrency limit. ZEARN does not auto-start a paid sandbox.

### 2.5 Preview (PLANNED — Phase 3)

- Static path stays as-is: in-RAM, 50 files / 3 MiB, CSP sandbox, no connect-src.
- Interactive path generalises the Vite-only adapter: entry detection, port discovery, readiness probe, TTL, per-owner concurrency.
- Views: Preview / Source / Files / Terminal / Build logs / History; device frames; open in a new tab; refresh only after readiness.
- Honest states: `not previewable (reason)`, `starting`, `ready`, `failed (stderr tail)`.
- Isolation: previews never receive server secrets, database URLs or internal hostnames; the URL grants access to one app instance only.

### 2.6 Autonomous engineering (PLANNED — Phase 4)

Persisted stages, each a checkpoint on the existing run row:

```
UNDERSTAND → PLAN → INSPECT → IMPLEMENT → EXECUTE → TEST → DEBUG → VERIFY → PACKAGE
```

- A stage advances only when its artifact exists (plan text, file diff, run id, test output, verification record).
- `VERIFIED` requires an executed check that passed; model self-report is never verification.
- Failure loop: real stderr → targeted patch against the current file set → re-run the failed check → re-run regression checks.
- Progress surface reads checkpoints; it cannot invent a percentage.

### 2.7 Project delivery (PLANNED — Phase 5)

- Overview from stored metadata plus last run/preview status.
- ZIP assembled from `project_files` (plus binary artifacts), with README, `package.json`, `.env.example` containing names but no values, and setup/test/deploy instructions.
- Reopen restores files and revisions; import accepts a ZIP through the existing archive extractor with the same path validation.

## 3. Security boundaries

| Boundary | Rule | Current |
|---|---|---|
| Identity | Every project route resolves a verified conversation owner; `ownerKey` is never taken from the body | PRESENT |
| Ownership | Reads and writes filter by `(owner_key, project_id)`; cross-owner returns 404, not 403, to avoid existence leaks | PRESENT for reads; PLANNED for writes |
| Filesystem | Generated content is data, not executables; path validation before storage; no shell interpolation of paths | PRESENT for builder/preview |
| Terminal | Allow-listed commands only today; Phase 3 runs project scripts only inside the isolated provider, with limits and no host mounts | PARTIAL |
| Preview | Sandboxed CSP; no internal services; no secrets; bounded file count/size | PRESENT |
| Secrets | Generated files are scanned before export/hosting; `.env.example` never carries values | PRESENT |
| Model/tool permissions | No autonomous change to security settings, permissions, secrets or spending; approvals required for external/financial/public actions | PRESENT at prompt/policy layer |
| Audit | File and terminal actions must be persisted; the audit-log schema conflict (F-14) blocks this today | BLOCKED |
| Rate/resource limits | Preview TTL and per-owner caps exist; run concurrency exists; file API needs its own quota | PARTIAL |

**No generated code runs in the main backend at any phase.** This is a release gate, not an aspiration.

## 4. Data-flow contracts

**Save a file**

```
editor buffer → PUT files/path {content, expectedRevision}
  → identity → ownership → path/size validation → revision compare-and-swap
  → append revision → update file → event
  → 200 {revision} | 409 {currentRevision} | 413 | 422
```

**Run a check**

```
POST runs {action: 'test'|'build'} → run row (queued)
  → executor: isolated env → install (--ignore-scripts) → command
  → events (stdout/stderr/exit) → run row (completed|failed)
  → preview readiness probe (if requested)
```

**Generate a targeted change**

```
plan → INSPECT (current files) → IMPLEMENT (patch only touched paths)
  → validate → EXECUTE → TEST → DEBUG → VERIFY → PACKAGE
```

`IMPLEMENT` receives the current file set and must return paths it changed; the server rejects writes outside that set unless the plan named them. Untouched files stay byte-identical, which is the Test B acceptance criterion.

## 5. Component status summary

| Component | Status |
|---|---|
| Responsive shell (Phase 1) | PRESENT, layout gate measured |
| Conversation surface | PRESENT |
| File store + API | PLANNED (Phase 2, schema approval required) |
| Editor | PLANNED (Phase 2) |
| Explorer / project drawer | PARTIAL (sidebar lists projects; no file tree) |
| Terminal UI | PLANNED (run log view exists in Progress pane) |
| Isolated execution | PARTIAL (allow-list, gated off by default) |
| Static preview | PRESENT |
| Interactive preview | PARTIAL (Vite only, gated) |
| Autonomous stages | PLANNED (run checkpoints provide the substrate) |
| Export/ZIP | PRESENT (builder), extendable to file store |
| Model display/routing | PARTIAL (providers visible; per-response model record exists in runs) |
| Audit trail | BLOCKED (F-14) |

## 6. Deliberate non-decisions

- **No second frontend framework.** The client stays a single HTML document; the editor and terminal are additions to it. A React rewrite would invalidate the existing tests and deploy copy invariant without adding capability.
- **No host-side code execution**, even for convenience, even in development.
- **No new paid dependency** in Phases 0–2. Sandbox cost begins only in Phase 3, on the owner's explicit authorization.
- **No silent fallback** between providers; the routing record is shown.
