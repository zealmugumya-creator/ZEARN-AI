# ZEARN — Task Register

**Document:** `docs/blueprint/ZEARN_TASK_REGISTER.md` · **Companion of:** [`ZEARN_MASTER_DEVELOPMENT_BLUEPRINT.md`](ZEARN_MASTER_DEVELOPMENT_BLUEPRINT.md) · **Date:** 2026-10-31 · **Basis:** origin/main c8fc950 merged into branch claude/build-part1 (merge commit 4a2c2e5) plus this commit

This register is generated from one data file, so the blueprint's summary tables and these cards cannot disagree. It holds **167 tasks** across 14 phases. Task IDs are stable: when a description changes, the ID stays.

## How to read a card

Each card carries the 17 required fields. Four fields are shared by every task in a phase and are stated once under the phase heading instead of being repeated: **Permissions**, **Cost/resources** (unless a task states an extra), **Rollback**, and the default **Evidence** rule. Where a task has no evidence yet, **Evidence** says so.

**Evidence tags:** `[V-now]` I ran it in the 2026-10-30/31 sessions · `[V-prior]` recorded by an earlier audit in this repo and not re-run · `[Code]` I read the code but did not run it · `[None]` I searched and found nothing (a search can miss things, so "Not started" means "not found").
**Effort** is a rough estimate, not a promise: S ≤ 1 day, M 2–5 days, L 1–3 weeks, XL more than 3 weeks.
**Statuses:** Verified · In progress · Broken · Not started · Research · Blocked. "Verified" requires a test or direct observation. Code existing is not enough.
Filenames starting with `proposed:` do not exist yet.

## Status totals

| Status | Tasks |
|---|---|
| Verified | 13 |
| In progress | 67 |
| Broken | 0 |
| Not started | 66 |
| Research | 15 |
| Blocked | 6 |
| **Total** | **167** |


---

## FND — Part 1: Foundation and existing-system audit

**Completion condition:** A stable, documented foundation with verified tests and no unresolved critical security issues.  
**Phase permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.  
**Phase cost/resources:** Developer time; free CI minutes; throwaway local Postgres.  
**Phase rollback:** Revert the commit or PR; each task lands as a small commit.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| FND-001 | Codebase audit | Verified | High | done | - |
| FND-002 | Architecture and dependency maps | In progress | High | M (2-4 d) | FND-001 |
| FND-003 | Bug and vulnerability register | In progress | Critical | M | FND-001 |
| FND-004 | Feature-status register | In progress | High | M | FND-001 |
| FND-005 | CI gates deploy on tests | In progress | Critical | S (<1 d) | - |
| FND-006 | Portable test runner | Verified | High | S | - |
| FND-007 | Reproducible install (`npm ci`) | In progress | High | S | - |
| FND-008 | Safe deploy script | In progress | Critical | S | FND-005 |
| FND-009 | Dependency vulnerabilities | In progress | High | M | - |
| FND-010 | Performance and cost baseline | In progress | High | M | FND-005 |
| FND-011 | Client/server page pairs in sync | In progress | Critical | M | FND-005 |
| FND-012 | One-off scripts review | Not started | Low | S | - |
| FND-013 | Versioned database migrations | Not started | High | M | - |
| FND-014 | Production state verification | Blocked | High | S | owner access |

### FND-001 — Codebase audit

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** Written audit of frontend, backend, database, providers, tools, memory, voice, vision and CI.
- **Current status:** Verified
- **Existing evidence:** docs/audit/*, ZEARN_SYSTEM_AUDIT.md, docs/audit/ZEARN_EXAMINATION_2026-10-29.md. Refreshed 2026-10-30 against main c8fc950 + branch merge.
- **Dependencies:** -
- **Implementation:** Refresh after every merged phase.
- **Affected components:** repo-wide
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** Each claim in the blueprint cites a file or a run.
- **Acceptance criteria:** A new reader can locate the evidence for any status.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** Recorded above.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** High
- **Estimated effort:** done (estimate)

### FND-002 — Architecture and dependency maps

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** Maps of frontend, backend, DB, providers and hosting.
- **Current status:** In progress
- **Existing evidence:** [V-prior] docs/audit/ZEARN_CURRENT_ARCHITECTURE.md. Live Render/Cloudflare/DB state never inspected.
- **Dependencies:** FND-001
- **Implementation:** Record deployed SHA, env var names (not values), service URLs.
- **Affected components:** docs/audit/, render.yaml, wrangler.toml
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** Compare recorded map with the live dashboards.
- **Acceptance criteria:** Deployed SHA equals main; env var list reviewed by owner.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** High
- **Estimated effort:** M (2-4 d) (estimate)

### FND-003 — Bug and vulnerability register

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** Single register of findings with status.
- **Current status:** In progress
- **Existing evidence:** Examination findings F-01..F-12: F-01,F-02,F-04,F-06,F-07,F-10,F-11 closed on main (commit 6eb9fcd); F-12 partly closed. [V-now] npm audit on branch: 12 -> 8 findings, 0 critical.
- **Dependencies:** FND-001
- **Implementation:** Create docs/audit/VULNERABILITY_REGISTER.md (proposed); link each finding to a commit.
- **Affected components:** docs/audit/
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** Each closed finding has a regression test or a recorded run.
- **Acceptance criteria:** No open critical item.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** Critical
- **Estimated effort:** M (estimate)

### FND-004 — Feature-status register

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** This task register.
- **Current status:** In progress
- **Existing evidence:** docs/blueprint/ZEARN_TASK_REGISTER.md (this commit).
- **Dependencies:** FND-001
- **Implementation:** Update on every merge; never rewrite history.
- **Affected components:** docs/blueprint/
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** Register generated from one data file in review.
- **Acceptance criteria:** Statuses match evidence.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** High
- **Estimated effort:** M (estimate)

### FND-005 — CI gates deploy on tests

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** Deploy job must need passing tests and client build.
- **Current status:** In progress
- **Existing evidence:** main workflow: Core Test Suite + Project Test Suite + client build, deploy needs [test, client] [Code]. Never observed running: PR #3 showed Cloudflare/CodeRabbit/Workers checks but no GitHub Actions run, plausibly because a PR with merge conflicts does not start pull_request workflows (hypothesis, unconfirmed).
- **Dependencies:** -
- **Implementation:** Resolve PR conflicts, watch first run, fix whatever fails. Duplicate "Unit Tests" step removed in this commit.
- **Affected components:** .github/workflows/deploy.yml
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** Break one test on a branch; the job must fail and deploy must not run.
- **Acceptance criteria:** A red test blocks deploy; first green run recorded.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** Critical
- **Estimated effort:** S (<1 d) (estimate)

### FND-006 — Portable test runner

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** `node --test tests/` fails on Node 22 and `tests/*.test.js` does not expand in Windows cmd.
- **Current status:** Verified
- **Existing evidence:** [V-now] scripts/run-tests.mjs + 3 tests; npm test 420 pass/1 skip, test:core 166 pass on Node 22. Not run on Windows or Node 20 here.
- **Dependencies:** -
- **Implementation:** Done on branch.
- **Affected components:** server/scripts/run-tests.mjs, server/package.json
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** tests/runTests.test.js
- **Acceptance criteria:** Same file set on Node 20/22 and Windows/Linux.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** Recorded above.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** High
- **Estimated effort:** S (estimate)

### FND-007 — Reproducible install (`npm ci`)

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** Lockfile must match package.json.
- **Current status:** In progress
- **Existing evidence:** [V-now] lock was out of sync on 9eb5ce9 (missing express-rate-limit); fixed on branch. Client `npm ci` could not run here (TLS interception) so CI is its first test.
- **Dependencies:** -
- **Implementation:** Confirm in CI.
- **Affected components:** server/package-lock.json, client/package-lock.json
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** CI runs `npm ci` for server and client.
- **Acceptance criteria:** Both succeed in CI.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** High
- **Estimated effort:** S (estimate)

### FND-008 — Safe deploy script

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** `npm run deploy` must never push main or stage everything.
- **Current status:** In progress
- **Existing evidence:** [V-now] branch: scripts/safe-deploy.mjs refuses main/master, dirty trees, secret-looking files; 4 unit tests; push path not exercised. main's own script still ends in `git commit -am ... && git push origin main` [Code].
- **Dependencies:** FND-005
- **Implementation:** Keep the branch version when merging.
- **Affected components:** server/scripts/safe-deploy.mjs, server/safeDeploy.js, server/package.json
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** Run on clean, dirty and failing-test trees.
- **Acceptance criteria:** Cannot push main; cannot commit untracked files.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** Critical
- **Estimated effort:** S (estimate)

### FND-009 — Dependency vulnerabilities

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** Triage `npm audit`.
- **Current status:** In progress
- **Existing evidence:** [V-now] 8 remain after non-breaking fix: nodemailer, sharp, exceljs, uuid need major upgrades; undici via e2b; image-size, qs. multer 1.x not flagged.
- **Dependencies:** -
- **Implementation:** Upgrade one package per PR with tests; accept in writing what is not exploitable.
- **Affected components:** server/package.json
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** npm audit --omit=dev in CI (see SEC-017).
- **Acceptance criteria:** No high finding unaccepted.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** High
- **Estimated effort:** M (estimate)

### FND-010 — Performance and cost baseline

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** Know today's latency, tokens and failure rate.
- **Current status:** In progress
- **Existing evidence:** [V-now] turnBaseline.js + admin GET /api/admin/baseline (p50/p95 per stage, providers, failures); in-memory, resets on restart. Retrieval mean 78-94 ms on real corpus, local Postgres, vector search off. No cost or DB-size numbers.
- **Dependencies:** FND-005
- **Implementation:** Add provider cost per turn (OPS-007); persist daily snapshots.
- **Affected components:** server/turnBaseline.js
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** tests/turnBaseline.test.js
- **Acceptance criteria:** One week of production numbers recorded in the log.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** High
- **Estimated effort:** M (estimate)

### FND-011 — Client/server page pairs in sync

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** fix.cjs copies server/*.html over client/ on deploy; stale server copies would revert the live UI.
- **Current status:** In progress
- **Existing evidence:** [V-now] `cmp` on the 11 pairs fix.cjs copies: 3 identical (index, mcp-panel, zearn-living), 8 differ: admin (server 14.9 KB vs client 24.3 KB), vision-panel (35.1 vs 53.4 KB), zearn-home, command-center, network, notebook, zearn-console, zearn-monitor. In admin and vision-panel the client copy is much larger, so a deploy would replace it with the smaller server copy. index.html was fixed and is test-guarded on main c8fc950. [V-now] added `npm run pages:check` (read-only report), pagePairs.js with 6 tests, and a warning in fix.cjs before it overwrites a client page that is >5% larger. 2026-10-31 [V-now]: reconciled admin.html and vision-panel.html (client copies held the diagnostics, gesture and OCR features; client is what the live site serves) and zearn-monitor.html (client only adds one line); tests/pageSync.test.js now keeps 6 pairs byte-identical and fails on any new drift. 5 pairs still differ and need owner review: network.html and notebook.html (server has one extra line each), command-center.html, zearn-console.html, zearn-home.html (both sides have unique lines).
- **Dependencies:** FND-005
- **Implementation:** Run `npm run pages:check`; for each differing pair decide which copy is newer (admin.html and vision-panel.html first), copy it to both places, then re-run until clean.
- **Affected components:** server/*.html, client/*.html, server/fix.cjs
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** tests/clientScript.test.js extended to every pair.
- **Acceptance criteria:** Zero differing pairs or documented intentional ones; the known-drift list in tests/pageSync.test.js is empty.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** Critical
- **Estimated effort:** M (estimate)

### FND-012 — One-off scripts review

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** Decide whether patch-index-*.cjs, serverPatch.js, fix.cjs have a purpose.
- **Current status:** Not started
- **Existing evidence:** fix.cjs is used by CI and is not dead. The patch-* files look one-off [Code]; unverified.
- **Dependencies:** -
- **Implementation:** Document or remove with owner approval.
- **Affected components:** server/*.cjs, server/serverPatch.js
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** Grep for references.
- **Acceptance criteria:** Each file documented or removed.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** Low
- **Estimated effort:** S (estimate)

### FND-013 — Versioned database migrations

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** Schema is applied by psql in CI and CREATE TABLE IF NOT EXISTS at startup.
- **Current status:** Not started
- **Existing evidence:** [Code] services/database/schema.sql, setup*Tables() at boot; no migration tool found [None].
- **Dependencies:** -
- **Implementation:** Pick a migration tool or numbered SQL files with a runner; record applied versions.
- **Affected components:** services/database/, server/*Store.js
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** Apply from scratch and from an old snapshot.
- **Acceptance criteria:** Fresh and upgraded databases end up identical.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** High
- **Estimated effort:** M (estimate)

### FND-014 — Production state verification

- **Phase:** Part 1 · Foundation and existing-system audit
- **Description:** Confirm deployed SHA, env settings, DB schema and provider health.
- **Current status:** Blocked
- **Existing evidence:** No access to Render, Cloudflare, GitHub Actions or the production DB in any session so far.
- **Dependencies:** owner access
- **Implementation:** Owner screenshots or read-only access.
- **Affected components:** Render, Cloudflare, Supabase/Postgres
- **Permissions:** Repository read/write on non-main branches. Merging to main triggers a production deploy, so it needs the owner.
- **Tests:** Compare to FND-002 map.
- **Acceptance criteria:** Recorded and dated.
- **Cost/resources:** Developer time; free CI minutes; throwaway local Postgres.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Revert the commit or PR; each task lands as a small commit.
- **Priority:** High
- **Estimated effort:** S (estimate)

---

## UI — Part 2: ZEARN interface and workspace redesign

**Completion condition:** Users can understand, create, inspect and manage projects without needing to understand the underlying engineering.  
**Phase permissions:** None beyond the user session.  
**Phase cost/resources:** Developer time; headless Chrome for tests.  
**Phase rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| UI-001 | Workspace shell | In progress | High | L | FND-011 |
| UI-002 | Simple and advanced modes | In progress | Medium | M | UI-001 |
| UI-003 | Conversations, projects, files, tasks organisation | In progress | High | M | UI-001 |
| UI-004 | Project file navigation | In progress | Medium | M | UI-003 |
| UI-005 | Live code preview and testing | In progress | High | L | ENG-003, ENG-005 |
| UI-006 | Deliverable states: generated / running / tested / verified | In progress | High | M | ENG-006 |
| UI-007 | ZIP export and reopen | Verified | Medium | done | - |
| UI-008 | Task progress, logs, agent activity | In progress | Medium | M | AGT-001 |
| UI-009 | Responsive layout | In progress | High | M | UI-001 |
| UI-010 | Accessibility | In progress | Medium | M | UI-001 |
| UI-011 | Consolidate legacy pages and Command Center | Not started | Medium | L | FND-011 |
| UI-012 | Voice controls in the composer | Not started | Medium | M | VOI-003 |
| UI-013 | Searchable tools and command palette | Not started | Low | M | TOOL-001 |

### UI-001 — Workspace shell

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Nav rail, hash router, resizable workpane with Ask/Progress/Files/Preview.
- **Current status:** In progress
- **Existing evidence:** main c8fc950: headless Chrome against a mock API 61/61 desktop, 58/58 mobile checks. No authenticated session, real build or physical device.
- **Dependencies:** FND-011
- **Implementation:** Run the same checks against staging with a real login.
- **Affected components:** client/index.html
- **Permissions:** None beyond the user session.
- **Tests:** Headless interaction suite (exists on main).
- **Acceptance criteria:** Passes on staging and on two real phones.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** High
- **Estimated effort:** L (estimate)

### UI-002 — Simple and advanced modes

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Same task completable in both modes.
- **Current status:** In progress
- **Existing evidence:** [Code] client/zearn-simple.html; not verified as a mode in the new shell.
- **Dependencies:** UI-001
- **Implementation:** Define what each mode hides; persist choice.
- **Affected components:** client/
- **Permissions:** None beyond the user session.
- **Tests:** E2E: create project in each mode.
- **Acceptance criteria:** Task completes in both.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### UI-003 — Conversations, projects, files, tasks organisation

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Create, reopen, delete across sessions.
- **Current status:** In progress
- **Existing evidence:** [V-prior] stores/routes tested; screens needing missing routes say so (main).
- **Dependencies:** UI-001
- **Implementation:** Wire remaining screens only when the route exists.
- **Affected components:** server/projectStore.js, taskStore.js, client/index.html
- **Permissions:** None beyond the user session.
- **Tests:** API + browser tests.
- **Acceptance criteria:** Round trip survives reload and restart.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** High
- **Estimated effort:** M (estimate)

### UI-004 — Project file navigation

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Files tab with tree and viewer.
- **Current status:** In progress
- **Existing evidence:** main c8fc950 Files tab; file writes route does not exist so no editing UI (by design).
- **Dependencies:** UI-003
- **Implementation:** Add read-only tree; add write route only with ENG-008.
- **Affected components:** client/index.html
- **Permissions:** None beyond the user session.
- **Tests:** Browser test on a 30-file project.
- **Acceptance criteria:** Open any file in two clicks.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### UI-005 — Live code preview and testing

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Preview and test results beside code.
- **Current status:** In progress
- **Existing evidence:** [V-prior] static preview verified; full-stack preview needs sandbox credentials.
- **Dependencies:** ENG-003, ENG-005
- **Implementation:** Show run logs and health status per ENG-005.
- **Affected components:** server/projectPreview.js, e2bProjectPreview.js
- **Permissions:** None beyond the user session.
- **Tests:** tests/projectPreview*.test.js (exist).
- **Acceptance criteria:** Three sample projects preview.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** High
- **Estimated effort:** L (estimate)

### UI-006 — Deliverable states: generated / running / tested / verified

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Never show a state the backend did not report.
- **Current status:** In progress
- **Existing evidence:** main c8fc950 evidence ledger records only SSE-reported events.
- **Dependencies:** ENG-006
- **Implementation:** Add per-project state machine.
- **Affected components:** client/index.html, projectRunStore.js
- **Permissions:** None beyond the user session.
- **Tests:** Run-state tests.
- **Acceptance criteria:** UI state equals stored state.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** High
- **Estimated effort:** M (estimate)

### UI-007 — ZIP export and reopen

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Download and reopen projects.
- **Current status:** Verified
- **Existing evidence:** [V-prior] archive/artifact tests; browser ZIP round-trip test exists.
- **Dependencies:** -
- **Implementation:** Keep green.
- **Affected components:** server/artifactStore.js
- **Permissions:** None beyond the user session.
- **Tests:** existing tests
- **Acceptance criteria:** Round trip test passes.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** Recorded above.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** Medium
- **Estimated effort:** done (estimate)

### UI-008 — Task progress, logs, agent activity

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Progress tab and trace view.
- **Current status:** In progress
- **Existing evidence:** [Code] turn_trace SSE event; Progress tab on main.
- **Dependencies:** AGT-001
- **Implementation:** Expose per-step timing and failures.
- **Affected components:** turnTrace.js, client/index.html
- **Permissions:** None beyond the user session.
- **Tests:** Trace shown for a real turn.
- **Acceptance criteria:** Failure visible with reason.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### UI-009 — Responsive layout

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Usable at 360, 768, 1280 px.
- **Current status:** In progress
- **Existing evidence:** main: 58/58 mobile headless checks. No physical device. Device testing is owner-dependent.
- **Dependencies:** UI-001
- **Implementation:** Test on two phones and a tablet.
- **Affected components:** client/index.html
- **Permissions:** None beyond the user session.
- **Tests:** Screenshots.
- **Acceptance criteria:** No horizontal scroll, tap targets sized.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** High
- **Estimated effort:** M (estimate)

### UI-010 — Accessibility

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** WCAG AA.
- **Current status:** In progress
- **Existing evidence:** main: 0 contrast failures, 0 unnamed controls in automated checks only.
- **Dependencies:** UI-001
- **Implementation:** Manual screen-reader pass.
- **Affected components:** client/
- **Permissions:** None beyond the user session.
- **Tests:** axe + manual.
- **Acceptance criteria:** No AA failures, keyboard complete.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### UI-011 — Consolidate legacy pages and Command Center

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Many separate HTML pages (14 client pages).
- **Current status:** Not started
- **Existing evidence:** [Code] zearn-console, command-center, zearn-living, zearn-monitor, network, notebook, etc.
- **Dependencies:** FND-011
- **Implementation:** Map each to a destination in the new shell; retire only after replacement is verified.
- **Affected components:** client/*.html
- **Permissions:** None beyond the user session.
- **Tests:** Link checker.
- **Acceptance criteria:** No dead links; no lost feature.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** Medium
- **Estimated effort:** L (estimate)

### UI-012 — Voice controls in the composer

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Mic button in chat.
- **Current status:** Not started
- **Existing evidence:** Voice is a separate page (client/zearn-voice.html) [Code].
- **Dependencies:** VOI-003
- **Implementation:** Reuse speech module.
- **Affected components:** client/
- **Permissions:** None beyond the user session.
- **Tests:** Browser test.
- **Acceptance criteria:** Dictation works in composer.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### UI-013 — Searchable tools and command palette

- **Phase:** Part 2 · ZEARN interface and workspace redesign
- **Description:** Command palette.
- **Current status:** Not started
- **Existing evidence:** [None] found.
- **Dependencies:** TOOL-001
- **Implementation:** Palette over the registry.
- **Affected components:** client/
- **Permissions:** None beyond the user session.
- **Tests:** E2E.
- **Acceptance criteria:** Any tool reachable by search.
- **Cost/resources:** Developer time; headless Chrome for tests.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Static pages: redeploy previous Cloudflare Pages build; keep legacy pages until replacement is verified.
- **Priority:** Low
- **Estimated effort:** M (estimate)

---

## ENG — Part 3: Generative coding and autonomous engineering

**Completion condition:** ZEARN can take a project from requirements to a working, tested and deliverable application.  
**Phase permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.  
**Phase cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.  
**Phase rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| ENG-001 | Project generation pipeline | In progress | High | L | FND-005 |
| ENG-002 | Generation benchmark | Not started | High | M | ENG-001 |
| ENG-003 | Isolated execution (E2B/Daytona) | In progress | High | L | SEC-009 |
| ENG-004 | Local execution adapter | Not started | Medium | L | SEC-009 |
| ENG-005 | Framework-aware run specifications | Not started | High | L | ENG-003 |
| ENG-006 | Generated-test execution and storage | In progress | High | M | ENG-003 |
| ENG-007 | Dependency management in sandbox | In progress | Medium | M | ENG-003 |
| ENG-008 | File editing and refactoring | In progress | Medium | M | ENG-001 |
| ENG-009 | Git and GitHub integration | Not started | Medium | L | TOOL-010, SEC-004 |
| ENG-010 | Debugging and repair loop | Not started | High | L | ENG-006 |
| ENG-011 | Resume runs after restart | In progress | Medium | L | FND-013 |
| ENG-012 | Deployment of generated apps | Not started | Low | L | SEC-004, ENG-003 |
| ENG-013 | Document requests routed correctly | Verified | Medium | done | - |
| ENG-014 | Acceptance report in every project | In progress | Medium | S | ENG-001 |

### ENG-001 — Project generation pipeline

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Generate, validate and review project files.
- **Current status:** In progress
- **Existing evidence:** [V-prior] projectBuilder.js: path/manifest/content checks; model output required; ZEARN_ACCEPTANCE.md generated.
- **Dependencies:** FND-005
- **Implementation:** Keep; add framework-aware validation (ENG-005).
- **Affected components:** server/projectBuilder.js
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** existing tests
- **Acceptance criteria:** Benchmark in ENG-002.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** High
- **Estimated effort:** L (estimate)

### ENG-002 — Generation benchmark

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Score 3 request types (static app, authenticated API, presentation).
- **Current status:** Not started
- **Existing evidence:** [V-prior] planned in docs/ZEARN_TASKS.md, not recorded as run.
- **Dependencies:** ENG-001
- **Implementation:** Write 3 requests, scorer, record results honestly.
- **Affected components:** proposed: server/eval/projectBenchmark.mjs
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** Run against a configured model with a budget cap.
- **Acceptance criteria:** Scores recorded; failures not hidden.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run. Extra: Model tokens; set a cap before running.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** High
- **Estimated effort:** M (estimate)

### ENG-003 — Isolated execution (E2B/Daytona)

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Run generated code off the host.
- **Current status:** In progress
- **Existing evidence:** [V-prior] adapters tested with mocks; live run, cleanup and cost unproven.
- **Dependencies:** SEC-009
- **Implementation:** One live run with teardown and spend limit.
- **Affected components:** server/e2bProjectRuntime.js, daytonaProjectRuntime.js
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** Live smoke test, opt-in.
- **Acceptance criteria:** Process killed, sandbox deleted, cost logged.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run. Extra: Paid sandbox minutes.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** High
- **Estimated effort:** L (estimate)

### ENG-004 — Local execution adapter

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Run projects on the user's PC safely.
- **Current status:** Not started
- **Existing evidence:** [V-prior] local option lacks a wired runtime adapter.
- **Dependencies:** SEC-009
- **Implementation:** Container or restricted process runner on Windows.
- **Affected components:** proposed: server/localProjectRuntime.js
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** Escape tests.
- **Acceptance criteria:** No host file access outside project dir.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** Medium
- **Estimated effort:** L (estimate)

### ENG-005 — Framework-aware run specifications

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Per type: install, start, health, logs, preview, stop, limits for static, Vite/React, Next.js, Node, Python, API.
- **Current status:** Not started
- **Existing evidence:** [V-prior] only static preview and Node `scripts.test` check exist.
- **Dependencies:** ENG-003
- **Implementation:** Write a spec table and a detector; implement one type at a time.
- **Affected components:** proposed: server/projectTypes.js
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** One project per type.
- **Acceptance criteria:** Each type runs, is health-checked and terminates.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** High
- **Estimated effort:** L (estimate)

### ENG-006 — Generated-test execution and storage

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Run tests and store the result.
- **Current status:** In progress
- **Existing evidence:** [V-prior] requires scripts.test for Node projects.
- **Dependencies:** ENG-003
- **Implementation:** Execute in sandbox; persist exit code and log.
- **Affected components:** server/projectRuntimeExecution.js
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** Seeded failing project.
- **Acceptance criteria:** Result stored and shown.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** High
- **Estimated effort:** M (estimate)

### ENG-007 — Dependency management in sandbox

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Install and lock packages.
- **Current status:** In progress
- **Existing evidence:** [V-prior] sandbox only.
- **Dependencies:** ENG-003
- **Implementation:** Log install output; fail on audit criticals.
- **Affected components:** runtime adapters
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** Install test.
- **Acceptance criteria:** Lockfile created.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### ENG-008 — File editing and refactoring

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Edit existing projects without losing files.
- **Current status:** In progress
- **Existing evidence:** [Code] project source is passed to the model for edits.
- **Dependencies:** ENG-001
- **Implementation:** Diff-based edits with preview.
- **Affected components:** server/index.js, projectSourceRoutes.js
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** Edit preserves untouched files.
- **Acceptance criteria:** Byte-identical untouched files.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### ENG-009 — Git and GitHub integration

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Commit and push generated work.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** TOOL-010, SEC-004
- **Implementation:** Branch-only pushes with approval.
- **Affected components:** proposed: server/gitTool.js
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** Mock remote.
- **Acceptance criteria:** No push to main.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** Medium
- **Estimated effort:** L (estimate)

### ENG-010 — Debugging and repair loop

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Fix failing generated projects.
- **Current status:** Not started
- **Existing evidence:** Debugger agent prompt only [Code]; no verified loop.
- **Dependencies:** ENG-006
- **Implementation:** Bounded attempts using real logs.
- **Affected components:** orchestrator/agents
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** Seeded failure.
- **Acceptance criteria:** Repair passes or reports honestly.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** High
- **Estimated effort:** L (estimate)

### ENG-011 — Resume runs after restart

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Crash recovery.
- **Current status:** In progress
- **Existing evidence:** [V-prior] pause/cancel/retry routes; no complete executor.
- **Dependencies:** FND-013
- **Implementation:** Worker that resumes persisted runs.
- **Affected components:** projectRunStore.js
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** Kill mid-run.
- **Acceptance criteria:** Run completes after restart.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** Medium
- **Estimated effort:** L (estimate)

### ENG-012 — Deployment of generated apps

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Publish generated apps.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SEC-004, ENG-003
- **Implementation:** Approval-gated, rollback.
- **Affected components:** proposed
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** Staging deploy.
- **Acceptance criteria:** Deploy needs approval.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** Low
- **Estimated effort:** L (estimate)

### ENG-013 — Document requests routed correctly

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** Document requests do not die on the 8,000-char Project limit.
- **Current status:** Verified
- **Existing evidence:** main c8fc950: docRequest.js + tests.
- **Dependencies:** -
- **Implementation:** Keep.
- **Affected components:** server/docRequest.js
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** existing
- **Acceptance criteria:** Passes.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** Recorded above.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** Medium
- **Estimated effort:** done (estimate)

### ENG-014 — Acceptance report in every project

- **Phase:** Part 3 · Generative coding and autonomous engineering
- **Description:** ZEARN_ACCEPTANCE.md lists criteria, status unverified by default.
- **Current status:** In progress
- **Existing evidence:** [V-prior] generated and ZIP round-trip tested.
- **Dependencies:** ENG-001
- **Implementation:** Link criteria to executed tests.
- **Affected components:** projectBuilder.js
- **Permissions:** Execute commands and install packages only inside an isolated sandbox; GitHub write access only after approval.
- **Tests:** existing
- **Acceptance criteria:** Criteria marked verified only with a run.
- **Cost/resources:** Sandbox minutes (E2B/Daytona) are paid and opt-in; set a per-run budget before any live run.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Failed runs leave the previous checkpoint intact; generated projects are stored as artifacts, not applied to the repo.
- **Priority:** Medium
- **Estimated effort:** S (estimate)

---

## TOOL — Part 4: Tool ecosystem and external software integration

**Completion condition:** ZEARN can use external applications and tools rather than being restricted to capabilities built directly into ZEARN.  
**Phase permissions:** Per integration; read-only first, write after explicit approval.  
**Phase cost/resources:** Mostly free APIs; some vendor APIs are paid.  
**Phase rollback:** Disable the integration; revoke stored credentials; registry entry removal.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| TOOL-001 | Unified tool registry | In progress | High | M | - |
| TOOL-002 | Taxonomy definitions | Not started | Medium | S | - |
| TOOL-003 | Discovery and capability detection | Not started | Medium | M | TOOL-001 |
| TOOL-004 | Owner-scoped tool gateway with approvals and audit | In progress | High | M | - |
| TOOL-005 | http_api path validation | Verified | Critical | done | - |
| TOOL-006 | Secret config fields hidden from listings | Verified | High | done | - |
| TOOL-007 | Tool-call validation and cap | Verified | High | done | SEC-012 |
| TOOL-008 | Real MCP client | Not started | Medium | L | TOOL-001, SEC-001 |
| TOOL-009 | VS Code integration | Not started | Medium | L | TOOL-001 |
| TOOL-010 | GitHub integration | Not started | Medium | L | SEC-004 |
| TOOL-011 | Browser and web-app tool | Not started | Medium | L | SEC-004, DEV-004 |
| TOOL-012 | Adobe and creative tools | Research | Low | M | TOOL-001 |
| TOOL-013 | Business and productivity integrations | Not started | Low | L | TOOL-004 |
| TOOL-014 | Install, update, remove lifecycle | Not started | Medium | M | TOOL-001 |

### TOOL-001 — Unified tool registry

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** One list of tools with schema and risk.
- **Current status:** In progress
- **Existing evidence:** [Code] MCP_SERVER_TYPES: postgres, filesystem, calendar, cloud_storage, http_api.
- **Dependencies:** -
- **Implementation:** Move other tools (web search, vision) into it.
- **Affected components:** server/mcpGateway.js
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** Registry listing test.
- **Acceptance criteria:** Every tool has schema, risk, owner.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** High
- **Estimated effort:** M (estimate)

### TOOL-002 — Taxonomy definitions

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** Define tool, connector, plugin, skill, agent, model, integration.
- **Current status:** Not started
- **Existing evidence:** Defined in the blueprint, section 8.4.
- **Dependencies:** -
- **Implementation:** Adopt in code names.
- **Affected components:** docs
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** Review.
- **Acceptance criteria:** Used consistently.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** Medium
- **Estimated effort:** S (estimate)

### TOOL-003 — Discovery and capability detection

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** Report which tools are usable now.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** TOOL-001
- **Implementation:** Health probe per tool.
- **Affected components:** proposed
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** Probe tests.
- **Acceptance criteria:** Registry shows live availability.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### TOOL-004 — Owner-scoped tool gateway with approvals and audit

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** Per-owner servers, permissions, approvals, audit.
- **Current status:** In progress
- **Existing evidence:** [Code] routes sit behind resolveConversationIdentity (/api/mcp); tables exist; unit tests for path/secret/call parsing. No end-to-end approval flow run.
- **Dependencies:** -
- **Implementation:** Run the approval flow against a staging server.
- **Affected components:** server/mcpGateway.js
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** E2E approval.
- **Acceptance criteria:** Medium/high calls blocked until approved.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** High
- **Estimated effort:** M (estimate)

### TOOL-005 — http_api path validation

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** Model-chosen path cannot redirect credentials to another host.
- **Current status:** Verified
- **Existing evidence:** main 6eb9fcd: assertSafeApiPath/buildHttpApiUrl + tests/mcpHttpApiPath.test.js; branch adds redirect:manual.
- **Dependencies:** -
- **Implementation:** Keep.
- **Affected components:** server/mcpGateway.js
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** existing + [V-now] suite
- **Acceptance criteria:** Passes.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** Recorded above.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** Critical
- **Estimated effort:** done (estimate)

### TOOL-006 — Secret config fields hidden from listings

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** Listing never returns password-typed fields.
- **Current status:** Verified
- **Existing evidence:** [V-now] branch: derived from registry; 4 tests; SQL checked on Postgres 16.
- **Dependencies:** -
- **Implementation:** Done.
- **Affected components:** server/mcpGateway.js
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** tests/mcpSecrets.test.js
- **Acceptance criteria:** Passes.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** Recorded above.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** High
- **Estimated effort:** done (estimate)

### TOOL-007 — Tool-call validation and cap

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** At most 5 well-formed calls per reply.
- **Current status:** Verified
- **Existing evidence:** [V-now] branch: extractToolCalls + 5 tests.
- **Dependencies:** SEC-012
- **Implementation:** Done.
- **Affected components:** server/mcpGateway.js
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** tests/mcpToolCalls.test.js
- **Acceptance criteria:** Passes.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** Recorded above.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** High
- **Estimated effort:** done (estimate)

### TOOL-008 — Real MCP client

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** The "MCP gateway" is a bespoke tool registry with five server types; it does not connect to third-party MCP servers.
- **Current status:** Not started
- **Existing evidence:** [Code] exec* functions per type; no MCP protocol client [None].
- **Dependencies:** TOOL-001, SEC-001
- **Implementation:** Implement a client (stdio/HTTP) behind the same permission model.
- **Affected components:** proposed: server/mcpClient.js
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** Connect to one public MCP server.
- **Acceptance criteria:** Calls go through approvals and audit.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** Medium
- **Estimated effort:** L (estimate)

### TOOL-009 — VS Code integration

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** Open and test generated projects in VS Code.
- **Current status:** Not started
- **Existing evidence:** [None] in server/client JS.
- **Dependencies:** TOOL-001
- **Implementation:** Extension or `code` CLI via companion.
- **Affected components:** proposed
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** Manual + scripted.
- **Acceptance criteria:** Project opens with tests runnable.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** Medium
- **Estimated effort:** L (estimate)

### TOOL-010 — GitHub integration

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** Read first, write after approval.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SEC-004
- **Implementation:** OAuth app or fine-grained token.
- **Affected components:** proposed
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** Mock + live read.
- **Acceptance criteria:** Write needs approval.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** Medium
- **Estimated effort:** L (estimate)

### TOOL-011 — Browser and web-app tool

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** Approval-gated, domain-allowlisted browsing.
- **Current status:** Not started
- **Existing evidence:** [None] in product code.
- **Dependencies:** SEC-004, DEV-004
- **Implementation:** Use official APIs first.
- **Affected components:** proposed
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** Allowlist tests.
- **Acceptance criteria:** Blocked outside allowlist.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** Medium
- **Estimated effort:** L (estimate)

### TOOL-012 — Adobe and creative tools

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** Feasibility.
- **Current status:** Research
- **Existing evidence:** [None]; vendor APIs and licences unchecked.
- **Dependencies:** TOOL-001
- **Implementation:** Write a feasibility note.
- **Affected components:** docs
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** Review.
- **Acceptance criteria:** Decision recorded.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** Low
- **Estimated effort:** M (estimate)

### TOOL-013 — Business and productivity integrations

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** Calendar, storage, email.
- **Current status:** Not started
- **Existing evidence:** [Code] calendar and cloud_storage types exist; completeness unverified.
- **Dependencies:** TOOL-004
- **Implementation:** Per-integration plan.
- **Affected components:** mcpGateway.js
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** Live read-only test.
- **Acceptance criteria:** Verified per integration.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** Low
- **Estimated effort:** L (estimate)

### TOOL-014 — Install, update, remove lifecycle

- **Phase:** Part 4 · Tool ecosystem and external software integration
- **Description:** Manage integrations over time.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** TOOL-001
- **Implementation:** Versioned manifests, removal revokes credentials.
- **Affected components:** proposed
- **Permissions:** Per integration; read-only first, write after explicit approval.
- **Tests:** Lifecycle test.
- **Acceptance criteria:** Removal leaves no secrets.
- **Cost/resources:** Mostly free APIs; some vendor APIs are paid.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the integration; revoke stored credentials; registry entry removal.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

---

## AGT — Part 5: Multi-agent intelligence and coordination

**Completion condition:** ZEARN can coordinate complex work across specialist agents while maintaining one coherent project objective.  
**Phase permissions:** Agents inherit the user permission set; none may widen it.  
**Phase cost/resources:** More model calls per task; set a per-task token budget.  
**Phase rollback:** Feature flag falls back to the single-agent chat path.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| AGT-001 | Executive agent entry point | In progress | High | L | - |
| AGT-002 | Specialist contracts | Not started | Medium | M | AGT-001 |
| AGT-003 | Routing accuracy evaluation | Not started | Medium | M | LRN-005 |
| AGT-004 | Task decomposition and planning | In progress | Medium | M | AGT-001 |
| AGT-005 | Delegation and collaboration | Not started | Medium | XL | AGT-002, LRN-006 |
| AGT-006 | Shared evidence context with boundaries | In progress | High | M | - |
| AGT-007 | Agent-to-agent communication | Research | Low | L | AGT-005 |
| AGT-008 | Independent verification | In progress | High | M | ENG-006 |
| AGT-009 | Failure recovery | In progress | Medium | M | ENG-011 |
| AGT-010 | Persistent project memory lifecycle | In progress | Medium | M | LRN-001 |
| AGT-011 | Progress reporting and human intervention | In progress | Medium | M | UI-008 |

### AGT-001 — Executive agent entry point

- **Phase:** Part 5 · Multi-agent intelligence and coordination
- **Description:** One owner of planning for a turn.
- **Current status:** In progress
- **Existing evidence:** [Code] chat route is the entry; orchestrator.js is separate and deliberately unused; agentRouter import dropped.
- **Dependencies:** -
- **Implementation:** Decide the single path; delete or merge the other.
- **Affected components:** server/index.js, orchestrator.js
- **Permissions:** Agents inherit the user permission set; none may widen it.
- **Tests:** Routing tests.
- **Acceptance criteria:** One planning path.
- **Cost/resources:** More model calls per task; set a per-task token budget.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag falls back to the single-agent chat path.
- **Priority:** High
- **Estimated effort:** L (estimate)

### AGT-002 — Specialist contracts

- **Phase:** Part 5 · Multi-agent intelligence and coordination
- **Description:** Input/output schema per agent.
- **Current status:** Not started
- **Existing evidence:** [Code] 15 prompt-only agents with keyword triggers.
- **Dependencies:** AGT-001
- **Implementation:** JSON schemas; validate outputs.
- **Affected components:** server/orchestrator.js
- **Permissions:** Agents inherit the user permission set; none may widen it.
- **Tests:** Schema tests.
- **Acceptance criteria:** Invalid output rejected.
- **Cost/resources:** More model calls per task; set a per-task token budget.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag falls back to the single-agent chat path.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### AGT-003 — Routing accuracy evaluation

- **Phase:** Part 5 · Multi-agent intelligence and coordination
- **Description:** Measure keyword routing.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** LRN-005
- **Implementation:** Labelled set of 100 requests.
- **Affected components:** server/eval/
- **Permissions:** Agents inherit the user permission set; none may widen it.
- **Tests:** Accuracy report.
- **Acceptance criteria:** Baseline number recorded.
- **Cost/resources:** More model calls per task; set a per-task token budget.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag falls back to the single-agent chat path.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### AGT-004 — Task decomposition and planning

- **Phase:** Part 5 · Multi-agent intelligence and coordination
- **Description:** Plans with steps and owners.
- **Current status:** In progress
- **Existing evidence:** [Code] taskStore, project tasks.
- **Dependencies:** AGT-001
- **Implementation:** Plan schema.
- **Affected components:** taskStore.js
- **Permissions:** Agents inherit the user permission set; none may widen it.
- **Tests:** Plan tests.
- **Acceptance criteria:** Plan stored and replayable.
- **Cost/resources:** More model calls per task; set a per-task token budget.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag falls back to the single-agent chat path.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### AGT-005 — Delegation and collaboration

- **Phase:** Part 5 · Multi-agent intelligence and coordination
- **Description:** Concurrent delegated work.
- **Current status:** Not started
- **Existing evidence:** [V-prior] none found. Add only when a benchmark shows a single agent fails and delegation fixes it.
- **Dependencies:** AGT-002, LRN-006
- **Implementation:** Delegation rules; per-file ownership.
- **Affected components:** proposed
- **Permissions:** Agents inherit the user permission set; none may widen it.
- **Tests:** Two-agent task.
- **Acceptance criteria:** Beats baseline.
- **Cost/resources:** More model calls per task; set a per-task token budget.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag falls back to the single-agent chat path.
- **Priority:** Medium
- **Estimated effort:** XL (estimate)

### AGT-006 — Shared evidence context with boundaries

- **Phase:** Part 5 · Multi-agent intelligence and coordination
- **Description:** Admit evidence under a budget, track status.
- **Current status:** In progress
- **Existing evidence:** main 1d37848: workspace.js claims/admission (observed vs verified), tests/workspace.test.js.
- **Dependencies:** -
- **Implementation:** Extend to project context.
- **Affected components:** server/workspace.js
- **Permissions:** Agents inherit the user permission set; none may widen it.
- **Tests:** existing
- **Acceptance criteria:** Budgeted and traceable.
- **Cost/resources:** More model calls per task; set a per-task token budget.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag falls back to the single-agent chat path.
- **Priority:** High
- **Estimated effort:** M (estimate)

### AGT-007 — Agent-to-agent communication

- **Phase:** Part 5 · Multi-agent intelligence and coordination
- **Description:** Message protocol.
- **Current status:** Research
- **Existing evidence:** [None].
- **Dependencies:** AGT-005
- **Implementation:** Defer.
- **Affected components:** proposed
- **Permissions:** Agents inherit the user permission set; none may widen it.
- **Tests:** -
- **Acceptance criteria:** Only if AGT-005 needs it.
- **Cost/resources:** More model calls per task; set a per-task token budget.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag falls back to the single-agent chat path.
- **Priority:** Low
- **Estimated effort:** L (estimate)

### AGT-008 — Independent verification

- **Phase:** Part 5 · Multi-agent intelligence and coordination
- **Description:** A checker that did not produce the work.
- **Current status:** In progress
- **Existing evidence:** main: grounding.js deterministic grounding score + tests; [V-prior] project review status.
- **Dependencies:** ENG-006
- **Implementation:** Run verifier on a separate call with only the output.
- **Affected components:** server/grounding.js, projectBuilder.js
- **Permissions:** Agents inherit the user permission set; none may widen it.
- **Tests:** Seeded wrong answer.
- **Acceptance criteria:** Verifier flags it.
- **Cost/resources:** More model calls per task; set a per-task token budget.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag falls back to the single-agent chat path.
- **Priority:** High
- **Estimated effort:** M (estimate)

### AGT-009 — Failure recovery

- **Phase:** Part 5 · Multi-agent intelligence and coordination
- **Description:** Retry or escalate.
- **Current status:** In progress
- **Existing evidence:** [V-prior] run retry routes.
- **Dependencies:** ENG-011
- **Implementation:** Retry budget; escalate to user.
- **Affected components:** projectRunRoutes.js
- **Permissions:** Agents inherit the user permission set; none may widen it.
- **Tests:** Fault injection.
- **Acceptance criteria:** No silent failure.
- **Cost/resources:** More model calls per task; set a per-task token budget.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag falls back to the single-agent chat path.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### AGT-010 — Persistent project memory lifecycle

- **Phase:** Part 5 · Multi-agent intelligence and coordination
- **Description:** Delete and export.
- **Current status:** In progress
- **Existing evidence:** [V-prior] memory exists; lifecycle unproven.
- **Dependencies:** LRN-001
- **Implementation:** Delete cascades; export endpoint.
- **Affected components:** memorySystem.js
- **Permissions:** Agents inherit the user permission set; none may widen it.
- **Tests:** Delete test.
- **Acceptance criteria:** No residue after delete.
- **Cost/resources:** More model calls per task; set a per-task token budget.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag falls back to the single-agent chat path.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### AGT-011 — Progress reporting and human intervention

- **Phase:** Part 5 · Multi-agent intelligence and coordination
- **Description:** Stop within seconds.
- **Current status:** In progress
- **Existing evidence:** [V-prior] pause/cancel routes.
- **Dependencies:** UI-008
- **Implementation:** Latency test.
- **Affected components:** projectRunCancellation.js
- **Permissions:** Agents inherit the user permission set; none may widen it.
- **Tests:** Stop timing.
- **Acceptance criteria:** Stop in under 5 s.
- **Cost/resources:** More model calls per task; set a per-task token budget.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag falls back to the single-agent chat path.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

---

## VOI — Part 6: Voice intelligence: repair and expansion

**Completion condition:** Users can reliably communicate with ZEARN by voice and execute authorized commands.  
**Phase permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.  
**Phase cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.  
**Phase rollback:** Voice page is separate from chat; disable the composer voice button.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| VOI-001 | Voice audit on real devices | Blocked | High | M | owner devices |
| VOI-002 | Microphone permission and device selection | In progress | High | S | VOI-001 |
| VOI-003 | Speech-to-text | In progress | High | M | VOI-001 |
| VOI-004 | Text-to-speech | In progress | Medium | S | VOI-001 |
| VOI-005 | Turn detection | Research | Medium | M | VOI-003 |
| VOI-006 | Streaming voice responses | Not started | Medium | M | VOI-004 |
| VOI-007 | Interruption and cancel | Not started | Medium | M | VOI-006 |
| VOI-008 | Push-to-talk and hands-free | In progress | Medium | S | VOI-002 |
| VOI-009 | Language and accent support | Research | Medium | M | VOI-003 |
| VOI-010 | Voice command routing | Not started | Medium | M | VOI-003, SEC-001 |
| VOI-011 | Confirmation for consequential voice actions | Not started | High | S | VOI-010, SEC-004 |
| VOI-012 | Voice diagnostics and recovery | Not started | Low | S | VOI-001 |

### VOI-001 — Voice audit on real devices

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** Matrix: Chrome, Edge, Safari, Android, iOS.
- **Current status:** Blocked
- **Existing evidence:** No voice test exists [None]. Needs physical devices.
- **Dependencies:** owner devices
- **Implementation:** Owner runs a checklist; record results.
- **Affected components:** client/zearn-voice.html
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** Manual matrix.
- **Acceptance criteria:** Table filled with pass/fail.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** High
- **Estimated effort:** M (estimate)

### VOI-002 — Microphone permission and device selection

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** Clear messages for denied, none, busy.
- **Current status:** In progress
- **Existing evidence:** [Code] browser prompt only.
- **Dependencies:** VOI-001
- **Implementation:** Error mapping.
- **Affected components:** zearn-voice.html
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** Manual.
- **Acceptance criteria:** Each case explained.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** High
- **Estimated effort:** S (estimate)

### VOI-003 — Speech-to-text

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** Browser SpeechRecognition.
- **Current status:** In progress
- **Existing evidence:** [Code] window.SpeechRecognition (support varies; some browsers send audio to a vendor).
- **Dependencies:** VOI-001
- **Implementation:** Disclose; measure error rate.
- **Affected components:** zearn-voice.html
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** 20 Uganda-accent samples.
- **Acceptance criteria:** WER recorded.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** High
- **Estimated effort:** M (estimate)

### VOI-004 — Text-to-speech

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** speechSynthesis voices.
- **Current status:** In progress
- **Existing evidence:** [Code] used.
- **Dependencies:** VOI-001
- **Implementation:** Chunk long text; persist voice.
- **Affected components:** zearn-voice.html
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** Manual.
- **Acceptance criteria:** Long reply speaks fully.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** Medium
- **Estimated effort:** S (estimate)

### VOI-005 — Turn detection

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** End-of-speech.
- **Current status:** Research
- **Existing evidence:** [None].
- **Dependencies:** VOI-003
- **Implementation:** Measure silence thresholds.
- **Affected components:** proposed
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** Latency test.
- **Acceptance criteria:** Documented threshold.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### VOI-006 — Streaming voice responses

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** Speak while generating.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** VOI-004
- **Implementation:** Sentence-level streaming.
- **Affected components:** proposed
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** Time to first audio.
- **Acceptance criteria:** Under 1.5 s.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### VOI-007 — Interruption and cancel

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** Stop on user speech.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** VOI-006
- **Implementation:** Barge-in.
- **Affected components:** proposed
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** Timing.
- **Acceptance criteria:** Stops in 300 ms.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### VOI-008 — Push-to-talk and hands-free

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** Both modes.
- **Current status:** In progress
- **Existing evidence:** [Code] page controls exist.
- **Dependencies:** VOI-002
- **Implementation:** Visible indicator.
- **Affected components:** zearn-voice.html
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** Manual.
- **Acceptance criteria:** Indicator always on while listening.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** Medium
- **Estimated effort:** S (estimate)

### VOI-009 — Language and accent support

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** English/Luganda coverage unknown.
- **Current status:** Research
- **Existing evidence:** [None].
- **Dependencies:** VOI-003
- **Implementation:** Per-language accuracy table.
- **Affected components:** docs
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** Samples.
- **Acceptance criteria:** Supported list published.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### VOI-010 — Voice command routing

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** Spoken commands to registry tools.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** VOI-003, SEC-001
- **Implementation:** Intent map.
- **Affected components:** proposed
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** Command tests.
- **Acceptance criteria:** Only registered tools.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### VOI-011 — Confirmation for consequential voice actions

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** On-screen confirm.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** VOI-010, SEC-004
- **Implementation:** No action from voice alone.
- **Affected components:** proposed
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** Test.
- **Acceptance criteria:** Cannot bypass.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** High
- **Estimated effort:** S (estimate)

### VOI-012 — Voice diagnostics and recovery

- **Phase:** Part 6 · Voice intelligence: repair and expansion
- **Description:** Self-test.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** VOI-001
- **Implementation:** Mic/STT/TTS check.
- **Affected components:** proposed
- **Permissions:** Microphone (browser prompt); spoken commands for consequential actions need an on-screen confirmation.
- **Tests:** Manual.
- **Acceptance criteria:** Reports each part.
- **Cost/resources:** Browser speech APIs are free; hosted speech models are paid or heavy locally.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Voice page is separate from chat; disable the composer voice button.
- **Priority:** Low
- **Estimated effort:** S (estimate)

---

## GST — Part 7: Gesture and body-language interaction

**Completion condition:** ZEARN can recognize approved gestures and use them as an additional interaction method.  
**Phase permissions:** Camera (browser prompt), processed on-device.  
**Phase cost/resources:** Free; model files are fetched from external hosts today.  
**Phase rollback:** Feature flag off; page is separate.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| GST-001 | Hand tracking | In progress | Medium | M | - |
| GST-002 | Configurable gestures | In progress | Medium | M | GST-001 |
| GST-003 | Temporal tracking | Not started | Low | M | GST-001 |
| GST-004 | Calibration | Not started | Low | M | GST-002 |
| GST-005 | Gesture to command mapping | Not started | Low | M | GST-002, SEC-004 |
| GST-006 | Confidence and accidental-trigger guard | In progress | Medium | S | GST-004 |
| GST-007 | Camera-active indicator | Not started | High | S | SEC-011 |
| GST-008 | Self-hosted model files | Not started | Low | S | GST-001 |

### GST-001 — Hand tracking

- **Phase:** Part 7 · Gesture and body-language interaction
- **Description:** MediaPipe tasks.
- **Current status:** In progress
- **Existing evidence:** [Code] client/vision-gesture.js; models loaded from external CDNs.
- **Dependencies:** -
- **Implementation:** Frame rate test; self-host or disclose.
- **Affected components:** client/vision-gesture.js
- **Permissions:** Camera (browser prompt), processed on-device.
- **Tests:** tests/visionGesture.test.js (unit).
- **Acceptance criteria:** 15 fps on a mid phone.
- **Cost/resources:** Free; model files are fetched from external hosts today.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag off; page is separate.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### GST-002 — Configurable gestures

- **Phase:** Part 7 · Gesture and body-language interaction
- **Description:** Per-user mapping.
- **Current status:** In progress
- **Existing evidence:** [Code] threshold 0.65.
- **Dependencies:** GST-001
- **Implementation:** Settings.
- **Affected components:** client/
- **Permissions:** Camera (browser prompt), processed on-device.
- **Tests:** Unit.
- **Acceptance criteria:** Saved per user.
- **Cost/resources:** Free; model files are fetched from external hosts today.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag off; page is separate.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### GST-003 — Temporal tracking

- **Phase:** Part 7 · Gesture and body-language interaction
- **Description:** Swipe vs hold.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** GST-001
- **Implementation:** Windowed state.
- **Affected components:** proposed
- **Permissions:** Camera (browser prompt), processed on-device.
- **Tests:** Unit.
- **Acceptance criteria:** Distinguished.
- **Cost/resources:** Free; model files are fetched from external hosts today.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag off; page is separate.
- **Priority:** Low
- **Estimated effort:** M (estimate)

### GST-004 — Calibration

- **Phase:** Part 7 · Gesture and body-language interaction
- **Description:** Reduce false positives.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** GST-002
- **Implementation:** Calibration step.
- **Affected components:** proposed
- **Permissions:** Camera (browser prompt), processed on-device.
- **Tests:** Idle test.
- **Acceptance criteria:** Rate falls.
- **Cost/resources:** Free; model files are fetched from external hosts today.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag off; page is separate.
- **Priority:** Low
- **Estimated effort:** M (estimate)

### GST-005 — Gesture to command mapping

- **Phase:** Part 7 · Gesture and body-language interaction
- **Description:** Reversible UI actions only.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** GST-002, SEC-004
- **Implementation:** Allowlist.
- **Affected components:** proposed
- **Permissions:** Camera (browser prompt), processed on-device.
- **Tests:** Test.
- **Acceptance criteria:** No consequential action.
- **Cost/resources:** Free; model files are fetched from external hosts today.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag off; page is separate.
- **Priority:** Low
- **Estimated effort:** M (estimate)

### GST-006 — Confidence and accidental-trigger guard

- **Phase:** Part 7 · Gesture and body-language interaction
- **Description:** Constants exist.
- **Current status:** In progress
- **Existing evidence:** [Code] threshold/interval.
- **Dependencies:** GST-004
- **Implementation:** Measure idle false activations.
- **Affected components:** vision-gesture.js
- **Permissions:** Camera (browser prompt), processed on-device.
- **Tests:** 10-minute idle.
- **Acceptance criteria:** Rate recorded.
- **Cost/resources:** Free; model files are fetched from external hosts today.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag off; page is separate.
- **Priority:** Medium
- **Estimated effort:** S (estimate)

### GST-007 — Camera-active indicator

- **Phase:** Part 7 · Gesture and body-language interaction
- **Description:** Always visible.
- **Current status:** Not started
- **Existing evidence:** [None] confirmed.
- **Dependencies:** SEC-011
- **Implementation:** Persistent badge.
- **Affected components:** client/
- **Permissions:** Camera (browser prompt), processed on-device.
- **Tests:** Browser test.
- **Acceptance criteria:** Shown whenever camera is on.
- **Cost/resources:** Free; model files are fetched from external hosts today.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag off; page is separate.
- **Priority:** High
- **Estimated effort:** S (estimate)

### GST-008 — Self-hosted model files

- **Phase:** Part 7 · Gesture and body-language interaction
- **Description:** Remove runtime dependency on external hosts.
- **Current status:** Not started
- **Existing evidence:** [Code] CDN and storage.googleapis.com URLs.
- **Dependencies:** GST-001
- **Implementation:** Bundle or document.
- **Affected components:** vision-gesture.js
- **Permissions:** Camera (browser prompt), processed on-device.
- **Tests:** Offline test.
- **Acceptance criteria:** Works without those hosts.
- **Cost/resources:** Free; model files are fetched from external hosts today.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Feature flag off; page is separate.
- **Priority:** Low
- **Estimated effort:** S (estimate)

---

## DEV — Part 8: Computer, browser and phone control

**Completion condition:** ZEARN can operate authorized devices and applications within clearly defined permission boundaries.  
**Phase permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.  
**Phase cost/resources:** Developer time; code-signing for a Windows installer may cost money.  
**Phase rollback:** Uninstall companion; revoke the device key.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| DEV-001 | Local companion app | Not started | Medium | XL | SEC-001, SEC-007 |
| DEV-002 | Authorized desktop control | Not started | Low | XL | DEV-001 |
| DEV-003 | Windows first | Not started | Low | L | DEV-001 |
| DEV-004 | Browser navigation and interaction | Not started | Medium | L | SEC-004 |
| DEV-005 | File and application access | Not started | Low | L | DEV-001 |
| DEV-006 | Android | Research | Low | M | DEV-001 |
| DEV-007 | iOS | Research | Low | M | DEV-001 |
| DEV-008 | Device pairing | Not started | High | L | SEC-007 |
| DEV-009 | Execution monitoring | Not started | Medium | M | DEV-002 |
| DEV-010 | Emergency stop | Not started | High | M | DEV-002 |
| DEV-011 | Action logs | Not started | High | M | SEC-010 |
| DEV-012 | Approval for consequential actions | Not started | High | M | SEC-004 |

### DEV-001 — Local companion app

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** Windows-first helper.
- **Current status:** Not started
- **Existing evidence:** [None]; control agent is plan-only by design.
- **Dependencies:** SEC-001, SEC-007
- **Implementation:** Signed, paired, revocable.
- **Affected components:** proposed
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** Pairing tests.
- **Acceptance criteria:** Pairs and revokes.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** Medium
- **Estimated effort:** XL (estimate)

### DEV-002 — Authorized desktop control

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** UI automation with preview.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** DEV-001
- **Implementation:** Accessibility APIs before pixels.
- **Affected components:** proposed
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** Sandbox VM.
- **Acceptance criteria:** Every action previewed and logged.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** Low
- **Estimated effort:** XL (estimate)

### DEV-003 — Windows first

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** MVP on Windows.
- **Current status:** Not started
- **Existing evidence:** [None]; start .bat/.ps1 scripts are not a companion.
- **Dependencies:** DEV-001
- **Implementation:** Defer.
- **Affected components:** proposed
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** -
- **Acceptance criteria:** Windows MVP.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** Low
- **Estimated effort:** L (estimate)

### DEV-004 — Browser navigation and interaction

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** Allowlisted domains.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SEC-004
- **Implementation:** Official APIs first.
- **Affected components:** proposed
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** Allowlist.
- **Acceptance criteria:** No off-list navigation.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** Medium
- **Estimated effort:** L (estimate)

### DEV-005 — File and application access

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** Folder-scoped.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** DEV-001
- **Implementation:** Read-only default.
- **Affected components:** proposed
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** Scope tests.
- **Acceptance criteria:** Cannot leave scope.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** Low
- **Estimated effort:** L (estimate)

### DEV-006 — Android

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** Feasibility.
- **Current status:** Research
- **Existing evidence:** [None].
- **Dependencies:** DEV-001
- **Implementation:** Feasibility note.
- **Affected components:** docs
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** Review.
- **Acceptance criteria:** Decision.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** Low
- **Estimated effort:** M (estimate)

### DEV-007 — iOS

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** App Intents limits.
- **Current status:** Research
- **Existing evidence:** [None].
- **Dependencies:** DEV-001
- **Implementation:** Feasibility note.
- **Affected components:** docs
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** Review.
- **Acceptance criteria:** Decision.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** Low
- **Estimated effort:** M (estimate)

### DEV-008 — Device pairing

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** Pair, rotate, revoke.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SEC-007
- **Implementation:** Short-lived code + keys.
- **Affected components:** proposed
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** Revocation test.
- **Acceptance criteria:** Revoked device is blocked.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** High
- **Estimated effort:** L (estimate)

### DEV-009 — Execution monitoring

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** Live stream of actions.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** DEV-002
- **Implementation:** Event stream.
- **Affected components:** proposed
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** Test.
- **Acceptance criteria:** Visible in UI.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### DEV-010 — Emergency stop

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** Independent kill.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** DEV-002
- **Implementation:** Out-of-band.
- **Affected components:** proposed
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** Timing.
- **Acceptance criteria:** Stops all actions.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** High
- **Estimated effort:** M (estimate)

### DEV-011 — Action logs

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** Tamper-evident.
- **Current status:** Not started
- **Existing evidence:** Ledger pattern exists (auditLedger.js) for knowledge only.
- **Dependencies:** SEC-010
- **Implementation:** Reuse.
- **Affected components:** auditLedger.js
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** Chain verify.
- **Acceptance criteria:** Chain verifies.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** High
- **Estimated effort:** M (estimate)

### DEV-012 — Approval for consequential actions

- **Phase:** Part 8 · Computer, browser and phone control
- **Description:** No bypass.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SEC-004
- **Implementation:** Central gate.
- **Affected components:** proposed
- **Permissions:** High-impact tier: per-action approval, folder-scoped files, revocable pairing.
- **Tests:** Bypass tests.
- **Acceptance criteria:** None found.
- **Cost/resources:** Developer time; code-signing for a Windows installer may cost money.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Uninstall companion; revoke the device key.
- **Priority:** High
- **Estimated effort:** M (estimate)

---

## SNS — Part 9: Camera, sensors and environmental intelligence

**Completion condition:** ZEARN can perceive its authorized environment, interpret sensor information and adapt its behaviour based on verified observations.  
**Phase permissions:** Camera and microphone; capturing other people needs notice and consent.  
**Phase cost/resources:** Cameras/sensors are hardware purchases; compute for video models is heavy.  
**Phase rollback:** Disable the sensor adapter; delete retained recordings per policy.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| SNS-001 | Sensor framework and schema | Not started | Low | L | SEC-011 |
| SNS-002 | Webcams and still-image vision | In progress | Medium | M | - |
| SNS-003 | RTSP and ONVIF | Not started | Low | XL | SNS-001, SEC-007 |
| SNS-004 | Audio events | Not started | Low | L | SNS-001 |
| SNS-005 | Motion and object detection | Research | Low | L | SNS-002 |
| SNS-006 | Fusion, state estimation, anomaly, prediction | Research | Low | XL | SNS-001 |
| SNS-007 | Simulation and replay | Not started | Low | L | SNS-001 |
| SNS-008 | Retention and privacy controls | Not started | High | M | SEC-011 |

### SNS-001 — Sensor framework and schema

- **Phase:** Part 9 · Camera, sensors and environmental intelligence
- **Description:** Common readings schema.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SEC-011
- **Implementation:** Timestamped, sourced.
- **Affected components:** proposed
- **Permissions:** Camera and microphone; capturing other people needs notice and consent.
- **Tests:** Schema tests.
- **Acceptance criteria:** One schema.
- **Cost/resources:** Cameras/sensors are hardware purchases; compute for video models is heavy.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the sensor adapter; delete retained recordings per policy.
- **Priority:** Low
- **Estimated effort:** L (estimate)

### SNS-002 — Webcams and still-image vision

- **Phase:** Part 9 · Camera, sensors and environmental intelligence
- **Description:** Browser capture + /api/vision/analyze.
- **Current status:** In progress
- **Existing evidence:** [V-prior] authenticated route, MIME/size checks; live provider round trip unverified. Local moondream hallucinated details; llama3.2-vision unsupported by installed Ollama.
- **Dependencies:** -
- **Implementation:** Verify one live path with a grounded answer.
- **Affected components:** server/zearnVision.js, vision*.js
- **Permissions:** Camera and microphone; capturing other people needs notice and consent.
- **Tests:** Seeded image benchmark.
- **Acceptance criteria:** Grounded answer verified.
- **Cost/resources:** Cameras/sensors are hardware purchases; compute for video models is heavy. Extra: Local models need RAM; hosted vision may cost.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the sensor adapter; delete retained recordings per policy.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### SNS-003 — RTSP and ONVIF

- **Phase:** Part 9 · Camera, sensors and environmental intelligence
- **Description:** Paired local relay.
- **Current status:** Not started
- **Existing evidence:** [V-prior] legacy Hikvision routes return 410; no relay.
- **Dependencies:** SNS-001, SEC-007
- **Implementation:** Defer.
- **Affected components:** proposed
- **Permissions:** Camera and microphone; capturing other people needs notice and consent.
- **Tests:** -
- **Acceptance criteria:** No public camera ports.
- **Cost/resources:** Cameras/sensors are hardware purchases; compute for video models is heavy.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the sensor adapter; delete retained recordings per policy.
- **Priority:** Low
- **Estimated effort:** XL (estimate)

### SNS-004 — Audio events

- **Phase:** Part 9 · Camera, sensors and environmental intelligence
- **Description:** Event classification.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SNS-001
- **Implementation:** Defer.
- **Affected components:** proposed
- **Permissions:** Camera and microphone; capturing other people needs notice and consent.
- **Tests:** Labelled clips.
- **Acceptance criteria:** Precision/recall.
- **Cost/resources:** Cameras/sensors are hardware purchases; compute for video models is heavy.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the sensor adapter; delete retained recordings per policy.
- **Priority:** Low
- **Estimated effort:** L (estimate)

### SNS-005 — Motion and object detection

- **Phase:** Part 9 · Camera, sensors and environmental intelligence
- **Description:** Video detection.
- **Current status:** Research
- **Existing evidence:** [None]; no continuous tracking loop.
- **Dependencies:** SNS-002
- **Implementation:** Research.
- **Affected components:** proposed
- **Permissions:** Camera and microphone; capturing other people needs notice and consent.
- **Tests:** Recorded set.
- **Acceptance criteria:** Metrics.
- **Cost/resources:** Cameras/sensors are hardware purchases; compute for video models is heavy.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the sensor adapter; delete retained recordings per policy.
- **Priority:** Low
- **Estimated effort:** L (estimate)

### SNS-006 — Fusion, state estimation, anomaly, prediction

- **Phase:** Part 9 · Camera, sensors and environmental intelligence
- **Description:** Higher-level perception.
- **Current status:** Research
- **Existing evidence:** [None].
- **Dependencies:** SNS-001
- **Implementation:** Only after one sensor works end to end.
- **Affected components:** proposed
- **Permissions:** Camera and microphone; capturing other people needs notice and consent.
- **Tests:** Replay.
- **Acceptance criteria:** Deterministic replay.
- **Cost/resources:** Cameras/sensors are hardware purchases; compute for video models is heavy.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the sensor adapter; delete retained recordings per policy.
- **Priority:** Low
- **Estimated effort:** XL (estimate)

### SNS-007 — Simulation and replay

- **Phase:** Part 9 · Camera, sensors and environmental intelligence
- **Description:** Recorded streams.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SNS-001
- **Implementation:** Replay harness.
- **Affected components:** proposed
- **Permissions:** Camera and microphone; capturing other people needs notice and consent.
- **Tests:** Determinism.
- **Acceptance criteria:** Same output twice.
- **Cost/resources:** Cameras/sensors are hardware purchases; compute for video models is heavy.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the sensor adapter; delete retained recordings per policy.
- **Priority:** Low
- **Estimated effort:** L (estimate)

### SNS-008 — Retention and privacy controls

- **Phase:** Part 9 · Camera, sensors and environmental intelligence
- **Description:** Retention, deletion, consent.
- **Current status:** Not started
- **Existing evidence:** [None]. Uganda data-protection obligations apply once people are captured; not legal advice.
- **Dependencies:** SEC-011
- **Implementation:** Policy plus deletion proof.
- **Affected components:** proposed
- **Permissions:** Camera and microphone; capturing other people needs notice and consent.
- **Tests:** Deletion test.
- **Acceptance criteria:** Data deleted on schedule.
- **Cost/resources:** Cameras/sensors are hardware purchases; compute for video models is heavy.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Disable the sensor adapter; delete retained recordings per policy.
- **Priority:** High
- **Estimated effort:** M (estimate)

---

## BIO — Part 10: Fruit-fly brain and neuroscience research

**Completion condition:** ZEARN has a research programme that tests biologically inspired approaches rather than merely copying biological diagrams.  
**Phase permissions:** None; large dataset or model downloads need explicit approval.  
**Phase cost/resources:** Possibly large downloads and GPU time; unknown until scoped.  
**Phase rollback:** Research code stays outside the production server.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| BIO-001 | Reading programme | Research | Low | L | - |
| BIO-002 | Reproduce one published simulation | Research | Low | XL | BIO-001 |
| BIO-003 | Pre-registered engineering hypothesis | Research | Low | L | BIO-002, LRN-006 |
| BIO-004 | Adopt only reproducible gains | Research | Low | M | BIO-003 |

### BIO-001 — Reading programme

- **Phase:** Part 10 · Fruit-fly brain and neuroscience research
- **Description:** FlyWire, sensory, vision, memory, navigation, motor pathways.
- **Current status:** Research
- **Existing evidence:** [None].
- **Dependencies:** -
- **Implementation:** Notes with sources the owner has checked.
- **Affected components:** docs
- **Permissions:** None; large dataset or model downloads need explicit approval.
- **Tests:** Review.
- **Acceptance criteria:** Notes complete.
- **Cost/resources:** Possibly large downloads and GPU time; unknown until scoped.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Research code stays outside the production server.
- **Priority:** Low
- **Estimated effort:** L (estimate)

### BIO-002 — Reproduce one published simulation

- **Phase:** Part 10 · Fruit-fly brain and neuroscience research
- **Description:** FlyBody / NeuroMechFly.
- **Current status:** Research
- **Existing evidence:** [None].
- **Dependencies:** BIO-001
- **Implementation:** Needs approval for downloads and compute.
- **Affected components:** outside server
- **Permissions:** None; large dataset or model downloads need explicit approval.
- **Tests:** Match to paper.
- **Acceptance criteria:** Within stated error.
- **Cost/resources:** Possibly large downloads and GPU time; unknown until scoped. Extra: Possibly large downloads and GPU time.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Research code stays outside the production server.
- **Priority:** Low
- **Estimated effort:** XL (estimate)

### BIO-003 — Pre-registered engineering hypothesis

- **Phase:** Part 10 · Fruit-fly brain and neuroscience research
- **Description:** Metric and baseline fixed first.
- **Current status:** Research
- **Existing evidence:** [None]. A connectome alone does not reproduce a working brain.
- **Dependencies:** BIO-002, LRN-006
- **Implementation:** Write before running.
- **Affected components:** docs
- **Permissions:** None; large dataset or model downloads need explicit approval.
- **Tests:** Frozen holdout.
- **Acceptance criteria:** Result reported either way.
- **Cost/resources:** Possibly large downloads and GPU time; unknown until scoped.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Research code stays outside the production server.
- **Priority:** Low
- **Estimated effort:** L (estimate)

### BIO-004 — Adopt only reproducible gains

- **Phase:** Part 10 · Fruit-fly brain and neuroscience research
- **Description:** Gate to production.
- **Current status:** Research
- **Existing evidence:** [None].
- **Dependencies:** BIO-003
- **Implementation:** Use LRN gate.
- **Affected components:** LRN-008
- **Permissions:** None; large dataset or model downloads need explicit approval.
- **Tests:** Holdout.
- **Acceptance criteria:** Beats baseline.
- **Cost/resources:** Possibly large downloads and GPU time; unknown until scoped.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Research code stays outside the production server.
- **Priority:** Low
- **Estimated effort:** M (estimate)

---

## ROB — Part 11: Robotics and embodied intelligence

**Completion condition:** ZEARN can operate within simulated and eventually physical environments through safe, controlled feedback loops.  
**Phase permissions:** Physical movement is the highest tier: independent safety layer, never model-controlled.  
**Phase cost/resources:** Simulators are mostly free; robots are purchases.  
**Phase rollback:** Hardware disabled by a physical interlock.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| ROB-001 | Simulator choice | Research | Low | M | - |
| ROB-002 | World-state model and planning | Not started | Low | XL | ROB-001, SNS-006 |
| ROB-003 | Deterministic motor layer and independent safety | Not started | Low | XL | ROB-001 |
| ROB-004 | Adapters, fault detection, recovery | Not started | Low | XL | ROB-003 |
| ROB-005 | Safety case and hardware gate | Not started | Low | L | ROB-003 |

### ROB-001 — Simulator choice

- **Phase:** Part 11 · Robotics and embodied intelligence
- **Description:** Compare frameworks by hardware, licence, compatibility, cost.
- **Current status:** Research
- **Existing evidence:** [None].
- **Dependencies:** -
- **Implementation:** Comparison table.
- **Affected components:** docs
- **Permissions:** Physical movement is the highest tier: independent safety layer, never model-controlled.
- **Tests:** Review.
- **Acceptance criteria:** Decision recorded.
- **Cost/resources:** Simulators are mostly free; robots are purchases.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Hardware disabled by a physical interlock.
- **Priority:** Low
- **Estimated effort:** M (estimate)

### ROB-002 — World-state model and planning

- **Phase:** Part 11 · Robotics and embodied intelligence
- **Description:** Sensors to plans.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** ROB-001, SNS-006
- **Implementation:** Defer.
- **Affected components:** proposed
- **Permissions:** Physical movement is the highest tier: independent safety layer, never model-controlled.
- **Tests:** Simulation.
- **Acceptance criteria:** Passes in simulation.
- **Cost/resources:** Simulators are mostly free; robots are purchases.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Hardware disabled by a physical interlock.
- **Priority:** Low
- **Estimated effort:** XL (estimate)

### ROB-003 — Deterministic motor layer and independent safety

- **Phase:** Part 11 · Robotics and embodied intelligence
- **Description:** AI plans; deterministic controller acts.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** ROB-001
- **Implementation:** Separate process.
- **Affected components:** proposed
- **Permissions:** Physical movement is the highest tier: independent safety layer, never model-controlled.
- **Tests:** Fault injection.
- **Acceptance criteria:** AI cannot bypass limits.
- **Cost/resources:** Simulators are mostly free; robots are purchases.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Hardware disabled by a physical interlock.
- **Priority:** Low
- **Estimated effort:** XL (estimate)

### ROB-004 — Adapters, fault detection, recovery

- **Phase:** Part 11 · Robotics and embodied intelligence
- **Description:** Robot communication.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** ROB-003
- **Implementation:** Defer.
- **Affected components:** proposed
- **Permissions:** Physical movement is the highest tier: independent safety layer, never model-controlled.
- **Tests:** Simulation.
- **Acceptance criteria:** Faults handled.
- **Cost/resources:** Simulators are mostly free; robots are purchases.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Hardware disabled by a physical interlock.
- **Priority:** Low
- **Estimated effort:** XL (estimate)

### ROB-005 — Safety case and hardware gate

- **Phase:** Part 11 · Robotics and embodied intelligence
- **Description:** Hardware only after validation.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** ROB-003
- **Implementation:** Written safety case.
- **Affected components:** docs
- **Permissions:** Physical movement is the highest tier: independent safety layer, never model-controlled.
- **Tests:** Review.
- **Acceptance criteria:** Signed off before hardware.
- **Cost/resources:** Simulators are mostly free; robots are purchases.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Hardware disabled by a physical interlock.
- **Priority:** Low
- **Estimated effort:** L (estimate)

---

## LRN — Part 12: Learning, memory and self-improvement

**Completion condition:** ZEARN improves through measured, controlled learning rather than simply accumulating conversations or changing its own code without verification.  
**Phase permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.  
**Phase cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.  
**Phase rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| LRN-001 | Persistent memory | In progress | High | M | - |
| LRN-002 | Separate user, project and general knowledge | In progress | High | M | LRN-001 |
| LRN-003 | Retrieval with source tracking | In progress | High | M | - |
| LRN-004 | Record outcomes and errors | In progress | Medium | M | - |
| LRN-005 | Development benchmark | Verified | Medium | done | - |
| LRN-006 | Frozen holdout | Verified | High | done | - |
| LRN-007 | Deterministic grounding check | Verified | High | done | - |
| LRN-008 | Promotion gate for machine-derived facts | Verified | High | done | - |
| LRN-009 | Hash-chained audit ledger | Verified | High | done | - |
| LRN-010 | Reusable skills from verified experience | Not started | Low | XL | LRN-006, LRN-014 |
| LRN-011 | Curated learning datasets | In progress | Medium | M | LRN-008 |
| LRN-012 | Evaluate candidate model improvements | Not started | Medium | M | LRN-006 |
| LRN-013 | Specialized training | Research | Low | XL | LRN-012 |
| LRN-014 | Versioning of models, prompts, skills | Not started | Medium | M | - |
| LRN-015 | Rollback on regression | Not started | Medium | M | LRN-014 |
| LRN-016 | Block unverified self-modification | In progress | High | S | - |
| LRN-017 | Real-user question set (>=200) | Blocked | High | M | owner input |
| LRN-018 | Reduce no-evidence leakage | Research | Medium | L | LRN-017 |

### LRN-001 — Persistent memory

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Profiles, summaries, episodic memory.
- **Current status:** In progress
- **Existing evidence:** [V-prior] exists, with consent controls; memory keyed mostly by session_id with legacy layers.
- **Dependencies:** -
- **Implementation:** Account mapping.
- **Affected components:** memorySystem.js, memoryConsent.js
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** Cross-account test.
- **Acceptance criteria:** A cannot read B.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** High
- **Estimated effort:** M (estimate)

### LRN-002 — Separate user, project and general knowledge

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Boundaries.
- **Current status:** In progress
- **Existing evidence:** [Code] knowledge table vs user memory vs project context.
- **Dependencies:** LRN-001
- **Implementation:** Explicit scopes.
- **Affected components:** several
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** Isolation tests.
- **Acceptance criteria:** No leakage.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** High
- **Estimated effort:** M (estimate)

### LRN-003 — Retrieval with source tracking

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Answers cite supporting facts.
- **Current status:** In progress
- **Existing evidence:** [V-now] retrieval on real corpus: held-out recall@6 0.86, MRR 0.69, 6/12 no-evidence questions still return facts; workspace admission tracks claim status/support [Code]. Source URL stored for curiosity facts only. Author-written benchmark; vector search off.
- **Dependencies:** -
- **Implementation:** Add embeddings/reranker (LRN-018); show citations.
- **Affected components:** retrieval.js, retrievalRank.js, workspace.js
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** server/eval/realCorpusBenchmark.mjs
- **Acceptance criteria:** Citations on every knowledge-backed answer.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** High
- **Estimated effort:** M (estimate)

### LRN-004 — Record outcomes and errors

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Trace per turn.
- **Current status:** In progress
- **Existing evidence:** [Code] turnTrace.js; baseline aggregate.
- **Dependencies:** -
- **Implementation:** Persist daily.
- **Affected components:** turnTrace.js, turnBaseline.js
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** tests
- **Acceptance criteria:** Queryable.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### LRN-005 — Development benchmark

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Tuning set.
- **Current status:** Verified
- **Existing evidence:** [V-now] eval/fixtures/retrieval-benchmark.json (58 + 12 no-evidence) and upstream eval/retrievalCases.js; author-written.
- **Dependencies:** -
- **Implementation:** Expand with real questions (LRN-017).
- **Affected components:** server/eval/
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** realCorpusBenchmark.mjs
- **Acceptance criteria:** Runs.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** Recorded above.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** Medium
- **Estimated effort:** done (estimate)

### LRN-006 — Frozen holdout

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Promotion gate not tuned against.
- **Current status:** Verified
- **Existing evidence:** main 1d37848: eval/holdout.js v2026-10-30.1, tests/holdout.test.js forbids copying dev cases; rotation rule in file header.
- **Dependencies:** -
- **Implementation:** Rotate wholesale when exhausted.
- **Affected components:** server/eval/holdout.js
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** tests/holdout.test.js
- **Acceptance criteria:** Passes.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** Recorded above.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** High
- **Estimated effort:** done (estimate)

### LRN-007 — Deterministic grounding check

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Fraction of reply traceable to admitted evidence.
- **Current status:** Verified
- **Existing evidence:** main: grounding.js + tests/grounding.test.js; deliberately not an LLM judge.
- **Dependencies:** -
- **Implementation:** Use as a regression signal.
- **Affected components:** server/grounding.js
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** existing
- **Acceptance criteria:** Passes.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** Recorded above.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** High
- **Estimated effort:** done (estimate)

### LRN-008 — Promotion gate for machine-derived facts

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Quarantine until reviewed.
- **Current status:** Verified
- **Existing evidence:** main: promotionGate.js (reviewer, reason, evidence required) + tests.
- **Dependencies:** -
- **Implementation:** Keep.
- **Affected components:** server/promotionGate.js
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** existing
- **Acceptance criteria:** Passes.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** Recorded above.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** High
- **Estimated effort:** done (estimate)

### LRN-009 — Hash-chained audit ledger

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Tamper-evident promote/reject/rollback log.
- **Current status:** Verified
- **Existing evidence:** main: auditLedger.js + tests; tamper-evident, not tamper-proof (stated in file).
- **Dependencies:** -
- **Implementation:** Extend to tool actions (DEV-011).
- **Affected components:** server/auditLedger.js
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** existing
- **Acceptance criteria:** verifyChain passes.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** Recorded above.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** High
- **Estimated effort:** done (estimate)

### LRN-010 — Reusable skills from verified experience

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Skill pipeline.
- **Current status:** Not started
- **Existing evidence:** [V-prior] none found; do not add before versioning.
- **Dependencies:** LRN-006, LRN-014
- **Implementation:** Defer.
- **Affected components:** proposed
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** Holdout.
- **Acceptance criteria:** Promote only if it passes.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** Low
- **Estimated effort:** XL (estimate)

### LRN-011 — Curated learning datasets

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Bounded curiosity engine.
- **Current status:** In progress
- **Existing evidence:** [V-prior] 5 sources -> 3 validated claims -> 3 facts in one cycle; quality across cycles not shown. Facts now enter unverified.
- **Dependencies:** LRN-008
- **Implementation:** Track yield per cycle.
- **Affected components:** server/curiosityEngine.js
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** Cycle test.
- **Acceptance criteria:** Yield recorded.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### LRN-012 — Evaluate candidate model improvements

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** A/B on a frozen set.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** LRN-006
- **Implementation:** Harness.
- **Affected components:** proposed
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** Holdout.
- **Acceptance criteria:** Decision rule written.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### LRN-013 — Specialized training

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Only if retrieval and prompting plateau.
- **Current status:** Research
- **Existing evidence:** [None].
- **Dependencies:** LRN-012
- **Implementation:** Needs owner approval for spend and downloads.
- **Affected components:** outside server
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** Holdout.
- **Acceptance criteria:** Beats baseline.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval. Extra: GPU time.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** Low
- **Estimated effort:** XL (estimate)

### LRN-014 — Versioning of models, prompts, skills

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Every answer records versions.
- **Current status:** Not started
- **Existing evidence:** [None]; selfModel.js and modelRegistry.js are descriptive.
- **Dependencies:** -
- **Implementation:** Version fields in trace.
- **Affected components:** turnTrace.js
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** Test.
- **Acceptance criteria:** Version visible in trace.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### LRN-015 — Rollback on regression

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** One command restores previous version.
- **Current status:** Not started
- **Existing evidence:** Ledger records rollback entries; no restore command verified [Code].
- **Dependencies:** LRN-014
- **Implementation:** Snapshot + restore.
- **Affected components:** proposed
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** Drill.
- **Acceptance criteria:** Restore passes.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### LRN-016 — Block unverified self-modification

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** No path from learning to code changes.
- **Current status:** In progress
- **Existing evidence:** Policy plus promotion gate for facts only; no code-writing tool in the learning loop [V-prior].
- **Dependencies:** -
- **Implementation:** Assert in a test.
- **Affected components:** proposed test
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** Static check.
- **Acceptance criteria:** Test fails if a write tool appears.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** High
- **Estimated effort:** S (estimate)

### LRN-017 — Real-user question set (>=200)

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** Questions your users actually ask.
- **Current status:** Blocked
- **Existing evidence:** Needs your questions; not obtainable from the repo.
- **Dependencies:** owner input
- **Implementation:** Collect, label, split into dev and frozen.
- **Affected components:** server/eval/
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** Benchmark run.
- **Acceptance criteria:** Numbers on real traffic.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** High
- **Estimated effort:** M (estimate)

### LRN-018 — Reduce no-evidence leakage

- **Phase:** Part 12 · Learning, memory and self-improvement
- **Description:** 6/12 off-topic questions still return facts.
- **Current status:** Research
- **Existing evidence:** [V-now] measured; lexical ranking cannot tell topically adjacent facts from answers.
- **Dependencies:** LRN-017
- **Implementation:** Try embeddings and a reranker; compare on the frozen holdout.
- **Affected components:** retrievalRank.js, knowledgeLoader.js
- **Permissions:** Learning writes only to the unverified quarantine until a reviewer promotes it.
- **Tests:** Holdout.
- **Acceptance criteria:** Leak rate below a stated threshold without hurting recall.
- **Cost/resources:** Mostly developer and reviewer time; training would need GPUs and approval. Extra: Embedding model cost or RAM.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Ledger records promote/reject/rollback; restore previous knowledge snapshot (restore command not yet verified).
- **Priority:** Medium
- **Estimated effort:** L (estimate)

---

## SEC — Part 13: Security, permissions and governance

**Completion condition:** ZEARN cannot exceed the permissions granted to it, and consequential actions are visible, controlled and auditable.  
**Phase permissions:** Security configuration (Cloudflare) is owner-only.  
**Phase cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.  
**Phase rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| SEC-001 | Central permission manager | In progress | Critical | L | - |
| SEC-002 | Permission tiers | In progress | High | M | SEC-001 |
| SEC-003 | Ask before restricted access | In progress | High | M | SEC-001 |
| SEC-004 | Ask before send, publish, deploy, push | In progress | High | M | SEC-001 |
| SEC-005 | Stronger confirmation for destructive or financial actions | Not started | High | S | SEC-004 |
| SEC-006 | Permission revocation | In progress | Medium | S | SEC-001 |
| SEC-007 | Secure device pairing | Not started | High | L | SEC-001 |
| SEC-008 | Encrypt stored credentials at rest | In progress | High | S | - |
| SEC-009 | Isolate project execution | In progress | Critical | L | - |
| SEC-010 | Audit log coverage | In progress | High | M | - |
| SEC-011 | Camera and microphone activity indicators | Not started | High | S | - |
| SEC-012 | Prompt-injection defences | In progress | Critical | M | - |
| SEC-013 | Prompt-injection red-team set | Not started | High | M | SEC-012 |
| SEC-014 | Cloudflare rate limits | Blocked | High | S | owner dashboard |
| SEC-015 | Bot protection and OWASP WAF | Blocked | Medium | S | SEC-014 |
| SEC-016 | False-positive testing | Not started | Medium | S | SEC-014 |
| SEC-017 | Dependency scanning in CI | Not started | High | S | FND-009 |
| SEC-018 | Secret scanning | Not started | Medium | S | - |
| SEC-019 | Tenant isolation tests | In progress | High | M | - |
| SEC-020 | Credentialed http_api calls need approval | Verified | High | done | - |
| SEC-021 | Durable rate limiting | In progress | Medium | M | - |
| SEC-022 | MFA delivery | Not started | Medium | M | - |

### SEC-001 — Central permission manager

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** One policy service for every feature.
- **Current status:** In progress
- **Existing evidence:** [Code] permissions only inside the tool gateway; not applied to projects, voice, vision.
- **Dependencies:** -
- **Implementation:** Extract policy module; every feature calls it.
- **Affected components:** proposed: server/permissions.js
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Policy tests.
- **Acceptance criteria:** Unclassified action is denied.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** Critical
- **Estimated effort:** L (estimate)

### SEC-002 — Permission tiers

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Read-only / reversible / high-impact.
- **Current status:** In progress
- **Existing evidence:** [Code] tools carry risk low/medium/high.
- **Dependencies:** SEC-001
- **Implementation:** Define tiers for all 16 permission types (section 14).
- **Affected components:** mcpGateway.js
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Table-driven test.
- **Acceptance criteria:** Every tool classified.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** M (estimate)

### SEC-003 — Ask before restricted access

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Approvals.
- **Current status:** In progress
- **Existing evidence:** [V-prior] approval tables and routes.
- **Dependencies:** SEC-001
- **Implementation:** E2E.
- **Affected components:** mcpGateway.js
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** E2E.
- **Acceptance criteria:** Blocked until approved.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** M (estimate)

### SEC-004 — Ask before send, publish, deploy, push

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** No bypass.
- **Current status:** In progress
- **Existing evidence:** No deploy or push tool exists yet; gate must exist first.
- **Dependencies:** SEC-001
- **Implementation:** Add to the policy module.
- **Affected components:** proposed
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Bypass tests.
- **Acceptance criteria:** No path skips approval.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** M (estimate)

### SEC-005 — Stronger confirmation for destructive or financial actions

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Typed confirmation.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SEC-004
- **Implementation:** Add tier.
- **Affected components:** proposed
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Test.
- **Acceptance criteria:** Cannot be auto-approved.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** S (estimate)

### SEC-006 — Permission revocation

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Revoke.
- **Current status:** In progress
- **Existing evidence:** [Code] permission set/remove.
- **Dependencies:** SEC-001
- **Implementation:** E2E.
- **Affected components:** mcpGateway.js
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Test.
- **Acceptance criteria:** Revoked blocks next call.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** Medium
- **Estimated effort:** S (estimate)

### SEC-007 — Secure device pairing

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Keys, short-lived codes.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SEC-001
- **Implementation:** Design before DEV.
- **Affected components:** proposed
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Test.
- **Acceptance criteria:** Revocable.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** L (estimate)

### SEC-008 — Encrypt stored credentials at rest

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Tool credentials were plain JSONB.
- **Current status:** In progress
- **Existing evidence:** [V-now] secretBox.js (AES-256-GCM, random IV, authenticated) wired into registerServer/getServer; 10 unit tests; on Postgres 16 the raw row held only enc:v1:… with no plaintext, a legacy plaintext row upgraded itself on first read, no key set = stored as before, encrypted row without key = clear error. Inactive until ZEARN_SECRET_KEY is set on Render (owner action). No key rotation. Protects a DB dump, not a compromised server. Not enabled in production yet.
- **Dependencies:** -
- **Implementation:** Owner sets ZEARN_SECRET_KEY (64 random hex chars) on Render; later add key rotation.
- **Affected components:** server/secretBox.js, server/mcpGateway.js
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** tests/secretBox.test.js + [V-now] DB check
- **Acceptance criteria:** With the key set, no credential appears in plaintext in the database.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** S (estimate)

### SEC-009 — Isolate project execution

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** No host execution path.
- **Current status:** In progress
- **Existing evidence:** [V-prior] external sandboxes opt-in.
- **Dependencies:** -
- **Implementation:** Assert no local exec in code.
- **Affected components:** runtime adapters
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Static + runtime test.
- **Acceptance criteria:** None found.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** Critical
- **Estimated effort:** L (estimate)

### SEC-010 — Audit log coverage

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** All consequential actions logged.
- **Current status:** In progress
- **Existing evidence:** [V-prior] tool audit table; knowledge ledger (LRN-009).
- **Dependencies:** -
- **Implementation:** Cover project runs, admin actions.
- **Affected components:** several
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Coverage test.
- **Acceptance criteria:** Each action has a row.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** M (estimate)

### SEC-011 — Camera and microphone activity indicators

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Always visible.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** -
- **Implementation:** Badge.
- **Affected components:** client/
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Browser.
- **Acceptance criteria:** Present.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** S (estimate)

### SEC-012 — Prompt-injection defences

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Untrusted text cannot drive tools.
- **Current status:** In progress
- **Existing evidence:** main 6eb9fcd: credential-bearing tools need approval on turns that used untrusted web content; web evidence labelled untrusted; [V-now] tool-call cap. No systematic red-team run.
- **Dependencies:** -
- **Implementation:** SEC-013.
- **Affected components:** mcpGateway.js, index.js
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Red-team set.
- **Acceptance criteria:** Zero unapproved calls.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** Critical
- **Estimated effort:** M (estimate)

### SEC-013 — Prompt-injection red-team set

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** >=50 injections.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SEC-012
- **Implementation:** Fixtures and a runner.
- **Affected components:** proposed: server/eval/injection
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Run in CI.
- **Acceptance criteria:** All blocked.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** M (estimate)

### SEC-014 — Cloudflare rate limits

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Login, register, reset, AI endpoints.
- **Current status:** Blocked
- **Existing evidence:** Cannot access Cloudflare. App has an in-process limiter (login 8/10 min/IP; resets on restart, per instance) [Code].
- **Dependencies:** owner dashboard
- **Implementation:** Owner sets rules; log-only first.
- **Affected components:** Cloudflare
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Real-user flows.
- **Acceptance criteria:** Rules on, no false blocks.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** S (estimate)

### SEC-015 — Bot protection and OWASP WAF

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Managed rules.
- **Current status:** Blocked
- **Existing evidence:** Same.
- **Dependencies:** SEC-014
- **Implementation:** Owner configures.
- **Affected components:** Cloudflare
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Flows.
- **Acceptance criteria:** No false positives.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** Medium
- **Estimated effort:** S (estimate)

### SEC-016 — False-positive testing

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Legit users pass.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** SEC-014
- **Implementation:** Script real flows.
- **Affected components:** proposed
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Run.
- **Acceptance criteria:** All pass.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** Medium
- **Estimated effort:** S (estimate)

### SEC-017 — Dependency scanning in CI

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** npm audit gate.
- **Current status:** Not started
- **Existing evidence:** [None] in workflow.
- **Dependencies:** FND-009
- **Implementation:** Add `npm audit --omit=dev --audit-level=high` after FND-009 clears the backlog.
- **Affected components:** deploy.yml
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** CI.
- **Acceptance criteria:** Fails on new high.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** S (estimate)

### SEC-018 — Secret scanning

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Block committed keys.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** -
- **Implementation:** Enable GitHub secret scanning; add pattern check to safe-deploy.
- **Affected components:** repo settings
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Test.
- **Acceptance criteria:** Seeded secret caught.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** Medium
- **Estimated effort:** S (estimate)

### SEC-019 — Tenant isolation tests

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Account A cannot reach B.
- **Current status:** In progress
- **Existing evidence:** [V-prior] tests/authorization.test.js; route-wide adversarial coverage incomplete.
- **Dependencies:** -
- **Implementation:** Route inventory test.
- **Affected components:** server/test/
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Generated.
- **Acceptance criteria:** Every route covered.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** M (estimate)

### SEC-020 — Credentialed http_api calls need approval

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** Resolved decision.
- **Current status:** Verified
- **Existing evidence:** main 6eb9fcd: http_api.get is medium risk; tools carrying stored credentials escalate on untrusted turns (tests/mcpHttpApiPath.test.js).
- **Dependencies:** -
- **Implementation:** Keep.
- **Affected components:** mcpGateway.js
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** existing
- **Acceptance criteria:** Passes.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** Recorded above.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** High
- **Estimated effort:** done (estimate)

### SEC-021 — Durable rate limiting

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** In-process limiter resets on restart and does not share across instances.
- **Current status:** In progress
- **Existing evidence:** [Code].
- **Dependencies:** -
- **Implementation:** Move to Cloudflare (SEC-014) or a shared store.
- **Affected components:** server/index.js
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Restart test.
- **Acceptance criteria:** Limit survives restart.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### SEC-022 — MFA delivery

- **Phase:** Part 13 · Security, permissions and governance
- **Description:** MFA returns 501.
- **Current status:** Not started
- **Existing evidence:** [V-prior] explicitly unimplemented.
- **Dependencies:** -
- **Implementation:** Choose channel.
- **Affected components:** auth.js
- **Permissions:** Security configuration (Cloudflare) is owner-only.
- **Tests:** Test.
- **Acceptance criteria:** Works or is removed from UI.
- **Cost/resources:** Mostly free tiers; WAF/bot features may need a paid Cloudflare plan.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Security rules deploy in log-only mode first; each rule has a one-click disable.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

---

## OPS — Part 14: Deployment, scalability and operational reliability

**Completion condition:** ZEARN can operate reliably within the user's available hardware and budget while supporting future growth.  
**Phase permissions:** Hosting dashboards are owner-only.  
**Phase cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.  
**Phase rollback:** Redeploy the previous Render/Pages build; restore the database from backup.

| ID | Feature | Status | Priority | Effort | Depends on |
|---|---|---|---|---|---|
| OPS-001 | Provider health monitoring | In progress | High | M | - |
| OPS-002 | Readiness and failure detection | In progress | Medium | M | - |
| OPS-003 | Backup and restore drill | Blocked | High | M | owner DB access |
| OPS-004 | Deployment verification | In progress | High | S | FND-005 |
| OPS-005 | Rollback procedure | Not started | High | S | OPS-004 |
| OPS-006 | Server-side usage analytics | In progress | Medium | M | FND-010 |
| OPS-007 | Per-turn cost ledger | Not started | High | M | FND-010 |
| OPS-008 | Local and cloud environments | In progress | Medium | M | - |
| OPS-009 | One installation and maintenance guide | In progress | Low | S | - |
| OPS-010 | Local model gateway end to end | In progress | Medium | M | FND-014 |
| OPS-011 | Structured logging | In progress | Medium | M | - |
| OPS-012 | Multi-instance safety | Not started | Medium | L | FND-013 |

### OPS-001 — Provider health monitoring

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** Know which providers work.
- **Current status:** In progress
- **Existing evidence:** [V-prior] diagnostics distinguish configured vs tested; no live production probe inspected.
- **Dependencies:** -
- **Implementation:** Alert when all fail.
- **Affected components:** aiDiagnostics.js
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** Probe test.
- **Acceptance criteria:** Alert fires.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** High
- **Estimated effort:** M (estimate)

### OPS-002 — Readiness and failure detection

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** Dependency-aware /health.
- **Current status:** In progress
- **Existing evidence:** [V-prior] /health answers without DB (main commit message).
- **Dependencies:** -
- **Implementation:** Report DB and provider state.
- **Affected components:** index.js
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** Test.
- **Acceptance criteria:** Degraded state visible.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### OPS-003 — Backup and restore drill

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** Prove restore works.
- **Current status:** Blocked
- **Existing evidence:** No DB access.
- **Dependencies:** owner DB access
- **Implementation:** Owner or read access.
- **Affected components:** DB
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** Drill.
- **Acceptance criteria:** Restore passes, dated.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** High
- **Estimated effort:** M (estimate)

### OPS-004 — Deployment verification

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** Deployed SHA equals pushed SHA.
- **Current status:** In progress
- **Existing evidence:** [V-prior] checked manually; Render exposes a release revision (releaseRevision.js).
- **Dependencies:** FND-005
- **Implementation:** Pipeline step compares.
- **Affected components:** deploy.yml
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** CI.
- **Acceptance criteria:** Mismatch fails.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** High
- **Estimated effort:** S (estimate)

### OPS-005 — Rollback procedure

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** One-step rollback on Render and Pages.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** OPS-004
- **Implementation:** Write and rehearse.
- **Affected components:** docs
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** Drill.
- **Acceptance criteria:** Rehearsed.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** High
- **Estimated effort:** S (estimate)

### OPS-006 — Server-side usage analytics

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** Real numbers, not browser guesses.
- **Current status:** In progress
- **Existing evidence:** [V-prior] some admin panels are browser telemetry.
- **Dependencies:** FND-010
- **Implementation:** Use baseline endpoint.
- **Affected components:** admin UI
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** Check.
- **Acceptance criteria:** Panels backed by endpoints.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### OPS-007 — Per-turn cost ledger

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** Budget per provider.
- **Current status:** Not started
- **Existing evidence:** [None].
- **Dependencies:** FND-010
- **Implementation:** Token counts x price table.
- **Affected components:** proposed
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** Unit.
- **Acceptance criteria:** Cost per turn recorded.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** High
- **Estimated effort:** M (estimate)

### OPS-008 — Local and cloud environments

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** Both run.
- **Current status:** In progress
- **Existing evidence:** [Code] Dockerfile, start scripts.
- **Dependencies:** -
- **Implementation:** Fresh-machine install.
- **Affected components:** scripts
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** Clean VM.
- **Acceptance criteria:** Install passes.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### OPS-009 — One installation and maintenance guide

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** Several overlapping guides.
- **Current status:** In progress
- **Existing evidence:** [Code] SETUP_GUIDE.md, RUN_LOCAL.md, INSTALL_AND_START.bat, ...
- **Dependencies:** -
- **Implementation:** Consolidate.
- **Affected components:** docs
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** Fresh read-through.
- **Acceptance criteria:** One guide.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** Low
- **Estimated effort:** S (estimate)

### OPS-010 — Local model gateway end to end

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** Production to PC request.
- **Current status:** In progress
- **Existing evidence:** [V-prior] gateway exists; successful request not shown; PC had under 1 GB free RAM when last checked.
- **Dependencies:** FND-014
- **Implementation:** One request when resources allow.
- **Affected components:** server/localModelGateway.js
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** Smoke test.
- **Acceptance criteria:** Request succeeds.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### OPS-011 — Structured logging

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** Machine-readable logs.
- **Current status:** In progress
- **Existing evidence:** [V-prior] request logs and provider traces.
- **Dependencies:** -
- **Implementation:** Fields and levels.
- **Affected components:** index.js
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** Check.
- **Acceptance criteria:** Queryable.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** Medium
- **Estimated effort:** M (estimate)

### OPS-012 — Multi-instance safety

- **Phase:** Part 14 · Deployment, scalability and operational reliability
- **Description:** In-memory previews, limiter, baseline are per instance.
- **Current status:** Not started
- **Existing evidence:** [V-prior] "process restart loses sessions".
- **Dependencies:** FND-013
- **Implementation:** Shared store when scaling beyond one instance.
- **Affected components:** several
- **Permissions:** Hosting dashboards are owner-only.
- **Tests:** Two-instance test.
- **Acceptance criteria:** Consistent.
- **Cost/resources:** Render, Cloudflare, database and model providers; budgets must be set per provider.
- **Evidence (completion):** None yet. Record commits, test output and screenshots here when the task completes.
- **Rollback:** Redeploy the previous Render/Pages build; restore the database from backup.
- **Priority:** Medium
- **Estimated effort:** L (estimate)

## 20. Simulation and experimentation engine (SIM)

**Capability status:** First marketplace model and API in progress; broad engine remains proposed. Design contract: [`ZEARN_SIMULATION_ENGINE.md`](../architecture/ZEARN_SIMULATION_ENGINE.md); first API: [`SIMULATION_API.md`](../../server/SIMULATION_API.md).

| ID | Task | Status | Priority | Effort | Depends |
|---|---|---|---|---|---|
| SIM-001 | Experiment contracts, model registry, owner scope, budgets and cancellation | In progress | High | M | FND-001, SEC-001 |
| SIM-002 | Seeded deterministic runner, scenario validation and provenance | In progress | High | M | SIM-001 |
| SIM-003 | Baseline, boundary, failure and sampled scenario planner | In progress | High | M | SIM-002 |
| SIM-004 | Queue/workflow/availability/cost model family with uncertainty reporting | In progress | High | M | SIM-002, SIM-003 |
| SIM-005 | Result verifier and honest report distinguishing assumptions, simulations and measurements | In progress | High | M | SIM-004 |
| SIM-006 | Isolated software-under-test adapter using existing project runtime gates | In progress | Medium | L | SIM-001, SIM-005, project runtime safety tasks |
| SIM-007 | Competing designs, red-team scenarios and independent shared-metric scoring | Not started | Medium | L | SIM-005, agent governance tasks |
| SIM-008 | Reviewed experience-memory integration and later specialist model adapters | In progress | Low | L | SIM-005, memory scope and evaluation tasks |

### SIM-001 — Experiment contracts and governance

- **Phase:** Cross-cutting capability; integrates with the cognitive brain and existing project/runtime workflow.
- **Status:** In progress; owner-scoped persisted marketplace experiments now support an optional, owner-validated project association, project-filtered history and cooperative owner-requested cancellation recorded in the database. A durable queue, crash recovery, scheduling and cross-worker quotas are not.
- **Implementation:** Extend the first `marketplace-operations` model with a versioned experiment registry, durable scheduling and per-owner budgets before enabling more expensive model families. Current inline model has a hard input work-unit ceiling and cooperative cancellation.
- **Permissions:** Owner-scoped read/write; compute/network execution denied by default. Any external runtime remains explicitly opted in and capped.
- **Tests:** Validate authorization, malformed/bounded inputs, deterministic reruns, budget exhaustion, cancellation, model-version provenance and tenant isolation.
- **Acceptance criteria:** An experiment can be created, validated, run within a hard budget, cancelled, retrieved by its owner and reproduced from its stored input snapshot; another owner cannot access it.
- **Cost/resources:** Local deterministic models first; explicit limits before any hosted model/runtime use.
- **Evidence (completion):** None yet. Record implementation and verification evidence when scheduled.
- **Rollback:** Disable experiment routes/worker and preserve versioned result records for inspection.
- **Priority:** High
- **Estimated effort:** M (estimate)

### Current simulation delivery checkpoint

- **Implemented in the marketplace slice:** model metadata registry; owner-scoped run/list/get/verify routes; deterministic seed and input snapshot; hard work/runtime bounds; baseline, demand-boundary and event-stress planning; paired scenario deltas; normalized ranking over submitted alternatives; hash and derived-report verification.
- **SIM-001/002 remain in progress:** experiments still run inline without crash recovery or cross-worker execution quotas. Owner-scoped cancellation persists a request and active runners poll it. Runs can link to an owner-validated project and history can be filtered to that scope.
- **SIM-003/004 remain in progress:** planner is deterministic and bounded; the model covers marketplace arrivals, cancellations, collection/payment failures, managed capacity/backlog and costs. Sampling/adaptive selection, general availability/queue families and broader business actors remain open.
- **SIM-005 remains in progress:** saved verification recomputes ranking and sensitivity from saved means. Raw trials are not retained, so it cannot independently recompute statistical summaries or validate the model scientifically.
- **SIM-006/007/008:** Owner-scoped project test measurements now use the existing opt-in sandbox selector and persist separately from modeled simulations. They do not yet share a common lifecycle or replay contract. Alternatives are caller-supplied and independently scored; no competing AI teams run. SIM-008 now supports explicit review and project-scoped findings: a saved simulation must pass integrity/derived-report checks, the reviewer must acknowledge the conditional model, and the finding expires after 90 days. Active findings are provided only to later builds in that project as untrusted evidence. No automatic promotion occurs. Red-team scenarios and independent shared-metric scoring across competing agents remain open under SIM-007.
