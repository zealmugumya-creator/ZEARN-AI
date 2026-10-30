# ZEARN-AI Independent Examination — 2026-10-29

Repository: `zealmugumya-creator/zearn-ai`, branch `main`, commit `1029c8d` ("docs: record local model test blocker"). Working tree clean. Examination was read-only: nothing was pushed, deployed, or changed in the repo. No production systems, secrets, paid services, or large model downloads were touched.

Status labels: **Verified** (I observed it myself), **Partially verified**, **Unverified**, **Failed**, **N/A**.

> **Snapshot note.** Everything below describes commit `1029c8d`. `main` moved afterwards (commit `9eb5ce9`, "cognitive core v1": `promptBudget.js`, `retrieval.js`, `retrievalRank.js`, turn traces, self-model, eval harness). The short check below was done by reading `origin/main` with `git show`/`git grep` only. I did **not** run the tests or my retrieval benchmark against `9eb5ce9`.
>
> | Finding | Status at `9eb5ce9` (read-only check) |
> |---|---|
> | F-01 prompt truncated at 3,200 chars | Appears addressed: `promptBudget.js` budgets sections (24,000-character total, per-section minimums for knowledge and memory) and `aiProviders.js` now has `SYS_MAX = 30000` as a safety cap. Read, not run, by me. |
> | F-02 full-text query alias error | **Still present** at `server/knowledgeLoader.js:448` (`ORDER BY rank * (0.5 + confidence)`); that expression errors on PostgreSQL 16 (reproduced earlier). Whether the new retrieval path avoids it is unverified. |
> | F-03 retrieval quality / "no evidence" | Partly addressed: `retrievalRank.js` has a `minScore` that returns `[]`. Not measured by me. |
> | F-04 prompt-like text in the fact store | No exclusion found in `retrieval.js` / `retrievalRank.js` (grep only). |
> | F-06 disconnected agents | `index.js` still imports `agentRouter.js` and only mentions `orchestrate()` in comments; no callers found by grep. |
> | F-07 MCP `http_api` path | Unchanged: `execHttpApi` still builds `baseUrl + input.path` with no validation. |
> | F-09 dependencies | `multer ^1.4.5-lts.1` still declared; `npm audit` not re-run. |
> | F-10 CI / deploy script | `deploy.yml` still has no test, build or audit step; the `deploy` script still runs `git add -A && git commit && git push origin main`. |
> | F-05, F-08, F-11 | Not re-checked. |
>
> The benchmark fixture and scripts used for the retrieval numbers are in `examination-scripts/`.

Environment of this examination: Linux sandbox, 2 vCPU, 8 GB RAM, Node 22.23 (the project targets Node 20.x), PostgreSQL 16 client/server used only as a throwaway local database in `/tmp/zbench-pg`. This is *not* your laptop and *not* production.

---

## A. Executive summary

ZEARN today is a well-engineered **chat and project-generation application around hosted LLM APIs**, with a real persistence layer, auth, an approval-gated tool gateway, honest "unverified" labelling of generated projects, and a large hand-curated knowledge file set. The engineering discipline around claims is unusually good: your docs repeatedly refuse to overstate.

The weakness you feel ("it's weak") is mostly **not the model**. Three verified causes:

1. **Most of ZEARN's context never reaches the model.** Every provider call trims the system prompt to 3,200 characters, while the chat route appends project context, memory, MCP tools, web evidence and more *after* assembly. Memory and web evidence are routinely cut. (F-01)
2. **Knowledge retrieval is crude and has never been measured.** The intended full-text ranking query always fails on PostgreSQL and silently falls back to keyword counting. On a 30-question benchmark I wrote, recall@6 is 0.73 and precision@6 is 0.28; fixing the SQL bug alone did not improve it. (F-02, F-03)
3. **The build pipeline never runs the code it writes** unless you opt into a paid sandbox, so it cannot learn from real test failures. The multi-agent layer is mostly dead code. (F-05, F-06)

"Learning" today means saving cited facts; there is no model training or evaluation pipeline. That is stated honestly in your docs and confirmed by the code.

**Most important next step:** make the prompt budget priority-aware and provider-sized (F-01), with a test that proves memory and knowledge survive.

---

## B. Verified capability matrix

| Capability | Status | Evidence | Real limitation | Next action |
|---|---|---|---|---|
| Backend test suite | **Verified** | `cd server && npm test`: 252 tests, 251 pass, 0 fail, 1 skip | CI does not run it (F-10). Skip = browser test, Chrome path hardcoded to Windows | Run in CI; make Chrome path configurable |
| Client build | **Verified** | `cd client && npm run build` exit 0; "Verified 14 HTML pages and 10 PWA/static files" | Build success is not UI correctness | Add browser smoke test |
| Backend syntax check | **Verified** | `npm run check` exit 0 | Syntax only | — |
| Chat request path | **Verified** (source) | `server/index.js` ~L640–1030 | Single model call plus one critique pass | — |
| Prompt assembly | **Failed** (truncation) | `aiProviders.js` L26–27, L127; measured 5,526 chars from `assembleContext` alone vs 3,200 cap | Memory, web, MCP, project context cut | F-01 |
| Knowledge retrieval | **Partially verified** | Benchmark below; `knowledgeLoader.js` L409–465 | Lexical only (vector off unless embed URL set); no tests | F-02, F-03 |
| Knowledge provenance | **Partially verified** | DB after real load: 569 distinct `source` values, all filenames | No URL/date/author per fact; 78% default confidence | F-04 |
| Conversation memory | **Partially verified** | `memorySystem.js`; keyed by `session_id` | Isolation not adversarially tested | Two-account isolation test |
| Agent routing | **Failed** (dead code) | `agentRouter.js` imported at `index.js` L91 but never called; `orchestrator.js` never imported | Listed specialists are not routed | F-06 |
| Project build (plan→code→review→validate) | **Verified** (source) | `index.js` ~L2590–2720 | Static validation only; ≤1 repair pass | F-05 |
| Generated-code execution | **Unverified** | E2B/Daytona adapters are opt-in; no credentials here | Never exercised live | Run one budgeted live sandbox test |
| MCP tool gateway | **Partially verified** | `mcpGateway.js` | Model-output-driven; low-risk tools run unapproved | F-07 |
| Learning (fact saving) | **Partially verified** | `curiosityEngine.js`, `learningSafety.js`; live counts are from your docs | Not model training; live results unverified by me | — |
| Model fine-tuning / self-improvement | **Missing** | No pipeline in repo | — | P3 |
| Vision / audio | **Unverified** | No local model available here | Docs report weak local vision | P3 |
| Auth / authorization | **Partially verified** | `authUtils.js`, `authorization.test.js` passes | Production config unverified | — |
| Security headers / rate limiting | **Partially verified** | Manual headers `index.js` L210–211; in-memory limiter L226 | Per-process; resets on restart | Edge rate limits (Cloudflare) |
| Dependency security | **Failed** | `npm audit --omit=dev`: 1 critical, 7 high, 3 moderate | Fix paths not evaluated | F-09 |
| CI/CD | **Partially verified** | `.github/workflows/deploy.yml` | Syntax/import/health only; deploys on push | F-10 |
| Deployment health | **Unverified** | No live checks made | — | — |

---

## C. Architecture and execution maps (as implemented)

**Chat request (verified in source):**
user message → auth/owner key (`authUtils.getConversationOwnerKey`) → claim chat turn (`chatTurnStore`) → knowledge retrieval (`retrieveKnowledge(msg, 6)`) → `assembleContext` (regex intent, 6 facts, 3 recent turns) → *append* project context, mode text, earthquake feed, memory, MCP tools, web crawl, web search evidence, UI template → `callAI` → **`trim()` to 3,200 chars** → provider chain → optional critique call → MCP tool-call parsing → persist.

**Disconnected paths:** `agentRouter.routeToAgents/routeWithTimeout` (imported, never called); `orchestrator.orchestrate` (never imported); `server/Agents/*` except `memoryAgent` (only `MemoryAgent.store` is called, `index.js` L1027).

**Project build:** plan call → code call → independent review call → (approve | corrected | repair) → static validation with at most one repair retry → manifest and acceptance report → optional opt-in sandbox run → ZIP artifact. Acceptance criteria stay `unverified` by design.

---

## D. Critical findings register

### F-01 — System prompt silently truncated to 3,200 characters — **High** — confidence: high
- **Evidence:** `server/aiProviders.js` L26 `const SYS_MAX = 3200;`, L27 `trim` keeps first 3,050 and last 150 characters, L127 `const sys = trim(systemPrompt)`; every provider adapter receives `sys`. `server/index.js` appends to `systemPrompt` at L741 (project), L758–762 (mode/engineering/office), L768–772 (earthquake), L784 (memory), L790 (MCP), L805/L858–862 (web), L872 (template).
- **Reproduction:** measured with `assembleContext` on a coding request and 6 real facts: 5,526 characters before any append. Simulated memory and web blocks (sizes assumed) were removed entirely, and 2 of 6 facts were cut. Script: `examination-scripts/measure2.mjs`.
- **Impact:** retrieved knowledge, memory and live web evidence can be discarded without any error or log; the model answers without them.
- **Root cause:** blunt cap, probably set for small free-tier context windows. It is characters, not tokens (≈ 800 tokens at 4 chars/token; an estimate).
- **Fix:** per-provider token budget; assemble by priority (safety/identity → evidence → memory → style); log what was dropped.
- **Regression test:** assembled prompt with all sections must retain each section header and top-k facts for a stated budget.

### F-02 — Primary full-text query always fails; silent fallback — **Medium** — confidence: high (verified on PostgreSQL 16; production version unverified)
- **Evidence:** `server/knowledgeLoader.js` ~L445 `ORDER BY rank * (0.5 + confidence) DESC`. PostgreSQL rejects an output alias inside an expression: `ERROR: column "rank" does not exist` (reproduced). The `catch` at ~L449 falls through to the ILIKE keyword-count query. Returned ranks in my benchmark were whole numbers (3.0, 4.0, 5.0), which only the fallback produces.
- **Impact:** the code comment's "ts_rank_cd relevance upgrade" never runs.
- **Important nuance:** fixing the alias alone did **not** improve retrieval on my benchmark (see E), so this is a correctness bug, not the main quality cause.
- **Regression test:** retrieval must log or expose which path ran; test fails if the primary query errors.

### F-03 — Retrieval quality is low and has no tests or "no evidence" behaviour — **High** — confidence: medium-high (small benchmark)
- **Evidence:** benchmark in E. No test file references `retrieveKnowledge`. Questions with no answer in the corpus still returned 6 results every time.
- **Impact:** the model gets plausible-looking but irrelevant "evidence" for unknown questions.
- **Fix:** hybrid retrieval (full-text + embeddings + rerank), a score threshold that returns nothing, and this benchmark in CI.

### F-04 — Weak provenance and confidence — **Medium** — confidence: high
- **Evidence:** after loading with the real loader: 12,432 normalized facts, 11,586 stored (846 exact duplicates dropped); 9,022 (78%) carry the loader default confidence 0.75 (`normalizeFacts`); `source` is just the filename; about 880 additional near-duplicates by an 80-character prefix check.
- **Related:** 26 corpus entries are instruction-style text ("ZEARN IDENTITY: I am Zearn…", "SECURITY SCAN PROTOCOL: Always check…", ids 99, 102, 103). They are retrievable as "evidence" and can appear in the knowledge block. `contextEngine` labels knowledge "evidence, not instructions", which helps, but they do not belong in the fact store.
- **Fix:** add source URL/date/version fields, keep prompts in a separate prompt store, calibrate confidence from review rather than defaults.

### F-05 — Build pipeline cannot learn from execution — **High** — confidence: high
- **Evidence:** `index.js` ~L2590–2720: static checks and one bounded repair. Execution only via opt-in E2B/Daytona (`runRequestedProjectChecks`). Acceptance criteria are always `unverified`.
- **Impact:** "build, test, repair until it works" is not what happens by default; failures are never observed.
- **Fix:** run generated tests in an isolated sandbox, feed real output into repair, with a step and cost budget.

### F-06 — Multi-agent layer is largely disconnected — **Medium** — confidence: high
- **Evidence:** grep of all non-test files shows no caller for `routeToAgents`, `routeWithTimeout`, or `orchestrate`. Inside `routeToAgents` (`agentRouter.js` L238–248) each agent's `provider` and `temperature` are ignored and history is dropped.
- **Impact:** specialist agents exist as prompts but do not affect answers. This is not necessarily bad: a single model with good context is the right baseline.
- **Fix:** delete or wire them, but only keep multi-agent flow if a benchmark shows it beats the single call.

### F-07 — Model output can trigger tool calls without approval for "low" risk tools — **Medium** — confidence: medium (not exploited)
- **Evidence:** `mcpGateway.js` L661–673 parses ```` ```mcp_tool_call ```` blocks from model output and executes them; non-low-risk tools queue for approval, but `http_api.get` and Postgres `query/listTables/describeTable` are `risk: 'low'` (L89–99, L221). `execHttpApi` (L618–628) concatenates `baseUrl + input.path` with no path validation and attaches the configured auth header.
- **Impact:** a prompt-injected web page or document could steer the model into low-risk reads or requests to the configured host, with the stored auth header.
- **Fix:** validate paths (no scheme/authority characters), treat tools that carry credentials as at least medium, and require approval when the turn included untrusted web content.
- **Regression test:** malicious `path` values (`.evil.com`, `@evil.com`, `//evil.com`) must be rejected.

### F-08 — Memory isolation not adversarially verified — **Medium** — confidence: low-medium
- **Evidence:** memory tables key on `session_id` (`memorySystem.js`); owner key derives from `user:<id>` or guest session. The docs already flag this. Not tested here with two accounts.
- **Fix:** two-account and guest-to-login migration test.

### F-09 — Dependency vulnerabilities — **High** — confidence: medium
- **Evidence:** `cd server && npm audit --omit=dev`: 11 total (1 critical `proxy-addr`, 7 high including `body-parser`, `undici`, `sharp`, `nodemailer`, `image-size`, `@xmldom/xmldom`, `brace-expansion`; 3 moderate). `multer ^1.4.5-lts.1` is in `package.json`. I did not evaluate fix availability or exploitability for your usage.
- **Fix:** an isolated dependency-update task with the full test suite.

### F-10 — CI does not run tests and deploys on push — **High** — confidence: high
- **Evidence:** `.github/workflows/deploy.yml` has no `npm test`, `npm run build` or `npm audit` step; its test job does syntax, an import audit and a health check. `server/package.json` L51 `deploy` script runs `git add -A && git commit && git push origin main`, which can sweep untracked files such as `server/scripts/` into a commit.
- **Fix:** run the 252-test suite and the client build in CI before deploy; remove or guard the `deploy` script.

### F-11 — Skipped browser test is Windows-only — **Low** — confidence: high
- **Evidence:** `test/projectBrowserAcceptance.test.js` skipped here: "Chrome was not found at C:\Program Files\Google\Chrome\Application\chrome.exe". The real-browser acceptance in your docs (1/1) was not reproduced by me.

---

## E. Test and benchmark report

**Commands actually run (all from the repo clone):**

| Command | Result |
|---|---|
| `cd server && npm ci` | 350 packages |
| `cd server && npm test` | 252 tests, 251 pass, 0 fail, 1 skip, ~9 s |
| `cd server && npm run check` | exit 0 |
| `cd client && npm ci && npm run build` | exit 0, "Verified 14 HTML pages and 10 PWA/static files" |
| `cd server && npm audit --omit=dev` | 11 vulnerabilities (see F-09) |

**Retrieval benchmark (actually run).** Setup: real `loadKnowledgeFiles()` into a throwaway PostgreSQL 16 database (11,586 facts); real `retrieveKnowledge(q, 6)`; vector search disabled (no embedding endpoint, which matches the default). 30 questions I wrote (15 direct, 15 paraphrase), each with a regex defining which fact text counts as relevant, plus 8 questions with no answer in the corpus. Small and author-written: treat numbers as directional. Scripts: `examination-scripts/`.

| Variant | recall@1 | recall@3 | recall@6 | MRR | paraphrase recall@6 | precision@6 |
|---|---|---|---|---|---|---|
| A. Current code (silent fallback) | 0.40 | 0.60 | 0.73 | 0.52 | 0.67 | 0.28 |
| B. SQL alias bug fixed, same OR/prefix query | 0.43 | 0.60 | 0.67 | 0.53 | 0.60 | 0.27 |
| C. No prefix wildcard, normalized rank | 0.37 | 0.50 | 0.63 | 0.46 | 0.53 | 0.27 |

- Direct questions: recall@6 0.80. Paraphrases: 0.67.
- Misses returned unrelated facts at rank 1 (for example a "Changelog best practices" fact for a JWT question).
- No-evidence queries: **8 of 8 returned 6 results**, so the model is always handed something.
- Latency on my sandbox DB: mean 459 ms, max 781 ms. This is the fallback ILIKE scan on a throwaway local database and says nothing about production.
- Not measured: answer groundedness, vector or hybrid retrieval (no embedding model was downloaded), production behaviour.

**Not run:** local or hosted model inference, vision, live sandbox execution, memory isolation with two accounts, browser UI tests, load tests.

---

## F. Security and privacy report (ranked)

1. F-10 deploy-without-tests plus `git add -A` deploy script (integrity of releases).
2. F-09 dependency vulnerabilities (one critical, seven high).
3. F-07 model-output-driven tool execution with credential-bearing GET.
4. F-08 memory isolation unproven.
5. Process-local rate limiting and static-preview state (documented in your audit): add edge rate limits on login, registration, password reset and expensive AI routes; bot challenge on auth routes; WAF OWASP ruleset. I did not inspect your Cloudflare configuration.
6. Positive, verified: `urlSafety`, `uploadSafety`, `learningSafety` and authorization suites pass; curiosity extraction requires HTTPS sources and filters instruction-like sentences; secrets are not in the repo files I read.

Safe validation steps: run the F-07 malicious-path tests locally; run `npm audit fix --dry-run` in a branch; create two test accounts and attempt cross-reads on a staging database.

---

## G. Resource and model assessment

- Your docs record local runs failing for lack of resources (841 MiB free RAM and 1.17 GiB free disk at one check; a 4B vision model timing out; Llama 3.2 Vision unsupported by the installed Ollama). I did not verify your laptop's current resources. Treat local inference as optional.
- Recommended hybrid: hosted/free-tier chat models for generation; a small embedding model for retrieval (local only if RAM allows, otherwise hosted); local models only for privacy-sensitive paths.
- The cheapest large improvement is not a new model: it is fixing the prompt budget (F-01) and retrieval (F-03).
- Weight merging of unrelated models is not a shortcut to a smarter model. For ZEARN the order of value is: retrieval and context quality, then tool use with execution feedback, then an evaluation set, then (only if the evals show a gap) fine-tuning a small open model with LoRA on verified examples.

---

## H. Prioritized engineering roadmap

**P0 — correctness, safety, integrity**
- CI runs `npm test` and the client build before deploy; remove or guard the `deploy` script (F-10). Acceptance: a failing test blocks the workflow.
- Validate MCP `http_api` paths; raise credential-bearing tools to at least medium (F-07). Acceptance: malicious-path tests pass.
- Dependency update branch (F-09). Acceptance: audit shows no critical/high in prod deps; 252 tests still pass.

**P1 — prompt integrity, retrieval, memory**
- Priority-aware, token-based prompt budget with drop logging (F-01). Acceptance: all sections or top-k facts survive for a stated budget on a worst-case prompt.
- Retrieval: fix the SQL alias; add embeddings plus rerank; return nothing below a score threshold; commit the benchmark and run it in CI (F-02, F-03). Acceptance: recall@6 ≥ 0.9 and no-evidence false-return rate ≤ 25% on an expanded (≥ 100 question) set. These targets are proposals, not measured results.
- Separate prompts from facts; add source URL/date fields (F-04).
- Two-account memory isolation test (F-08).

**P2 — reliable coding loop**
- Sandbox execution on by default for generated tests with a cost budget; feed real failures into repair; cap attempts (F-05). Acceptance: on 10 fixed small tasks, report build, test and repair success rates before and after.

**P3 — evaluation-driven learning and models**
- Fixed held-out eval set (answers, retrieval, coding). Only then consider fine-tuning or routing changes. Delete or wire the dead agent layer based on a measured single- vs multi-agent comparison (F-06).

**P4 — advanced autonomy, robotics, research**
- Defer until P1–P3 have measured baselines. Robotics only in simulation first, with explicit safety interlocks.

---

## I. Smallest high-impact next step

Fix **F-01**: replace the 3,200-character cut with a priority-aware budget sized per provider.

Why first: it is small, it affects every request, it silently disables the knowledge, memory and web features you have already built, and it needs no new infrastructure or spending. Retrieval work (F-03) is worth much less if retrieved evidence is cut before the model sees it.

Reproducible acceptance test: build the worst-case prompt from `examination-scripts/measure2.mjs` (coding request, 6 facts, memory block, web block). Before the fix: memory and web evidence absent, 2 of 6 facts dropped. After the fix: every section header present and all 6 facts present, for the chosen budget, and the dropped-content log is empty.

---

## J. Unverified items

| Item | What would resolve it |
|---|---|
| Production health, deployed revision | Live health check and Render/Cloudflare access |
| Provider keys, which models are really configured and responding | Admin diagnostics endpoint with an admin token |
| Production PostgreSQL version and whether the F-02 query also fails there | Run the F-02 query against production (read-only) |
| Whether `EMBED_URL`/vector search is enabled in production | Check environment (names only) |
| Live E2B/Daytona execution, cost, cleanup | One budgeted live run |
| Vision and audio quality | Local model with enough RAM, plus labeled test images |
| Memory isolation, guest-to-account migration | Two-account test on staging |
| Cloudflare rate limits, bot rules, WAF | Dashboard review |
| Live learning results (22 curiosity facts, +3 cycle) | Production database read |
| Real-browser acceptance test | Chrome available in the environment |

---

## Verdict

**What ZEARN-AI is today:** a solid, honestly documented chat and project-generation app on hosted models, with a large curated but loosely sourced knowledge set and a fact-saving "learning" loop.

**What prevents its intended capability:** most retrieved knowledge, memory and web evidence never reaches the model (F-01); retrieval is untested and crude (F-02/F-03); generated code is never run by default (F-05); releases ship without running tests (F-10).

**Three highest-priority fixes:** (1) priority-aware prompt budget; (2) hybrid retrieval with a benchmark in CI and "no evidence" behaviour; (3) tests-gated CI plus a sandboxed run-test-repair loop.

**Measurable criteria for proving improvement:** F-01 acceptance test passes; retrieval benchmark recall@6 and no-evidence rate meet the stated targets on an expanded set; CI blocks a failing test; build success and repair success rates reported on a fixed 10-task set before and after.
