# ZEARN Roadmap

**Baseline:** audit dated 24 October 2026 (`ZEARN_SYSTEM_AUDIT.md`), commit `74fd7a4`.
**Rule:** a phase is complete only when its acceptance test passes against the deployed build. A button existing is not completion.

---

## Phase 0 — Stabilise the delivery path (current)

**Goal:** one frontend, one backend, one build that is verifiably the thing users run.

- [ ] Choose the canonical backend (`server.js` has the features; `index.js` is what Render runs).
- [ ] Port missing routes into the chosen backend or remove their UI entry points.
- [ ] Fix route ordering so the 404 middleware is last.
- [ ] Delete or deliberately revive `client/src` (currently dead code).
- [ ] Replace the hardcoded production API URL with a build-time value.
- [ ] Rotate the GitHub token embedded in the git remote; move admin password out of the client.
- [ ] Add a CI job that runs `npm test`, `node --check` and the client build on every push.

**Acceptance:** a single `npm run build` + `npm start` pair reproduces production; every UI panel has a live endpoint; CI is green.

---

## Phase 1 — Identity, ownership and safety

**Goal:** user data cannot be read or written by another user.

- [x] Derive session identity from the verified JWT; reject body/header identity for signed-in users. Guests are limited to `g_…` ids so a forged header cannot claim a user UUID.
- [x] Scope rating writes to the conversation owner.
- [ ] Scope conversations, messages, uploads and artifacts to an owner id enforced in every query.
- [x] Add per-identity rate limits: signed-in users are limited by account, guests by IP (chat 500/15 min, admin 100/15 min).
- [x] Validate image MIME and size on the vision route; other upload routes do not exist yet.
- [x] Add an audit log for admin actions and conversation deletion, readable at `GET /api/admin/audit` (never stores the admin token).
- [x] Add security headers (`nosniff`, frame denial, referrer and permissions policy, HSTS in production).
- [ ] Restrict CORS to a configurable allow-list (the current CORS still accepts any origin with credentials).
- [ ] Store user files privately with signed URLs once upload routes exist.

**Acceptance:** automated tests prove user A receives `403/404` for every user-B resource; a forged session header cannot read another user's chat.

---

## Phase 2 — Memory that holds a conversation ✅ (implemented, pending deployment)

**Goal:** "Continue" resumes the right project and the right topic.

- [x] Load authoritative DB history before generating a reply.
- [x] Summarise turns that fall outside the verbatim window.
- [x] Carry working-memory topics and the previous message into the prompt.
- [x] Reuse the active specialist for short follow-ups.
- [ ] Deploy and verify with a scripted continuity test: "Build a store called Alpha" → "Add payments" → "Make the payment button blue" → "Continue".
- [ ] Add conversation-scoped summarisation for very long threads (token budget, not a fixed 24-message window).

**Acceptance:** the scripted continuity test passes against production with no repeated clarifying question.

---

## Phase 2b — Measured knowledge retrieval (started)

**Goal:** retrieval quality is a number, not an impression.

- [x] Merge the keyword (ILIKE) and full-text (tsquery) retrievers and de-duplicate facts before prompting.
- [x] Add BM25-style reranking with exact-phrase, category and confidence signals (`server/retrievalRank.js`).
- [x] Add an evidence floor so a query with no lexical support returns no facts instead of a weak guess.
- [x] Add a labelled benchmark (`server/tests/fixtures/retrievalCorpus.js`, `server/eval/retrievalEval.js`): 40 facts, 23 queries (19 answerable, 4 no-evidence).
- [x] Baseline recorded at k=6: recall 1.00, MRR 0.97, no-evidence false-return 0.00. **Curated-pool result, not a production claim.**
- [ ] Run the same benchmark against the production corpus with human-labelled queries.
- [ ] Add embedding retrieval so paraphrases without shared words can be found.
- [ ] Add a CI check that fails when recall@6 or MRR drops by more than 5 points.

**Acceptance:** the benchmark runs in CI against a versioned dataset; a retrieval change is accepted only with a recorded before/after delta.

---

## Phase 2c — Self-model (started)

**Goal:** the system reports what it can do from telemetry, not from self-description.

- [x] `GET /api/self` returns provider readiness, model capabilities, knowledge provenance counts, retrieval benchmark and uptime.
- [x] Limitations are derived from data: no ready provider (critical), cooling providers, unconfigured providers, missing vision, quarantined facts, retrieval below target or unmeasured.
- [ ] Add per-task success rates from recorded turn traces.
- [ ] Add resource and latency budgets to the limitations list.
- [ ] Feed the self-model into routing and planning decisions.

**Acceptance:** disabling every provider key makes `/api/self` report `healthy: false` with `no-ready-provider`, and no capability is reported without a configured model that declares it.

---

## Phase 3 — Project workspace and artifacts

**Goal:** Zearn returns a project, not a wall of text.

- [ ] Introduce `projects` as the core object (owner, name, status, stack, timestamps).
- [ ] Link conversations, files, tasks, runs and artifacts to a project.
- [ ] Add a workspace view: overview, files, tasks, runs, artifacts.
- [ ] Persist generated artifacts (code bundles, documents, images) with a stable URL.
- [ ] Add ZIP export with a real manifest (`ZEARN_PROJECT.json`), README and setup instructions.
- [ ] Add a task table with status, dependencies and the agent that owns each task.
- [ ] Show an execution timeline (planner → builder → tester → reviewer) from recorded runs.

**Acceptance:** "Build me a small expense tracker" produces a downloadable ZIP that contains a runnable project and a manifest; the artifact survives a page reload.

---

## Phase 4 — Real coding agent and sandbox

**Goal:** build, run, test and repair inside an isolated workspace.

- [ ] Workspace filesystem rooted outside the source tree, one directory per project.
- [ ] Tool layer with explicit permissions: read, write, delete, execute, network.
- [ ] Sandboxed command execution with CPU/memory/time limits and no host secrets.
- [ ] Run → observe → fix loop with a configurable attempt cap (3–5).
- [ ] Diff-first review before applying changes; checkpoints for restore.
- [ ] Git integration: branch per task, commit per checkpoint, PR creation behind approval.

**Acceptance:** the agent fixes a seeded failing test in a sample project inside the sandbox and presents the diff; a rejected change leaves the workspace untouched.

---

## Phase 5 — Vision and perception

**Goal:** an uploaded image is always analysed by a vision model or an explicit error is shown.

- [x] Route images only to vision-capable models.
- [x] Rotate Gemini keys; never substitute a text-only answer.
- [ ] Structured vision output (layout, text, defects) for UI review.
- [ ] Screenshot → critique → fix loop for generated websites.
- [ ] Persist uploaded images with the message (currently they disappear on reload).
- [ ] Add a second vision provider for failover.

**Acceptance:** a screenshot of a broken layout returns structured findings and a proposed fix; an invalid key returns a clear, non-deceptive error.

---

## Phase 6 — Model gateway and routing

**Goal:** models are replaceable workers.

- [x] Model registry: capabilities, cost, latency, availability (`server/modelRegistry.js`, read-only `GET /api/models`).
- [x] Task-based ordering wired into the chat path (code / reasoning / long-context / general) with full fallback preserved.
- [x] Rotate across numbered provider keys (`GROQ_API_KEY_1…4`, `GEMINI_API_KEY_1…2`) instead of only the bare key name.
- [ ] Context window and licence metadata; embeddings task.
- [ ] Per-request policy overrides from the client and cost accounting.
- [ ] Health checks, cooldowns and context-preserving fallback (partially present).
- [ ] Token and cost accounting per task.
- [ ] Local runtime adapters (Ollama / llama.cpp) with hardware detection and safe defaults.
- [ ] Prompt/response logging that never stores secrets.

**Acceptance:** disabling the primary provider mid-conversation produces a completed reply with the same context; the UI shows which model answered.

---

## Phase 7 — Learning with evidence

**Goal:** improvement is measurable, not asserted.

- [x] Every learned fact carries provenance (`source`, `evidence`), confidence and a review state (`verified`).
- [x] Quarantine model-generated and web-derived facts until an admin promotes them; both RAG paths read verified rows only.
- [ ] Dataset of real task outcomes with pass/fail evidence.
- [ ] Benchmark harness per task type (coding, debugging, retrieval, vision).
- [ ] Versioned evaluation results; no model swap without a benchmark delta.
- [ ] Rollback for any promoted change.

**Acceptance:** a new model or prompt version is promoted only with a recorded benchmark comparison; poisoned input cannot enter trusted memory without review.

---

## Phase 8 — Coworking and deployment

**Goal:** humans and agents share a project safely.

- [ ] Project roles: owner, developer, designer, reviewer, viewer; server-enforced.
- [ ] Comments on files, tasks and artifacts converted into tasks.
- [ ] Deployment adapters with preview-first flow and explicit approval for production.
- [ ] Background runs with pause/resume/stop and completion notification.
- [ ] Uptime, error tracking, latency and failed-payment alerting for hosted users.

**Acceptance:** two accounts collaborate on one project with correct permissions; a production deploy requires an explicit approval event recorded in the audit log.

---

## Non-negotiables carried from the mandate

1. Never claim a capability that the deployed build does not implement.
2. Never answer an image request with a text-only model.
3. Never let a user read another user's data because a header said so.
4. Never mark a phase complete without an executable acceptance test.
5. Prefer one maintained implementation over two drifting ones.
