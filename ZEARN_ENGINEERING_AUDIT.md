# ZEARN Engineering Audit

**Audit date:** 2026-10-13
**Repository baseline:** `main` at `87533df` before this work; current changes are local and uncommitted.
**Scope:** Source, configured tests, project/build routes and supplied design brief. No Render, Cloudflare Pages, Supabase or production secrets were accessed in this audit.

## Executive summary

ZEARN is an existing Node 20 / Express backend with a static HTML client and a separate React/Vite scaffold, PostgreSQL persistence, account/guest authentication, multiple model adapters, chat, document generation, vision, owner-scoped project/task APIs and durable ZIP artifacts. The main project-build path already generates project files, validates file/path/secret constraints and stores a ZIP. It does **not** install dependencies, run a generated project, execute its tests, debug a live process or deploy it.

This change adds a deliberately narrow first runtime: dependency-free static projects with a root `index.html` can be served from bounded, expiring in-memory sessions and embedded as a real browser-rendered, interactive page in a sandboxed iframe. This is not a container, Node/Python runtime, or proof that generated tests pass. The overall Vibe Engineering mission remains incomplete.

## System map and capability status

| Area | Evidence in repository | Status / gap |
|---|---|---|
| Frontend | `client/index.html` is the active static app; `client/package.json` also defines React/Vite. Cloudflare Pages configuration exists in `client/wrangler.toml`. | Real, but two frontend approaches coexist; do not migrate without a separate decision. Mobile workspace needs usability testing. |
| Backend | Node 20, Express routes in `server/index.js` and `server/serverPatch.js`; Render configuration exists. | Real. No production deployment SHA verified in this work. |
| Persistence | PostgreSQL schema setup/migrations include owner-scoped projects, tasks, and `zearn_artifacts`; chat/account data also persists. | Real for these records. Preview sessions and transient file routes are process memory, not durable. Production migration state was not inspected. |
| Identity and tenancy | Account/guest identity resolution and owner predicates in project/task/artifact stores and authenticated API routes. | Implemented in source with unit coverage; full cross-owner HTTP matrix and production configuration remain unverified. |
| AI/provider routing | Task/model router selects configured providers and capability-specific vision routes; diagnostics avoid exposing key values. | Real adapters and mocked tests; actual Render keys, quota, model quality, and provider health are not verified here. |
| Project generation | `POST /api/agent/build` plans/generates/reviews files, applies bounded static validation and packages ZIP artifacts. | Real source generation and packaging. No generated code execution, build, test, browser automation or iterative repair. |
| Project/task state | Owner-scoped project/task records and artifact ownership in PostgreSQL. | Partial: requirements, task dependencies, run/tool logs, checkpoints and resumable execution are not one canonical durable state machine. |
| Preview | `POST /api/build/preview` and generated-project preview paths use `server/projectPreview.js`; `/preview/:id` serves files with restrictive CSP; client iframe uses `sandbox="allow-scripts"`. | Real static HTML/CSS/JS only; real browser interaction is possible. In-memory, single-process and one-hour TTL; no packages, server, network calls, logs, runtime health or responsive controls. |
| Artifacts | ZIP stored in `zearn_artifacts`, owner-scoped listing/download; build event carries actual artifact metadata/link. | Real source ZIP path. Reproducible lockfiles/build outputs/test reports are not guaranteed for every generated project. |
| Testing | `node --test` backend suite and Vite build/verifier configured. | On 2026-10-18, full backend suite passed 227/227 with loopback/browser permission; the restricted run cannot reach loopback mocks and Chrome exits before assertions. Synthetic static-preview Chrome checks pass on desktop/mobile. Production app/browser, database, provider and deploy acceptance remain unverified; see progress and acceptance records. |
| Runtime/tool execution | No isolated project runtime adapter or constrained terminal tool is wired to the build agent. | Absent. Do not execute model-generated shell commands in the ZEARN server process. |
| Deployment | Existing Pages/Render config and ZIP deployment guidance. | Deployment integration and verified hosting API workflows are absent; do not label generated work “deployed.” |
| Third-party references | OpenHands, Deep Agents, Mistral Vibe, Aider, SWE-agent and God's Eye View were reviewed for patterns. | No reference source or dependency copied/installed by this change. License review is per component/model/data before adoption. |

## Highest-impact blockers

1. No isolated runtime for dependencies or server-side code; only static projects can run in preview.
2. The new preview lives in process memory: restart loses it, and multi-instance routing is not guaranteed.
3. No actual generated-project build/test/browser test loop, structured evidence, or targeted repair workflow.
4. Durable project requirements, dependencies, run state, tool calls, approvals, logs and checkpoints are not represented as a single recoverable execution graph.
5. Live provider, database migration, mobile browser and production-deployment behavior cannot be established from source/unit tests alone.

## Safety and license findings

- Generated project scripts execute only in an iframe sandbox with `allow-scripts`, without `allow-same-origin`; response CSP blocks network connections, forms, parent frames, workers and external resources. Preview files are allowlisted and size/count/TTL bounded. This is defense-in-depth for a static preview, not a general hostile-code sandbox.
- Preview URLs are high-entropy bearer links; anyone possessing an unexpired URL can read the static project. The owner-authenticated stop route prevents another owner from stopping it. Avoid putting preview URLs in public logs or telemetry.
- A package manifest containing dependencies is rejected for this runtime. Do not install arbitrary packages in the application server.
- No upstream code was copied. Before incorporating source, models, weights, training data or runtime images, review the exact license and service terms for each item; code license does not automatically cover weights/data.

## Reference patterns reviewed

- [OpenHands runtime architecture](https://github.com/OpenHands/docs/blob/main/openhands/usage/architecture/runtime.mdx): keep agent/server control plane separate from an isolated runtime.
- [Deep Agents overview](https://docs.langchain.com/oss/deepagents/overview): harness patterns for planning, filesystem/tools, memory, subagents and interrupts; not a drop-in platform.
- [Mistral Vibe](https://github.com/mistralai/mistral-vibe): explicit tool contracts, sessions, permission modes and sandbox integration.
- [Aider repository map](https://github.com/Aider-AI/aider/blob/main/aider/website/docs/repomap.md) and [Git workflow](https://github.com/Aider-AI/aider/blob/main/aider/website/docs/git.md): bounded code context and reversible change history.
- [SWE-agent runtime tutorial](https://github.com/SWE-agent/SWE-agent/blob/main/docs/usage/cl_tutorial.md): selectable execution environments and resource/cost controls.
- [God's Eye View security policy](https://github.com/bilawalsidhu/gods-eye-view/security): local MCP access still needs explicit authentication and narrow permissions; spatial/geospatial capability is not general computer vision.

## Evidence boundary

Source inspection proves that routes and UI code are present; tests prove only the exercised contracts. On 2026-10-18, the backend suite passed **227/227, 0 skipped** with loopback/browser permissions; the restricted run had 13 environment-related failures. Client tests passed **8/8**, and the client build/static verifier passed (14 HTML pages, 10 PWA/static files). The backend syntax gate was interrupted; targeted syntax checks for `index.js` and `releaseRevision.js` passed. No claim is made here about production secrets, live migrations, real model quality, camera hardware, deployed SHA, or completion of the overall mission.
