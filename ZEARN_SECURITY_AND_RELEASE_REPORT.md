# ZEARN Security and Release Report

**Date:** 2026-10-31
**Release state:** revision 2 (`ba1a978`, side rail, phone default and service-worker stamping) is **RELEASED** to production on 2026-10-31, pushed to `main` with explicit owner authorization; revision 1 was `4b39a22`. Both production surfaces serve revision 2 (verification in §7). CI/CD runs on push; its job-level status cannot be read from this machine (`gh` unauthenticated; the repository API returns 404 unauthenticated), so production content is the direct evidence.
**Evidence labels:** [CODE] source inspection, [TEST] automated runner, [MEASURED] browser, [PROD] live production response, [NOT RUN] untested, [BLOCKED] cannot be verified from this environment.

## 1. Security baseline (verified present)

| Control | State | Evidence |
|---|---|---|
| Identity on project routes | Every project endpoint passes `resolveConversationIdentity`; `ownerKey` comes from the verified conversation, never the request body | [CODE] `server/index.js`, `projectSourceRoutes.js`, `projectRunRoutes.js` |
| Ownership scoping | Project, run, task and source queries filter by owner; cross-owner reads return not-found | [CODE]; [TEST] `projectStore`, `projectSourceRoutes` |
| Path safety | Generated paths normalised; absolute paths, `..`, NUL and credential files rejected | [CODE] `projectBuilder.js`; [TEST] |
| Secret scanning | Generated files scanned before export/hosting; `.env.example` carries names, not values | [CODE] `projectSecretScan.js`; [TEST] 10 tests |
| Preview isolation | Static preview is in-RAM with a CSP sandbox and `connect-src 'none'`; no server secrets or internal hosts | [CODE] `projectPreview.js`, `serverPatch.js` |
| Execution gate | Runs require `ZEARN_PROJECT_EXECUTION_ENABLED`, a positive budget and free concurrency; commands restricted to an allow-list | [CODE] `projectRuntimeSelector.js`, `projectRuntimeExecution.js`; [TEST] |
| Run text redaction | Run summaries and logs pass through `redactProjectRunText` | [CODE] `projectRunStore.js`; [TEST] |
| No generated code on the host | The Express process never executes project output; execution is delegated to E2B/Daytona adapters | [CODE] |
| Autonomous-action limits | No autonomous change to security, permissions, secrets or spending; external/financial/public actions require confirmation | [CODE] policy prompts; enforcement is prompt/policy-level, not a hard interlock |
| MCP path-escape guard | `http_api` tool blocks path escape | [CODE]; prior fix recorded in repository history |

## 2. Phase 1 security impact

Phase 1 changed only the presentation shell and the service-worker build stamping.

- **New network calls: none.** `syncAppViewport()` reads `visualViewport` locally. [CODE]
- **New endpoints: none.** No route, table, provider or secret changed. [CODE]
- **New input handling: none.** The only new event listeners are `resize`, `orientationchange` and visual-viewport `resize`/`scroll`, all of which call the same local function. [CODE]
- **URL state:** the workspace pane is written to the hash (`pane=` for every non-empty pane, previously omitted for Progress), and a phone reading no pane or `pane=progress` replaces it with `pane=ask`. This is client-side routing state only; it is not sent to the server, and no server behaviour keys off it. [CODE]
- **Service worker:** the build now writes a new cache version on every client publish. This changes only the cache-busting string and the file's provenance (generated in the client job, not copied verbatim); the caching strategy and fetch handling are unchanged. No new origin or scope. [CODE]
- **Deploy integrity:** `client/index.html` and `server/index.html` are byte-identical, so `fix.cjs` cannot reintroduce an older page. Verified with `cmp`. [TEST]
- **Residual risk:** none introduced beyond the existing single-file client model. The earlier 40 px rail trade-off is gone: revision 2 uses a 60 px rail with 56 px labelled buttons at every width.

## 3. Open security findings (carried from the audit)

| ID | Finding | Severity | Status |
|---|---|---|---|
| F-14 | Two incompatible `mcp_audit_log` definitions; audit writes may be silently dead | High | **BLOCKED** — needs the owner to choose the canonical schema; file/terminal auditing depends on it |
| S-01 | `origin` remote URL embeds a plaintext GitHub PAT | High | **OWNER ACTION** — rotate the token and reset the remote to `https://github.com/zealmugumya-creator/ZEARN-AI.git`; not changed here because git config must not be edited unilaterally |
| S-02 | CI has no `npm audit --omit=dev` step | Medium | Planned for Phase 7; no vulnerability claim is made because the check was **not run** |
| S-03 | Dependency vulnerability status unknown | Medium | [NOT RUN] — no audit result at this commit |
| S-04 | Cloudflare bot/WAF rules cannot be inspected from this machine | Medium | [BLOCKED] — requires dashboard access |
| S-05 | No token/cost totals per conversation | Medium | PARTIAL — recorded only where providers report usage |
| S-06 | Preview of non-Vite stacks unavailable | Low | Documented limitation, Phase 3 |
| S-07 | No file-write API means no cross-owner write tests yet | — | Not a vulnerability; a missing capability. Phase 2 will add the tests with the feature, not after it |

No new critical or high finding was introduced by the work reported here.

## 4. Release status

| Item | State |
|---|---|
| Commit created for Phase 1 revision 1 | **Yes** — `4b39a22`, on `main` |
| Push to `main` (revision 1) | **Yes** — `7fdf563..4b39a22` |
| Commit created for revision 2 | **Yes** — `ba1a978`, on `main` |
| Push to `main` (revision 2) | **Yes** — `0d1304a..ba1a978` |
| Deploy triggered | **Yes** — push to `main` runs the CI/CD pipeline |
| Production serves revision 2 | **Yes** — both surfaces return 200 and serve HTML hash-identical to the committed files; `/health` reports revision `ba1a978b…` (§7) [PROD] |
| Production database touched | **No** |
| Paid sandbox started | **No** |
| CI job status confirmed | **No** — `gh` is unauthenticated and the private repository API returns 404 [BLOCKED]; production content is the direct evidence instead |

The deploy workflow refuses to run from non-main branches and gates on the core suite; that is existing behaviour and was not modified.

## 5. Pre-release checklist

Completed:

- [x] Full suite green locally: 506 / 506 (revision 2). [TEST]
- [x] Client slice green: 19 / 19. [TEST]
- [x] Syntax check exit 0. [TEST]
- [x] Client/server HTML mirror verified. [TEST]
- [x] Responsive layout matrix measured at 11 widths, including the side rail and the phone default. [MEASURED]
- [x] Phase 1 security impact reviewed; no new surface. [CODE]
- [x] Service-worker stamping moved into the publishing build; committed client SW carries a concrete v5 version. [CODE][TEST]
- [x] Diff reviewed for credentials before staging; none found. [CODE]
- [x] Owner authorized commit, push and deploy.
- [x] Revision 1 `4b39a22` released; production served the new shell. [PROD]
- [x] Revision 2 committed and pushed as `ba1a978`; both production surfaces serve it, `/health` reports the same revision. [PROD]

Outstanding after release:

- [ ] CI job status observed green (needs `gh` auth or dashboard access); production content is the current evidence.
- [ ] Real-device keyboard/safe-area check.
- [ ] F-14 resolved if audit logging is in the next phase's scope.
- [ ] PAT rotated and remote URL cleaned.
- [ ] `npm audit --omit=dev` run and reviewed.
- [ ] Cloudflare rules confirmed against real traffic.
- [ ] Local `client` build could not be run (Vite is not installed in this checkout and registry installs fail with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`); CI performs `npm ci` and the build, and production serves the built page.

## 6. Authorization boundary

The brief and standing instructions require explicit authorization before push, deploy, destructive data changes or paid usage. Authorization was given for this release ("commit and deploy"), and extended to the revision-2 fixes requested from the phone screenshots. The sequence actually followed was: review diff for secrets → commit on `main` → push → wait for the pipeline → verify the production pages serve the new shell. No database, sandbox or paid service was touched.

## 7. Revision 2 verification (post-deploy)

Verified on 2026-10-31 after pushing `ba1a978` (`0d1304a..ba1a978`):

| Check | Result | Evidence |
|---|---|---|
| `https://zearn-frontend.pages.dev/` | 200, 275,288 bytes; LF-normalized SHA-256 `65fdda89…` equals committed `client/index.html`; 8 `rail-btn` elements; side-rail rule and phone-default boot rule present | [PROD] |
| `https://zearn-backend.onrender.com/` | 200; same LF-normalized SHA-256 as committed `server/index.html` | [PROD] |
| `https://zearn-backend.onrender.com/health` | 200, `{"status":"healthy","db":"ok","facts":14805,"requireLogin":true,"version":"4.0.0","revision":"ba1a978b…",…}` | [PROD] |
| `https://zearn-frontend.pages.dev/sw.js` | `SW_VERSION = 'zearn-v5-phoneside1'` (previously `zearn-v4-mrkhaa6w`) | [PROD] |
| `https://zearn-backend.onrender.com/sw.js` | `SW_VERSION = 'zearn-v5-phoneside1'` | [PROD] |

One `/health` request made immediately after the push returned 502; the next poll returned 200 with uptime 177 s, consistent with the service restarting for the deploy. No persistent error is claimed or observed.

**Build note — where the cache bust actually comes from:** the Pages deployment serves `client/` as static source. The served HTML contains no `/assets/` references and the served `sw.js` carries the committed string rather than a build-stamped one, so the Vite stamp in `client/vite.config.js` did not run on this host. In production the cache bust comes from the committed `client/sw.js` bump; the `vite.config.js` stamp covers the CI client build and any build-based host. Practical rule for future releases: bump `SW_VERSION` in `client/sw.js` whenever the client changes.
