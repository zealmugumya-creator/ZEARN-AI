# ZEARN Phase Report — Phase 2: Identity and tenant-boundary hardening

**Date:** 2026-10-06
**Status:** Partial; selected high-risk routes hardened. Full API inventory, HTTP-level cross-account tests and production verification remain open.

## What changed

- Production now requires a logged-in account by default; Render explicitly sets `REQUIRE_LOGIN=true`. Only signup, login and OAuth callbacks bypass the login gate. Local development remains guest-friendly unless explicitly configured.
- Narrowed public-auth exemptions and added tests for the environment policy and exact public routes.
- Bound memory, MCP, analytics, project-build and generated-file operations to a verified account or validated high-entropy guest session. Chat rate limits now key on resolved identity rather than a client-chosen header.
- Protected global incident, alert, RootNet and system-metrics operations with the administrator guard while device-level identity is not implemented.
- Hardened the server-side URL fetcher against common SSRF paths: HTTPS/default-port only, rejects local/private/reserved DNS answers, pins the selected public address for the request, refuses redirects and caps response size/time.
- Restricted shared notebook learning to administrators to reduce global knowledge-base poisoning risk.
- Added generated-document owner metadata; file lists and downloads now filter by owner. Generated names are collision-resistant; legacy files lacking owner metadata fail closed.
- Added ownership checks and unguessable identifiers to temporary generated-file downloads; sandboxed HTML previews with a restrictive CSP.
- Removed a hardcoded monitor password from the served-page source and its duplicate; monitor access now validates an administrator token against the backend. Fixed the standalone MCP/notebook session headers and ensured downloads carry authentication.
- Removed query-string credentials from API authentication and stopped suggesting admin tokens in page URLs. Operator page shells are served without privileged data; their protected API routes still enforce admin authorization.
- Disabled the legacy MFA send/verify endpoints with explicit `501` responses: there is no configured SMS/email delivery, the old implementation accepted caller-supplied user IDs, and it logged generated codes. MFA login remains unsupported and is documented as such in the existing UI.
- Routed bulk knowledge seeding, learning triggers and user-list access through the shared admin guard. Admin credentials are accepted via the supported headers only; secrets in JSON request bodies are ignored.
- Fixed credentialed CORS origin matching to require an exact allowlist match and removed route-level wildcard/reflected-origin headers from chat, notebook streaming and authenticated file downloads.
- Bounded manual multipart notebook extraction to 12 MB and capped generated HTML previews at 1 MB and temporary text files at 2 MB to reduce memory-exhaustion risk.

## Files changed

- `server/index.js`, `server/serverPatch.js`, `server/docAgent.js`, `server/authUtils.js`, `server/urlSafety.js`
- `server/package.json`, `server/test/authorization.test.js`, `server/test/urlSafety.test.js`, `render.yaml`
- Served page sources and synced client copies: `server/index.html`, `server/notebook.html`, `server/mcp-panel.html`, `client/index.html`, `client/notebook.html`, `client/mcp-panel.html`
- `ZEARN_SYSTEM_AUDIT.md`, `ZEARN_ROADMAP.md`, `ZEARN_PHASE_REPORT.md`

## Tests performed

- `npm run check`: passed, including server patch, auth middleware and new authorization test syntax.
- `npm run test:authorization`: 7 passed, including owner-isolated document creation/list/download checks, MFA route policy, query-token rejection, header-only admin credential checks and exact CORS origin matching.
- `npm run test:upload-safety`: 3 passed for bounded streaming reads, 413 handling and UTF-8 byte-size checks.
- `npm run test:url-safety`: 2 passed, covering URL scheme, local/private IP, DNS and port rejection.
- Regression tests: router 15, vision 4, learning 3, web 2, local-auth 2, world-data 5 passed.
- Total configured automated tests executed: **43 passed, 0 failed**.
- `git diff --check`: passed (only Git line-ending normalization warnings were reported).

## Security considerations and limits

- This is not a complete authorization certification. The global production login gate authenticates accounts, but some remaining multi-tenant features still need route-by-route owner predicates and HTTP-level cross-account tests.
- URL fetches pin a DNS-validated public IP, reject redirects and enforce limits. This reduces SSRF risk; it is not a substitute for a general outbound network egress firewall.
- Guest sessions are browser-held bearer capabilities; accounts are required in production for all private API access. Anyone who steals a guest session value can act as that guest.
- Preview URLs are intentionally short-lived bearer links with 192-bit random IDs and a restrictive browser sandbox CSP; anyone possessing a preview URL can view that preview until it expires.
- Generated files without sidecar owner records are hidden/undownloadable. Render-local generated files are not durable across service replacement unless a persistent disk is configured.
- The global knowledge-import action now requires the admin credential. No per-user private notebook-learning store has been introduced yet.
- MFA delivery/verification is deliberately unavailable until a real delivery provider and a login-bound, short-lived challenge flow are implemented. Accounts with MFA enabled remain unable to complete login in the current UI; this was already unsupported and must be addressed before claiming complete account recovery/authentication behavior.
- Admin page shells are not authorization boundaries; all sensitive data/actions must remain behind protected APIs. The SSE endpoint currently requires an admin header; native `EventSource` cannot set one, so live SSE needs a short-lived ticket design before it can be considered usable.
- Changes are local only. No Render dashboard mutation, push, deployment, paid-provider call, or production database access was performed.

## Remaining work / next phase

1. Finish route-by-route review of every `/api/*` handler, especially incident/device workflows, RootNet enrollment, status/metrics and admin integrations; add HTTP integration tests across two accounts.
2. Verify production account creation/login and authorization from the live Pages app and Render service; confirm the deployed service uses the expected environment.
3. Replace guest bearer IDs with a server-issued signed/rotatable guest credential and address CSRF/session storage where applicable.
4. Continue Phase 2 until the full authorization gate passes. Then begin Phase 3: canonical server-loaded conversation history and thread-scoped summaries.
