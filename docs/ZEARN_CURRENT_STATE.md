# ZEARN current state

Last verified: 2026-10-18. Detailed architecture is in [the engineering audit](../ZEARN_ENGINEERING_AUDIT.md); scenario-level status is in [the acceptance matrix](../ZEARN_ENGINEERING_ACCEPTANCE_TESTS.md).

## Repository and architecture

- Branch `main`; baseline was `67f44c0` (equal to `origin/main` at inspection). A local-only verified handoff/revision commit is now `e4cb4cd`; it is not pushed or deployed.
- Node 20 / Express backend, PostgreSQL persistence, static HTML client plus a separate React/Vite scaffold, provider adapters, project/task/artifact records, and E2B/Daytona runtime integrations behind explicit gates.
- Existing untracked `server/scripts/` was present before this session and left untouched.

## Verified in this session

- Backend full suite after release-revision change, with local loopback/browser permissions: **227 passed, 0 failed, 0 skipped**.
- Restricted backend run: **211 passed, 13 failed** due to unavailable local HTTP loopback and Chrome exit `2147483651` (`0x80000003`). The same full command passed with required local permissions.
- Synthetic static-project browser acceptance passed in headless Chrome at desktop/mobile viewports. Local model gateway and HTTP route contracts also passed; project-run HTTP test uses a deterministic query double.
- Client tests: **8 passed**. Client production build: **passed**, 14 HTML pages and 10 PWA/static files verified.
- Backend `npm run check`: interrupted after no completion output; **NOT VERIFIED**.

## Not verified / not implied

- Current Render/Pages deployment SHA, production environment variables, production database migration/schema, production auth/owner matrix, live LLM quality, live E2B/Daytona execution or billing, user-generated full-stack readiness, screenshot/human visual review, and complete requirements acceptance.
- Cloudflare Tunnel setup is deferred by the owner. No public Ollama tunnel was established in this session.
- This session added a sanitized optional Render commit revision to `/health` so a future deployed health response can identify its source revision. It exposes only a valid 40-character Git SHA; it has not been deployed or confirmed live. See [current work log](../ZEARN_ENGINEERING_PROGRESS.md) and [handoff](ZEARN_HANDOFF.md).
