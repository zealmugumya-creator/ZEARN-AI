# ZEARN System Audit

**Snapshot:** 24 October 2026 · branch `main` · commit `74fd7a4`
**Scope:** local repository `F:\ZEARN-AI` and the deployed topology described by its config files.
**Method:** source inspection plus a production build and unit tests. No live production writes were performed.

---

## 1. Verified deployment topology

| Layer | What is actually deployed | Evidence |
|---|---|---|
| Frontend | `client/index.html` — one 2,073-line file containing markup, CSS and JavaScript | No reference to `/src/main.tsx`; `vite build` transforms 2 modules and emits a single 127 KB `index.html` |
| Backend | `server/index.js` | `render.yaml` and `railway.toml` set `startCommand = node index.js` |
| Database | Neon PostgreSQL via `DATABASE_URL` | `server/index.js` connection pool; `runMigrations()` |
| Model providers | Groq → Gemini → Together → Mistral → Cohere → OpenRouter → OpenAI | `server/aiProviders.js` |
| Local dev entry | `server/server.js` | `server/package.json` `main` and `start` |

The app the user sees is **not** the React application in `client/src/`. `client/src/App.tsx`, `main.tsx`, `services/api.ts` and components are dead code: nothing in the built entry point imports them. Two frontends exist; only one ships.

---

## 2. Two divergent backends (highest structural risk)

`server/index.js` (1,100 lines, deployed) and `server/server.js` (2,139 lines, local/npm start) are separate implementations that have drifted apart.

Routes that the deployed UI calls but that **do not exist** in the deployed backend:

| UI feature | Client call | In `index.js` | In `server.js` |
|---|---|---|---|
| Office documents (Word/PPT/Excel) | `/office` | no | yes |
| Website builder + download | `/build/website` | no | yes |
| Smart forms | `/smart-form/*` | no | yes |
| Scheduled jobs | `/scheduler/*` | no | yes |
| Telegram/Slack integrations | `/integrations*` | no | yes |
| File/document analysis | `/analyse-file` | no | yes |
| Sandbox run/lint/diff | `/sandbox/*` | no | yes |
| Deepfake detection | `/detect/deepfake` | no | yes |
| Project config parse/generate | `/project/config/*` | no | yes |
| Genesis status/domains | `/genesis/*` | no | yes |
| Agent loop | `/agent` | no (only `/api/agent/chat`) | yes |

Result: in production, those buttons and panels receive `404 Route not found`. This is the same failure class the AgriBridge audit described — UI present, backend absent.

Conversely, `server.js` already loads conversation history from the database; `index.js` did not. That single divergence caused the reported memory loss.

**Recommendation:** declare one backend canonical. `server.js` has the feature breadth; `index.js` is the one Render actually runs. Phase 2 of the roadmap must reconcile them rather than continue patching both.

---

## 3. Capability matrix

Legend: ✅ implemented · ◐ partial · ✗ missing · ? unverified without live credentials

| Capability | UI | Backend | Model | Persisted | Status |
|---|---|---|---|---|---|
| Streaming chat | ✅ | ✅ | ✅ | ✅ | ✅ working (code path verified) |
| Conversation list | ✅ | ✅ | — | ✅ | ◐ guests could not see saved chats before this pass |
| Conversation memory | ✅ | ✅ (after this pass) | ✅ | ✅ | ✅ fixed in `index.js` |
| Conversation ownership | — | ✅ (after this pass) | — | ✅ | ✅ signed-in identity now comes from the JWT; guests are limited to `g_…` ids |
| Vision (image upload) | ✅ | ✅ | ✅ Gemini | ✗ images not stored | ✅ works when a Gemini key is valid; now fails loudly |
| Web search | ✅ | ✅ DuckDuckGo | — | ◐ facts auto-saved untrusted | ◐ |
| Deep research mode | ✅ | ◐ prompt prefix only | ✅ | ✅ | ◐ no task graph, no sources |
| Code/debug/security modes | ✅ | ◐ prompt routing | ✅ | ✅ | ◐ single-shot answers, no repo access |
| Agent loop | ✅ | ✗ (deployed) | ✅ | — | ✗ 404 in production |
| Sandbox execution | ✅ | ✗ (deployed) | — | — | ✗ 404 in production |
| Office documents | ✅ | ✗ (deployed) | ✅ | — | ✗ 404 in production |
| Website builder / ZIP | ✅ | ✗ (deployed) | ✅ | — | ✗ 404 in production |
| Smart forms / scheduler | ✅ | ✗ (deployed) | ✅ | — | ✗ 404 in production |
| File analysis | ✅ | ✗ (deployed) | ✅ | — | ✗ 404 in production |
| Project/workspace state | ✗ | ✗ | — | — | ✗ not implemented |
| Artifact center | ✗ | ✗ | — | — | ✗ not implemented |
| Model router | ✗ | ◐ fixed priority list | ✅ | — | ◐ no capability/latency/cost routing |
| Local models (Ollama/llama.cpp) | ✗ | ✗ | — | — | ✗ not implemented |
| Coworking / roles | ✗ | ✗ | — | — | ✗ not implemented |
| Automated tests | — | ◐ 10 unit tests added | — | — | ◐ no API/E2E coverage |
| Monitoring / alerts | ◐ health panel | ◐ `/health` | — | — | ◐ no error tracking or alerting |

---

## 4. Findings

### P0 — must fix before promoting the product

**F-01 · Almost every conversation write happens without an authenticated identity.**
`index.js` scopes conversations with the client-supplied `x-session-id` header. For signed-in users the client sends `user.id`, so anyone who learns or guesses a user id can send that header and list/read that user's conversations. Ownership checks added in this pass stop cross-id access for the *same* header value, but they do not make the header trustworthy. **Fixed**: the rules now live in `server/sessionIdentity.js` and are applied globally through `optionalAuth`; `requestSession` returns `req.user.id` whenever the JWT verifies and ignores the header. Guests are accepted only when the value matches the client's `g_…` format, so a forged header cannot claim a user UUID. Existing rows need no migration because the client already used `user.id` as the session key while signed in and `g_…` while signed out. Seven unit tests in `sessionIdentity.test.js` cover the boundary.

**F-02 · The deployed backend does not implement the advertised features** (section 2). Users are told the product can build websites, run sandboxes and generate office files; production returns 404. This is a trust and safety issue, not just a missing feature.

**F-03 · Secrets and credential hygiene.**
- `server/.env` and `client/.env` are correctly untracked, but the repository remote URL embeds a GitHub personal access token in `.git/config` (`https://ghp_…@github.com/...`). Rotate that token and switch to a credential helper or SSH.
- The "monitor lock" password is hardcoded in `client/index.html` (`MON_PW`). It is not a security boundary; any visitor can read it. It currently only guards a health panel, but it must not be used to protect anything real.

### P1 — serious reliability / correctness

**F-04 · Conversation memory was broken in production.** `index.js` saved every message but never read earlier messages before calling the model; the client also sent `history: []`. Follow-ups like "Finance" → "Everything" were answered as brand-new questions. **Fixed in this pass** (database history, earlier-turn summary, working-memory topics, short follow-up routing).

**F-05 · Vision lied when it failed.** On any Gemini error the route fell back to a text-only model that told the user vision was unavailable and asked them to describe the image. That produced the "I'm a text-based assistant" reply. **Fixed in this pass**: key rotation across `GEMINI_API_KEY_2…7`, explicit `503` with a machine-readable code, and the client now renders the real error.

**F-06 · Model output is treated as knowledge.** Self-reflection and web-search learning insert model-generated text into the RAG table with no source verification. Autonomous runs also ingest DuckDuckGo snippets every 30 minutes. This is a prompt-injection and knowledge-poisoning path: a hostile webpage can become "Zearn memory". **Partially fixed**: `knowledge` now has `verified` and `evidence`; every machine-derived write (self-reflection, self-correction, search, Wikipedia/DuckDuckGo, `runLearningCycle`) is stored with `verified = false` and an evidence note, and both RAG retrieval paths exclude it. An admin can promote a fact with `PATCH /api/admin/knowledge/:id/verify` and list quarantined rows with `?verified=false`. **Remaining**: rows written before this change default to verified, so historical poisoning is not retroactively reviewed; verification is a human action with no independent evidence chain yet; and `ON CONFLICT (fact)` paths still depend on a uniqueness constraint that may not exist (F-14).

**F-07 · Unbounded prompt growth.** `callAI` trims the system prompt to 3,200 chars but the seven-provider chain receives full history. With the new 24-turn window this is bounded per request, but RAG plus memory plus history is still undeduplicated. Add a token budget and deduplication in Phase 3.

**F-08 · Admin workflow header mismatch.** `verifyAdmin` accepted only `x-admin-token`, while `.github/workflows/zearn-learn.yml` sends `x-admin-key`, so scheduled learning was always rejected. **Fixed in this pass** by accepting either header. The route ordering in `index.js` still makes later admin routes unreachable (see F-09).

**F-09 · Route-order bugs.** `app.use('/api/*', 404)` is registered before several later `/api/admin/*` handlers, so those handlers can never run. **Fixed** in `index.js`: the 404 middleware now sits after every API route, and the dead duplicate `GET /api/admin/stats` (shadowed by the earlier `verifyAdmin` version) was removed. `POST /api/admin/trigger-learning` is now reachable. Also `server.js` applies `authMiddleware` globally after most routes are declared, which is easy to misread.

**F-14 · Knowledge uniqueness is not guaranteed.** Several writes use `ON CONFLICT (fact)`, but only `knowledgeLoader.ensureKnowledgeTable` declares `UNIQUE(fact)`, and its `CREATE TABLE IF NOT EXISTS` is a no-op when `index.js` already created the table without that constraint. On such a database those inserts fail silently. Fixing this requires deduplicating existing rows and adding a unique index — a data-changing migration that needs explicit approval, so it was not run automatically.

**F-13 · Declared dependencies do not match the deployed entry.** `index.js` imports `uuid` and `express-rate-limit`, but `package.json` declared neither (and omits nothing else it uses). `package.json` also lists eight packages (`bcryptjs`, `jsonwebtoken`, `docx`, `pptxgenjs`, `exceljs`, `sharp`, `mammoth`, `pdf-parse`) that are absent from `package-lock.json`, while the lock describes an older `zearn-ai-server@3.0.0`. The two runtime imports are now declared. The lockfile is still stale and must be regenerated with network access; `npm ci` cannot be relied on until then. **Fixed (partially)**.

**F-10 · Availability.** Render free tier cold-starts; the keep-alive workflow pings every 14 minutes. The AgriBridge audit's availability finding applies here too: an always-on instance, health alerts and database pooling are required before real users depend on it.

**F-11 · Local development points at production.** `client/index.html` hardcodes `const API = 'https://zearn-backend.onrender.com'`. Opening the file locally or previewing a build talks to the live backend and live database. Inject the API URL at build time (a small placeholder replaced by Vite or a config script).

**F-12 · Upload validation.** The JSON body limit is 50 MB and `/api/vision/analyze` accepted any `mimeType`/base64 string without size, type or content checks. **Fixed** for vision: MIME allow-list (JPEG/PNG/WebP/GIF), 8 MB decoded cap, base64 format check, and data-URL prefixes are stripped before forwarding to Gemini. Other upload routes (office/build) do not exist in `index.js` yet.

### P2 — product and UX

- No project/workspace object, task graph, artifact center, ZIP export, Git integration or diff review in the deployed app. These are the mandate's core differentiators.
- "Deep research" is a prompt prefix, not a research pipeline; no citations are persisted.
- Modes are prompt prefixes rather than views over shared project state.
- The React app in `client/src` is dead code and will drift further. Delete it or make it the real entry point deliberately.
- PWA cache was bumped to `zearn-v9` so this pass reaches devices that had the stale v8 worker.
- No privacy policy, terms, retention rules or AI-disclaimer page in the app.

---

## 5. Changes made in this pass

1. **`server/conversationMemory.js`** — new pure memory layer: normalisation, authoritative DB history with client fallback, older-turn summary, working-memory suffix.
2. **`server/index.js`**
   - loads the last 60 messages before saving the new turn and passes the most recent 24 to the model;
   - appends an earlier-turn summary and working-memory topics to the system prompt;
   - reuses the active specialist for short follow-ups;
   - checks conversation ownership on read, rename, delete and chat;
   - rotates Gemini vision keys and returns an explicit `503` instead of a fake text answer;
   - accepts either `x-admin-token` or `x-admin-key` for admin calls;
   - derives the conversation session from the verified JWT and restricts guests to `g_…` ids;
   - scopes agent-chat and message-rating writes to the conversation owner;
   - moves the `/api/*` 404 handler after all routes;
   - exposes `GET /api/models` and routes chat calls by agent task;
   - validates image MIME, base64 format and decoded size before calling Gemini;
   - adds security headers and removes the per-route duplicate auth passes;
   - limits signed-in users by account rather than IP;
   - writes admin and conversation-delete events to `audit_log` (`GET /api/admin/audit`);
   - quarantines machine-derived knowledge with `verified = false` and `evidence`, and keeps both RAG paths to verified rows;
   - exposes `PATCH /api/admin/knowledge/:id/verify` and `?verified=false` review filtering.
3. **`server/agentRouter.js`** — short follow-ups inherit the previous intent.
4. **`server/modelRegistry.js`** — declarative model catalogue (capability, cost, quality, latency, required env) with pure `routeModels` / `providerOrder` / `selectModel` functions. Providers with numbered keys (`GROQ_API_KEY_1…4`, `GEMINI_API_KEY_1…2`) are now recognised as configured rather than silently skipped.
5. **`server/aiProviders.js`** — `callAI(..., options)` reorders configured providers by task/policy without dropping any as fallback; Groq and Gemini rotate across every configured key instead of using only the bare key name.
6. **`server/knowledgeLoader.js`** — web-derived learning is written unverified; retrieval and stats count verified facts separately.
7. **`server/sessionIdentity.js`** — pure guest/user identity and conversation-access rules extracted from `index.js`.
8. **`client/index.html`** — guests can load their session's conversations; vision errors are shown verbatim; non-2xx chat responses display the server's message instead of "Server 403".
9. **`client/sw.js`** — cache version bump to `v9`.
10. **`server/package.json`** — declares `uuid` and `express-rate-limit`, which `index.js` imports but the manifest omitted.
11. **Tests** — 10 conversation-memory, 13 model-registry and 7 session-identity tests; 30/30 passing.
12. Restored six tracked client files that had been deleted from the working tree while `App.tsx` still imported them, which had broken the client build.

---

## 6. Verification performed

| Check | Result |
|---|---|
| `node --check` on `index.js`, `conversationMemory.js`, `agentRouter.js`, `aiProviders.js`, `modelRegistry.js`, `sessionIdentity.js`, `knowledgeLoader.js` | pass |
| `npm test` (memory + model-registry + identity suites) | 30/30 pass |
| `npm run build` in `client` | pass; single-file app emitted |
| `npm ls --depth=0` | `uuid` and `express-rate-limit` now resolve; eight `server.js`-only packages are absent from the local `node_modules`, and the lockfile remains stale (F-13) |
| Live API / database end-to-end | **not run** (would write to the production database) |
| Deployment | **not deployed**; no Render/Vercel changes made |

---

## 7. Immediate next phase

Reconcile the two backends, then extend the model gateway. Concretely:

1. Choose `server.js` or `index.js` as the single backend and port the missing features into it. `index.js` is the deployed entry (`start:render`) and now carries the identity, memory, vision and routing fixes.
2. Add API-level tests for conversation ownership and memory continuity (a supertest harness against an isolated database).
3. Route vision through the registry and add token/cost accounting plus per-request policy overrides.
4. Add local adapters (Ollama / llama.cpp) as registry entries once hardware constraints are known.
5. Then proceed to the workspace/artifact work in `ZEARN_ROADMAP.md` Phase 3.

---

## 8. Phase 1 brain pass — 2026-10-29

Goal: make one chat turn a connected cognitive path (understand → retrieve →
route → assemble → call → observe failures), not a set of adjacent features.

**Components and their real connections**

| Layer | Module | State after this pass |
|---|---|---|
| Entry | `client/index.html` → `POST /api/chat/:id` | unchanged contract |
| Identity | `server/sessionIdentity.js` + `auth.js` | already connected |
| Conversation memory | `conversationMemory.js` | connected; history now also character-budgeted |
| Knowledge retrieval | `index.js#retrieveKnowledge` (ILIKE) + `knowledgeLoader.js#retrieveKnowledgeFacts` (tsquery) | both results merged and deduplicated by `retrieval.js` before prompt assembly |
| Intent routing | `agentRouter.js` + `queryClassifier.js` | deterministic rules shared with the orchestrator; model call only for unrecognised text |
| Multi-agent orchestrator | `server/Agents/orchestrator.js` | classifier reused; parallel agent execution deliberately not put on the per-turn path (latency and cost are unproven) |
| Model choice | `modelRegistry.js` → `aiProviders.js` | unchanged ordering; fallback walk now a testable pure function |
| Failure handling | `aiProviders.js#runProviderChain`, `retrieval.js#safeRetrieve` | explicit fallback and degradation paths |
| Learning | `knowledgeLoader.js`, self-reflection in `index.js` | unchanged quarantine rules (`verified = false`) |

**Fixed defects**

1. **Prompt truncation** — `aiProviders.js` cut the finished system prompt to
   3,200 characters (head + last 150), discarding the knowledge and memory that
   `index.js` appended at the end. Replaced with `promptBudget.js`: per-section
   floors and caps, weighted distribution of spare characters, middle
   truncation, and a report of what was kept. The provider cap is now a 30,000
   character safety net only.
2. **History was unbounded** — `trimHistory` keeps the 10 newest turns, caps each
   turn at 4,000 characters and the whole history at 12,000.
3. **Duplicate retrieval** — the two RAG paths returned overlapping facts and
   both were appended. `mergeKnowledgeFacts` deduplicates by normalised fact and
   keeps the higher confidence.
4. **Fake routing** — ambiguous messages always paid for an AI classification
   call. `queryClassifier.js` (extracted from the orchestrator) supplies a second
   deterministic layer, so refactor/debug/why-style prompts route without a
   provider call.
5. **Silent provider failures** — the fallback loop is now `runProviderChain`,
   which records every attempt and never throws; tests cover skip, fallback and
   total failure.

**Verification actually performed**

| Check | Result |
|---|---|
| `node --check` on `promptBudget.js`, `retrieval.js`, `queryClassifier.js`, `agentRouter.js`, `aiProviders.js`, `knowledgeLoader.js`, `index.js`, `Agents/orchestrator.js` | pass |
| `npm test` | 57/57 pass (30 existing + 27 new) |
| `node --test tests/promptBudget.test.js tests/brainPipeline.test.js` | 27/27 pass |
| Real prompt measurement (security prompt + 300 facts + memory) | 10,117 chars ≈ 2,530 tokens; agent prompt intact, knowledge capped at 9,000 chars, memory intact, final fact and memory line both present |
| Live provider call / database turn | **not run** (no keys or isolated database in this session) |
| Push / deploy | **not performed** |

**Preserved**

- Every existing route, provider, agent prompt and learning job.
- The orchestrator still runs its full parallel pipeline when invoked; only its
  classifier was extracted.

---

## 9. P1 retrieval pass — 2026-10-29

The chat path now ranks the merged candidate pool instead of trusting SQL order.

- `server/retrievalRank.js` — BM25-style scoring (IDF, term frequency, length
  normalisation) plus exact-phrase, category and confidence bonuses. An evidence
  floor (`MIN_EVIDENCE_SCORE = 1.0` on lexical score only) returns an empty list
  when a query has no lexical support, so confidence alone can never manufacture
  evidence.
- `server/eval/retrievalEval.js` — recall@k, precision@k, MRR and no-evidence
  false-return rate.
- `server/tests/fixtures/retrievalCorpus.js` — 40 facts, 23 labelled queries
  (15 direct, 4 paraphrase, 4 no-evidence).
- `index.js` merges both retrievers (limit 12) then ranks to 10 before budgeting.

**Measured (k = 6, curated 40-fact pool)**

| Metric | Result |
|---|---|
| recall@6 | 1.00 (19/19 answerable queries) |
| MRR | 0.97 |
| no-evidence false-return rate | 0.00 (0/4) |
| precision@6 | 0.17 — expected with one labelled fact per query; not used as a target |

This is a **curated-pool ranking benchmark**, not a production-corpus claim: it
does not exercise SQL candidate generation, and its queries were written for the
fixture. It does prove the reranker ranks paraphrases correctly and refuses
off-topic queries, which the previous confidence-ordered SQL result could not.

**Verification** — `node --check` on the new modules and `npm test`: **64/64
pass**. No provider call, database write, push or deploy.

---

## 10. Observable turns — 2026-10-29

- `server/turnTrace.js` — a turn record with an id, query length (not text),
  ordered steps (`context`, `retrieve`, `route`, `compose`, `generate`) with
  milliseconds and primitive counts, failures, provider and total time. Nested
  objects are dropped and strings truncated, so content and secrets cannot leak
  into a trace by accident.
- `index.js` chat route records each stage and emits the finished trace in the
  final SSE `done` event; the error path emits a trace with the failure. The
  client ignores the field, so the wire contract is unchanged.
- `Agents/memoryAgent.js` — removed the `ai_response` column from its episodic
  insert; that column does not exist in `episodic_memory`, so every store had
  been failing silently. The orchestrator is still not on the per-turn path.

**Verification** — `node --check` and `npm test`: **70/70 pass** (6 new trace
tests). No database or provider was called.

---

## 11. Self-model — 2026-10-29

- `server/selfModel.js` — `buildSelfModel` derives capabilities and limitations
  from provider status, available model capabilities, knowledge provenance, the
  retrieval benchmark and uptime. It cannot report a capability that no
  available model declares.
- `GET /api/self` composes the live provider list, model catalogue, knowledge
  stats and a fresh run of the retrieval benchmark. `getKnowledgeStats` already
  degrades to zeros on database failure, so the endpoint stays readable.
- Retrieval cases moved from `tests/fixtures/` to `server/eval/retrievalCases.js`
  so production and tests use one dataset.
- `evaluateRanker` now reports the `k` it measured.

**Verification** — `node --check` and `npm test`: **76/76 pass** (6 new
self-model tests). No provider call, database write, push or deploy at that
point.




