# ZEARN — Implementation Log

Append-only. Each entry records what changed and the evidence. Do not edit past entries; add a correction entry instead.

| Date | Change | Tasks | Evidence | Limits |
|---|---|---|---|---|
| 2026-10-29 | Independent examination report with F-01..F-12 | FND-001, FND-003 | `docs/audit/ZEARN_EXAMINATION_2026-10-29.md`; benchmark scripts | Throwaway DB, author-written fixtures |
| 2026-10-30 | Evidence workspace, grounding, frozen holdout, promotion gate, audit ledger (main `1d37848`) | LRN-006..009, AGT-006, AGT-008 | tests on main; re-run in [V-now] suites | Ledger is tamper-evident only |
| 2026-10-30 | Examination fixes (main `6eb9fcd`): one prompt budget, ranking query, fact filter, `http_api` validation and approvals, CI gating | FND-005, TOOL-005, SEC-012, SEC-020 | commit message: core 130/130, project 252/252; ranking query [V-now] on Postgres 16, no fallback warning | CI run not observed |
| 2026-10-30 | Workspace redesign and page-pair fix (main `c8fc950`) | UI-001, UI-009, UI-010, FND-011 (partial) | commit message: 61/61 desktop, 58/58 mobile headless checks on a mock API | No real login or device; 8 pairs still differ |
| 2026-10-30 | Wide gated retrieval pool, `selectChatKnowledge`, opt-in real-corpus benchmark (branch) | LRN-003, LRN-005 | [V-now] dev recall@6 0.90; held-out 0.79 → 0.89 before merge, 0.86 after merge with main | Author-written questions |
| 2026-10-30 | Safe deploy script (branch) | FND-008 | 4 unit tests; blocks dirty tree on a real run | Push path not exercised |
| 2026-10-30 | Non-breaking dependency fixes (branch) | FND-009 | `npm audit` 12 → 8, 0 critical; suite green | 4 high remain |
| 2026-10-30 | Turn baseline + admin endpoint (branch) | FND-010 | 3 tests + route guard test | In memory, no cost data |
| 2026-10-31 | MCP secret-field hiding from registry; tool-call validation and cap (branch) | TOOL-006, TOOL-007 | 9 tests; SQL on Postgres 16 | Secrets still unencrypted at rest |
| 2026-10-31 | Merge of main into the branch; kept main's validator, removed my duplicate | TOOL-005 | `npm test` green after merge | PR #3 pending owner |
| 2026-10-31 | Encrypted tool credentials at rest (AES-256-GCM), opt-in via ZEARN_SECRET_KEY | SEC-008 | 10 unit tests; Postgres 16 check: no plaintext in raw row, legacy row upgraded, no-key and missing-key paths behave as designed | Not enabled in production; no key rotation |
| 2026-10-31 | Page-pair report (`npm run pages:check`), comparison module, fix.cjs overwrite warning | FND-011 | 6 tests; report shows 3 identical, 8 differ, 2 high risk (admin, vision-panel) | Reconciliation needs owner decision |
| 2026-10-31 | PR #3 merged to main at merge commit 65f76e9. It contained the work up to 4a2c2e5 only; the blueprint, portable test runner, credential encryption and page-pair report were pushed afterwards and are NOT on main. Re-submitted as a follow-up branch | FND-004, FND-006, SEC-008 | `git log origin/main..branch` shows 3 commits; 10 files absent from main | Credential encryption is inactive in production until the follow-up merges |
| 2026-10-31 | Reconciled admin.html, vision-panel.html, zearn-monitor.html (client is source); added tests/pageSync.test.js as a ratchet | FND-011 | `npm run pages:check`: 6 identical, 5 differ, 0 high risk; npm test 446 pass/1 skip, test:core 192 pass | 5 pairs need owner review |
| 2026-10-31 | Portable test runner; duplicate CI step removed; this blueprint | FND-006, FND-005, FND-004 | `npm test` 420 pass / 1 skip; `test:core` 166 pass; `node --test tests/` fails on Node 22 (reproduced), runner fixes it | Not run on Windows or Node 20 |

## Corrections
- 2026-10-31: An earlier roadmap row called `fix.cjs` possibly dead code. It is a CI build step (copies pages to `client/`, stamps the service worker). Corrected in FND-012.
- 2026-10-31: An earlier note said the credentialed `http_api` GET risk level was undecided. Main made `http_api.get` medium risk and escalates credentialed tools on untrusted turns (SEC-020).
