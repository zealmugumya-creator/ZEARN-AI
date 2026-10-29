# ZEARN System Audit

<<<<<<< HEAD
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




=======
## Audit refresh (2026-10-13)

- Current source baseline before this repair was clean `main` at `62fef9b`, matching `origin/main`. No hosted credentials or Supabase data were accessed. The repair was pushed as `6326f64`; afterward, the live Pages admin HTML showed the new security-metric labels and Render `/health` returned 200 with `db: ok`. GitHub Actions metadata was not publicly readable, and the exact Render deployed SHA was not confirmed.
- The admin screenshot showed 39 `SESSION_FINGERPRINT_MISMATCH` events. Source inspection confirmed that validation compared a fingerprint containing IP address and `Accept-Encoding` on every authenticated request, logged each mismatch as `high`, and counted every high/critical row as a threat. Those values can change during normal use; this was not reliable evidence of 39 compromises.
- A local repair now checks stored/current User-Agent only for the session anomaly, rate-limits that heuristic to one event per session per 15 minutes, classifies new anomalies as medium, normalizes historical fingerprint events to medium in the summary, and excludes these heuristic events from the high/critical KPI. It does not rewrite or delete historical rows.
- Verification on this checkout: `npm run check` passed; client production build and static verification passed (14 HTML pages and 10 PWA/static files). The configured server suite passed 131/131 with loopback access enabled; security-signal tests passed separately 3/3; Vision conversation ownership/persistence tests (5) are included in the 131.
- User screenshot is evidence that an admin token was entered and the page rendered backend counts; the token itself was masked. No credential was read or transmitted in this audit. The screenshot alone does not verify which deployment SHA served the page or whether displayed counts are current after this local repair.
- The code changes are committed and pushed in `6326f64`. Pages content is verified; backend health is verified, but deployment SHA and authenticated Vision persistence are not.
- Vision Q&A previously kept its conversation only in the client page array and did not persist the question/answer text. It now uses the existing owner-scoped conversation tables, reloads server-owned history, and omits image bytes from persistence. Five helper tests cover ownership and transcript behavior. A deployed authenticated browser/database round trip remains unverified; text from pre-fix Vision sessions was not stored and cannot be reconstructed.

**Audit date:** 2026-10-13 (refresh; original source map below was completed 2026-10-06)
**Scope:** Checked-out `main` source in `ZEARN-AI`, plus official God’s Eye View and selected upstream documentation. This is a source-and-test audit, not a live production penetration test. Render dashboard settings/secrets and the live Pages deployment were not inspected.

## Audit refresh (2026-10-12)

The sections below include an older source snapshot. This current-checkout delta supersedes any conflicting commit/test/gesture status below; the user's screenshots/logs remain user-provided evidence rather than direct production access.

### Current-checkout delta (2026-10-12, after `ee24d81`)

- `main` includes pushed commits `9354acb` (uploads/memory/operational persistence) and `ee24d81` (local MediaPipe gesture control). At this refresh, the working tree starts clean and matches `origin/main`; no Render, Pages, or Supabase production settings were inspected or changed.
- `server/npm run check` passes. The full configured `server/npm test` suite passes **88/88** after a Phase 1 broad-learning fix. The newest test verifies intent detection and prompt assembly only; no real model answer was generated in this test.
- Broad-learning prompt behavior now recognizes requests such as “I want to learn everything about finance” and instructs the model to give a subject map, sequenced curriculum, and first lesson before an optional question. Actual answer quality remains unverified.
- Vision gesture source now pins `@mediapipe/tasks-vision` 1.1.0, runs recognizer plus hand-landmarker inference on live frames in the browser, requires an explicit metrics/privacy acknowledgement, shows tracking diagnostics, and opt-ins any in-app snapshot action. Mock runtime/lifecycle/stability tests pass. Webcam access, CDN/model download, browser performance, actual gesture accuracy, and deployment remain NOT TESTED.
- The [MediaPipe Tasks Vision package](https://www.npmjs.com/package/@mediapipe/tasks-vision) is Apache-2.0 per its package metadata; this does not automatically settle the separate model asset, data, or distribution terms. Review those before commercial redistribution.
- Supplied database screenshots/logs remain the latest direct evidence in this task: conversation messages/crawl cache/analytics have rows while several workflow-triggered tables are empty. No rows were fabricated and no migration or query was run against production during this refresh.
- New tracking deliverables are `ZEARN_PROGRESS.md` and `ZEARN_ACCEPTANCE_TESTS.md`; both deliberately mark production/device/provider workflows partial or untested.

- Local `main` was at `843a207` and one commit behind `origin/main` (`17f385f`). The remote commit adds a terminal `/api/vision/ask` handler, but also raises public auth limits from 8 to 30 attempts per 10 minutes and registration checks from 3 to 20 per hour. Do not merge that commit blindly. The local route chain already has a terminal handler in `serverPatch.js`, behind `requireVisionSession` and `validateVisionPayload`; client and route response contracts still need an HTTP-level test. Verify the deployed SHA before concluding that the remote handler caused or fixed the screenshot's text-only response.
- `aiProviders.js` has an image-specific provider path that only calls configured multimodal providers; it does not intentionally fall through to the ordinary text-only provider chain. If no compatible vision provider is configured or all fail, it returns an explicit warning. This is source evidence, not proof that Render has a valid vision model/key or that captured image bytes arrived.
- User-provided Supabase screenshots show `conversation_messages` populated (152 rows) and `chat_turns` (7), while `curiosity_log`, `conversation_summaries`, `episodic_memory`, `evidence_chain`, `goods_ledger`, and `analytics_alerts` are empty. `analytics_daily` (28), `analytics_events` (157), and `crawl_cache` (285) are populated. These tables have different write triggers; an empty table is not by itself evidence that its feature should have generated rows. In particular, crawl cache records fetched URLs, artifacts are ZIPs created through the build flow, and goods/evidence rows require their respective inventory/security workflows.
- Render logs supplied by the user show one curiosity cycle saving 2 facts, and a later cycle ending with “No usable HTTPS sources”; this supports an intermittent source/search failure, not a continuously successful crawler. The current local change records no-source/model/error outcomes, but it has not been deployed or checked against the live database.
- Local edits include additive curiosity/crawl/artifact and memory migrations, startup diagnostics, file text extraction using declared `mammoth`/`pdf-parse` dependencies, and chat continuity changes. None of these SQL migrations has been applied to production by this audit.
- Added a shared consent gate for both episodic memory and long-term profile/fact extraction: ordinary conversation, even if long or code-heavy, is no longer persisted as user memory unless the user explicitly asks ZEARN to remember/save it. The exact “for this test, remember …” request remains supported. Curiosity persistence and multipart parsing were split into dependency-free helpers. The complete configured server suite now passes **82/82**; `npm run check` passes. The server's `node_modules` is still absent, so this does not verify starting Express or running live DB/provider integration tests. Online npm install remained silent/hung and offline install failed because `docx` is not in the local npm cache.
- Found and fixed a concrete upload defect: the shared browser header helper set `Content-Type: application/json` on a `FormData` upload, preventing the browser from adding the multipart boundary. The upload now removes that header, and the extractor rejects missing/invalid multipart boundaries instead of treating raw multipart bytes as readable text. Multipart parsing is isolated and has tests for browser boundaries, short code files, path stripping and empty uploads; the form-to-live-backend extraction path still needs end-to-end verification.
- The previous Vision screenshot's assistant statement (“text-based AI … cannot visually observe”) is inconsistent with current source's multimodal-only routing. Likely causes to distinguish with production evidence are a stale deployed SHA, missing/invalid model configuration, a failed capture/empty frame, or a non-vision response contract. No live endpoint or Render environment was inspected here.

### Updated capability status

| Capability | Current source evidence | User-facing evidence | Verified status |
| --- | --- | --- | --- |
| Chat transcript persistence | Owner-scoped message persistence and server-loaded history; local continuity edits exist | 152 message rows and recent `What is Node.js` conversation | Partially verified; older rows and 4 rows in that specific conversation are visible, but user reports recent displayed history is missing; live endpoint/UI test open |
| Turn/idempotency ledger | Separate `chat_turns` table | 7 completed rows | Exists, but it is not a mirror of every message; reconcile semantics and stuck-turn behavior |
| Vision image Q&A | Authenticated `/api/vision/ask` middleware + terminal patch route; multimodal-only provider router | Screenshot showed text-only claim | Not accepted as working until an authenticated valid image reaches a vision provider and grounded output is shown |
| Curiosity | Scheduled loop and fact writes; local patch adds attempt outcomes | Logs show one successful 2-fact cycle then a no-source cycle; Supabase table screenshot shows 0 rows | Deployment/schema mismatch or runtime write failure remains possible; test after migration/deploy |
| Web crawl/cache | HTTPS fetch/cache code; rows written on actual URL fetches | 285 cached rows, last crawl timestamp shown in screenshot | Cache has data; this does not prove each search call or freshness/expiry handling works |
| Upload/document reading | Browser/backend paths; DOCX/PDF extraction dependencies declared | User reports uploads/read-code failing | Not verified; full deps/tests unavailable, file type and image OCR paths need separate end-to-end tests |
| ZIP artifacts | Owner-scoped ZIP catalog and build flow | No artifact rows shown | Expected empty until a ZIP build succeeds; generic uploads are not artifacts |
| Gesture recognition | Current source has local MediaPipe recognizer + hand-landmarker loop, consent and diagnostics | No user-provided evidence of an actual successful webcam run | Unit-tested mock runtime; actual browser, camera, models and deployed build remain NOT TESTED |

## Executive finding

ZEARN is a working Node/Express + PostgreSQL product with a static browser client, account/chat persistence, multiple model-provider adapters, retrieval, browser image capture, document generation, and a project ZIP generator. It is not yet the persistent, project-centered agentic workspace described in ZEARN 2.0. Several agent and frontend implementations coexist; canonical server-loaded chat history and thread summaries are implemented, and owner-scoped project/task records and database-backed project ZIP artifacts now have additive schema migrations and basic APIs. These latest project/task/artifact slices still need live database/deployment verification. Durable agent runs, isolated code execution, a real Git workspace, and a production-ready MCP client remain absent.

At the Phase 1 baseline, the highest-priority issue was production authentication and API tenant ownership. Phase 2 has since enabled production login by default and explicitly in the Render blueprint, then hardened selected routes. This does not yet constitute a full API authorization review: all-route owner checks, HTTP-level cross-account tests, live Render/Pages behavior and device credentials remain open. See the dated Phase 2 delta below.

## 1. Current architecture

```text
Browser → Cloudflare Pages static client (`client/`)
        → HTTPS API/SSE → Render Node 20 service (`server/index.js`, Express)
                           ├─ chat/context/web search/office generation
                           ├─ AI provider adapters + task/model routing
                           ├─ memory, knowledge/RAG, learning and background jobs
                           ├─ vision and security validation
                           ├─ document/project ZIP generation
                           ├─ custom in-process MCP-like gateway
                           └─ business/security/analytics/network routes
                                ├─ PostgreSQL (`DATABASE_URL`, shared pool)
                                ├─ configured model providers
                                └─ local/compatible inference if reachable
```

### 2. Frontend

- The primary Render-served client is the static vanilla-JS app under `client/`, with separately served HTML panels. Express serves `CLIENT_DIR` as static content.
- `client/src/` contains a React/Vite app and API service, but `client/index.html` is a separate hand-authored page and does not mount `src/main.tsx`. This is a dual-frontend maintenance risk: fixes to one implementation may not reach the served app.
- Visible modes and buttons do not establish that a durable workspace, execution engine or fully implemented agent exists.

### 3. Backend, database and persistence

- `render.yaml` configures the Render service: Node, `server/` root, `npm install`, `node index.js`, `/health`, auto-deploy. `server/db.js` creates one shared PostgreSQL pool from `DATABASE_URL` (max 8); without it, only limited local/in-memory operation is possible.
- The account screenshot shows a separate Supabase project named `zearn` in `eu-west-1`, distinct from `agribridge`. The screenshot does not reveal its schema or prove that Render's `DATABASE_URL` targets it. `cd server && npm run db:check` now provides a read-only check of the chat tables/indexes against the configured database; it does not reveal the URL or modify schema/data.
- Newer Supabase screenshots show `knowledge`, `conversations` and `conversation_messages`, but no `chat_turns` in the visible alphabetical list. Render Shell is unavailable on the shown free compute plan. Both base schema files now declare `knowledge_fact_unique UNIQUE (fact)`, matching `knowledgeLoader.js`; prefix-based dedupe/index SQL from the pasted material does not match runtime behavior. A safe additive chat-ledger migration exists locally but requires checking the existing column types and has not been applied.
- Startup creates tables with `CREATE TABLE IF NOT EXISTS`; SQL schema files also exist in `services/database/`. No single enforced migration runner/version ledger was found in the inspected startup path.
- `conversations` and `conversation_messages` persist per owner key. List/read/delete check ownership. In the local Phase 3 change set, chat loads recent owner-scoped rows from PostgreSQL, ignores browser history, saves each turn before inference/completion, and uses UUID request IDs with transactional de-duplication, exact-payload checks, replay for completed requests, and a per-conversation active-turn guard. A same-page manual retry reuses the original request ID. The unit/fake-store tests still need database-backed migration, two-account and concurrent-turn integration tests; retry recovery after reload is also missing.
- An initial owner-scoped project/task/artifact domain exists: `zearn_projects`, nullable `conversations.project_id`, `zearn_tasks`, and `zearn_artifacts`. Generated project ZIPs can be stored as bounded `BYTEA` data, listed, downloaded and deleted through owner-scoped APIs; the sidebar displays the current owner's saved packages. Tasks currently have title, description, priority and status only; dependencies, assignments, runs, checkpoints and general document artifact indexing are not implemented. The schema and endpoints are source/unit-test verified but have not been verified against the live configured PostgreSQL database.

### 4. Authentication and tenancy

- Two auth implementations exist: `securitySystem.js` (used by main account routes) and a separate `auth.js` JWT/table implementation. Keep one canonical account/session contract to avoid divergent semantics.
- Chat/conversation routes use `resolveConversationIdentity` and `getConversationOwnerKey`, supporting a verified account or high-entropy guest session. Conversation ownership is checked in SQL.
- Production `REQUIRE_LOGIN` now defaults to true and `render.yaml` explicitly enables it. Signup, login and OAuth callbacks are the only public API auth paths. The live Render environment and account flow were not inspected.
- Several routes visibly use `x-session-id` directly (including memory and MCP APIs); their safety depends on the global gate and unforgeable session IDs. Establish a verified principal on every protected route and scope all database operations to it. Guest routes need an explicit, bounded allowlist.
- Evidence for organization/workspace RBAC, universal MFA enforcement or tenant isolation across every feature was not found. Treat these as missing until route-by-route tests prove otherwise.

### 5. AI providers and models

- `aiProviders.js` has a replaceable provider cascade: compatible/local inference, Together, Mistral, Cohere, OpenRouter, OpenAI, Grok, Anthropic and Gemini. Multiple key slots/cooldowns exist for selected providers. Availability depends on server configuration and provider health.
- `taskRouter.js` classifies work and selects environment-driven provider ordering/task-specific model names. Render blueprint defaults selected coding/planning/review/document tasks to OpenRouter Auto; other providers are fallbacks only when configured.
- Vision uses a separate provider path (configured compatible/local vision, Gemini, Grok, Anthropic, OpenRouter, Together). The selected model must accept image content. No live credentials or end-to-end provider call were tested.
- `modelRouter.js` has a registry and in-memory success/latency tracking. Capability scores are source-defined, not Zearn benchmark results; telemetry is not a durable evaluation system. Hardware-aware local selection, persisted evaluations, explicit cost/privacy policy and capability discovery remain unbuilt.
- Do not copy model weights or third-party source code into the app as a shortcut. Integrate serving APIs/runtimes and review code license, weight license, hardware, model terms and provider policy separately.

### 6. Conversation memory and knowledge

- `memorySystem.js` stores profiles, user memories and summaries in PostgreSQL. The chat path calls `buildMemoryContext()` and injects profile, selected saved memories and recent summaries into its system prompt. Memory therefore reaches inference; it is not just a panel.
- Current-thread messages are now used as canonical model history in the local Phase 3 change set. Active-thread rolling summaries are loaded only for the matching owner and conversation, are carried forward when updated, and use saved database rows. Topic, unresolved-question and decision records are not yet maintained as structured fields; the update is not deployed.
- Knowledge/RAG is separate from conversation memory: a loader, retrieval/search and source-aware web learning exist. Prior Render logs in the conversation reported a file-count warning followed by only 30 knowledge files selected; recheck the deployed loader against those logs before claiming the whole corpus was ingested.
- Automatic memory extraction and web learning should be data-minimized and user-controllable; retrieved text is untrusted and must never authorize tools.

### 7. Agents and orchestration

- `agentRouter.js` has task/agent classification and specialized prompt paths. A separate `server/Agents/` tree contains another agent implementation; `server/orchestrator.js` is a third path. `index_integration.js` contains integration instructions/examples; that alone does not prove it is the production chat path.
- Main `/api/chat/:conversationId` makes a routed model call, injects context and may parse MCP-like calls from the completed model response. It does not create a durable task graph, agent-run records, checkpoints, pause/resume state or isolated workspaces.
- `/api/agent/build` does plan → generate files → model review → static validation → ZIP. This is a bounded project generator, not a filesystem/terminal coding agent: it does not install dependencies, execute generated code, run the test suite, preview an app or repair based on observed build/test results.

### 8. Tools and MCP

- `mcpGateway.js` supports configured PostgreSQL, filesystem, calendar, cloud-storage and HTTP adapters, audit rows, risk levels and approval records.
- This is a custom in-process adapter, not a complete MCP client connecting to external stdio/HTTP MCP servers. Tool calls are represented as textual `mcp_tool_call` blocks and parsed from model output. Processing occurs after the response; low-risk tools may run automatically, higher-risk calls can await approval.
- MCP server configurations are stored in JSONB. Listing masks several credential fields, but the source calls config “encrypted-ready”; application-level encryption/secret vaulting is not evident here. Review auth, URL/SSRF policy, secret storage, schemas, owner scoping and approvals before expanding access.

### 9. Files, coding, artifacts and Git

- `docAgent.js` creates documents/spreadsheets/presentations and project ZIPs. The project builder rejects unsafe paths/secrets and checks JSON plus JavaScript syntax with `node --check`, without executing generated code. Project ZIPs can now be copied to an owner-scoped PostgreSQL artifact catalog (6 MiB per file) and revisited from the sidebar; ordinary generated documents still use temporary local files.
- A project-archive artifact lifecycle exists, but there is no persistent project file workspace, diff/version history, source restore workflow, object-storage adapter, aggregate storage quota, or durable catalog for all document formats.
- The React API client explicitly says code execution is disabled. No sandboxed generated-code runner, terminal, package manager workflow, Git branch/worktree/checkpoint or repository-aware edit loop was found in the active backend.

### 10. Vision and God’s Eye View

- `client/vision-panel.html` captures a browser camera frame with permission, downsizes it and sends it on demand; it does not continuously stream video to an AI. Backend checks include account session, MIME/signature, payload size and rate limit, followed by a multimodal provider route. This is snapshot analysis, not continuous surveillance or movement tracking.
- Existing vision restrictions exclude face identity/biometric identification and inference of intent/authorization. Preserve those boundaries. Any camera capability should be explicit, consent-based, visible and locally controlled, with a narrow retention/deletion policy.
- God’s Eye View is a separate local-first geospatial visualization/public-data MCP tool, not an image model, CCTV connector or replacement for ZEARN’s vision path. Its policy describes it as an exploration/demo/learning client, not a hardened production service. Do not expose its local MCP endpoint publicly or proxy arbitrary GEV tools from Render.
- GEV’s software license does not cover every bundled/runtime dataset; its license calls out third-party data restrictions, including non-commercial terms for some bundled material. Review each dataset/feed before shipping or commercial use.

### 11. Deployment and duplication

- Render is configured for the Express backend; Cloudflare Pages publishes the `client/` assets. Root Vercel/Railway configuration and old copies of client HTML under `server/` add deployment ambiguity. Verify both deployed commits when changing code.
- Consolidation targets: (1) vanilla client vs React client, (2) auth/session systems, (3) `agentRouter`, `server/Agents` and `orchestrator`, (4) duplicate static HTML, and (5) in-code DDL vs SQL schema files.

## 12. Capability matrix

Legend: **✓** source/test verified; **◐** partial, conditional or not end-to-end verified; **—** absent/not found. “Working” is stricter than “UI exists.”

| Capability | UI | Backend | Correct model/data path | Tool/runtime | Working status |
|---|---:|---:|---:|---:|---|
| Chat | ✓ | ✓ | ◐ configured provider; local change uses owner-scoped DB history | SSE + retrieval/web | ◐ server-authoritative history implemented locally; deployment and DB integration unverified |
| Private chats | ✓ | ✓ | ✓ | owner-scoped conversation SQL | ◐ strong chat-route checks; whole-API tenant audit remains |
| Memory | ✓ | ✓ | ◐ user profile plus local active-thread rolling summary | PostgreSQL memory functions | ◐ local thread summary wired; decisions/tasks and integration tests remain |
| Knowledge/RAG | ◐ | ✓ | ✓ evidence injected | PostgreSQL/local retrieval | ◐ old Render logs show corpus-count discrepancy |
| Web research | ✓ | ✓ | ✓ search evidence injected when triggered | DuckDuckGo/Wikipedia/platform lookup | ◐ source-aware; external availability/coverage varies |
| Coding answer | ✓ | ✓ | ✓ text model | prompt-based response | ◐ code help exists; no repository editing |
| Build project/ZIP | ✓ | ✓ | ✓ planning/code/review calls | path/secret checks, syntax/JSON checks, ZIP | ◐ real generator; app not executed or tested |
| Terminal/sandbox | ◐ scaffold | — | — | execution explicitly disabled in client API | — |
| Git/worktrees | — | — | — | none found in deployed path | — |
| Vision/image Q&A | ✓ | ✓ | ✓ routed only to configured multimodal provider | browser capture, MIME/size/rate/session guards | ◐ snapshot path exists; provider config/E2E unverified |
| Continuous camera tracking | ◐ camera UI | — | — | no continuous stream/tracking engine | — |
| Document generation | ✓ | ✓ | ✓ text model output | DocAgent + temporary download | ◐ generated files work; most formats remain temporary |
| Project ZIP artifacts | ✓ | ✓ | model-produced source | PostgreSQL `BYTEA`, owner-scoped list/download/delete | ◐ implemented in source; DB/deployment not live-verified |
| Agents/orchestration | ✓ mode UI | ◐ multiple implementations | ✓ routed calls | no durable task/run scheduler | ◐ prompt routing, not full observable runtime |
| MCP integrations | ✓ panel | ◐ custom adapters | ◐ textual model tool marker | DB/filesystem/calendar/cloud/HTTP | ◐ not protocol-complete MCP; auth/secrets need hardening |
| Coworking/RBAC | ◐ sharing-like UI | — | — | no project role/ACL workflow found | — |
| God’s Eye View | separate project | — in ZEARN | — | separate local MCP/globe | — not integrated; keep optional/local until secured |

## 13. Key gaps and risks

1. **P0 — Production API identity is not declared in Render blueprint.** Code defaults to guest-friendly mode. Confirm the live setting and test unauthenticated/cross-account requests.
2. **P0 — Session-header tenancy is broader than conversation tenancy.** Make principal verification and owner scoping uniform before adding tools.
3. **P1 — Conversation continuity has partial local fixes but lacks deployment-grade verification.** Server history, active-thread summaries, request de-duplication and turn ordering are wired locally; DB integration tests, recovery UX and durable decision/task state remain.
4. **P1 — Frontend and agent duplicates create drift.** The React scaffold and vanilla served page, plus multiple orchestrators, make feature ownership unclear.
5. **P1 — Project generation is not agentic execution.** It packages source after static checks; no sandboxed build/tests/preview.
6. **P1 — MCP needs a security review.** JSON configs, session identity, URL/file/database reach and model-text parsing require strict schemas, secret protection, ownership checks and approval tests.
7. **P2 — Durable project ZIPs are an initial slice only; no source workspace, aggregate storage quota, artifact retention controls or Git checkpoints.**
8. **P2 — Model scores are not evidence-based benchmarks.**
9. **P2 — Vision is on-demand capture, not live tracking.**
10. **P2 — Historical learning-loader logs need reconciliation.** Previous Render logs said 572 files were found then only 30 selected.

## 14. Recommended target architecture

```text
One UI → authenticated Workspace API → project/thread/task/run/artifact services
                                      → orchestrator with persisted state/approvals
                                      → capability-aware model gateway
                                      → permissioned tools (sandbox, Git, web, vision, MCP)
                                      → memory/context (canonical messages + thread/project state)
                                      → PostgreSQL migrations + tenant ownership
                                      → durable artifact storage and authorized downloads
```

Foundational constraints: backend-derived identity; server-canonical messages; structured and separately authorized tool calls; isolated/resource-limited code execution; provider secrets server-side; explicit approval for production/destructive actions; and execution claims backed by recorded evidence.

## 15. Upstream research notes

- [Qwen3-VL](https://github.com/QwenLM/Qwen3-VL) is a candidate image/video/spatial vision-language backend. Integrate via a serving endpoint/runtime and validate model size, license and hardware; do not copy its weights into the web service.
- [God’s Eye View security policy](https://github.com/bilawalsidhu/gods-eye-view/blob/main/SECURITY.md) describes a local-first, non-hardened service and loopback-limited HTTP MCP. Its [changelog](https://github.com/bilawalsidhu/gods-eye-view/blob/main/CHANGELOG.md) documents local stdio MCP; use as a future local integration, not public exposure.
- [God’s Eye View license](https://github.com/bilawalsidhu/gods-eye-view/blob/main/LICENSE) distinguishes source licensing from third-party datasets.
- [OpenHands releases](https://github.com/OpenHands/OpenHands/releases) show active upstream development as of this audit; study its isolated development workflow rather than duplicate its entire product.
- [LangChain Deep Agents documentation](https://docs.langchain.com/oss/javascript/deepagents/overview) describes planning, filesystem-backed context, subagents, memory, permissions and human approval as patterns to evaluate. It does not solve ZEARN tenancy by itself.
- Qwen3-Coder, Kimi open models, Aider, Mistral Vibe, SWE-agent, llama.cpp, Ollama, vLLM, SGLang, LiteLLM and Open WebUI remain candidates for comparative evaluation in later phases. Recheck official repositories, model/weight licenses, runtime compatibility, hardware and cost at implementation time.

## Audit boundary

Phase 1 source mapping and local regression checks are complete. This does **not** certify Render/Pages settings, provider credentials, production database contents, all-route tenant security, camera-device access or generated projects as runnable.

## Phase 2 implementation delta (2026-10-06)

- Production `REQUIRE_LOGIN` now defaults to true and `render.yaml` sets it explicitly; local non-production remains guest-friendly unless overridden. Only register/login and OAuth callback routes bypass the gate.
- Memory, MCP, analytics, project-build and generated-file routes use resolved owner identity; generated artifacts carry owner sidecars and foreign-owner file reads fail closed.
- System metrics, incident records/actions, alert dispatch/stream and RootNet routes now require the administrator guard until device/service identities are implemented.
- Notebook URL fetching now requires HTTPS, rejects private/reserved DNS results and redirects, pins the validated IP, and applies time/response-size limits.
- A hardcoded monitor-page password was removed from both the active served page and duplicate source. Preview URLs remain expiring high-entropy bearer links and are served with a restrictive CSP sandbox.
- Seven authorization tests, two URL-safety tests, three upload-safety tests and 31 regression tests passed locally (43 total). These exercise helper policies and file ownership logic, not a live HTTP cross-account attack matrix.
- Query-string credentials are no longer accepted by the API login gate. The legacy MFA send/verify endpoints now fail closed with `501` until a secure delivery/challenge flow is implemented; the current login UI already reports MFA as unsupported. Admin page shells are not treated as a data boundary; protected API routes remain admin-gated. The alerts SSE route still needs a safe short-lived-ticket design because `EventSource` cannot attach an admin header.
- Admin learning/knowledge-write and user-list routes now use the shared admin middleware. Credentials are header-only (including the existing GitHub workflow's `x-admin-key` header); JSON-body and URL credentials are not accepted.
- CORS now uses exact origin allowlist matching; chat/notebook streams and file downloads no longer override the shared middleware with reflected or wildcard `Access-Control-Allow-Origin` headers.
- Multipart notebook extraction is capped at 12 MB, in-memory HTML previews at 1 MB and generated temporary text files at 2 MB; oversized requests are rejected with HTTP 413.
- The active `server/index.js` and `server/serverPatch.js` route families have now been inventoried. This is a source review; dynamic/plugin routes and deployed configuration still need live verification.

### Active HTTP route access inventory

| Route family | Access control in source | Data scope / remaining note |
| --- | --- | --- |
| `/health`, `/genesis/status` | Public | Health and aggregate knowledge/capability metadata only; keep responses free of secrets and user data. |
| `/api/auth/register`, `/api/auth/login`, `/api/auth/oauth/:provider` | Public + rate limits | Account entry points; registration assigns ordinary `user` role server-side. |
| `/api/auth/mfa/*` | Login gate; endpoints return `501` | No configured secure delivery/challenge flow; users with MFA enabled cannot currently finish login. |
| `/api/projects/*`, `/api/conversations/*`, `/api/memory/*`, `/api/analytics/track`, `/api/analytics/user`, `/api/agent/build` | Account/validated guest identity; owner-scoped where persistent | Projects and conversations use the same verified owner key; attaching a conversation verifies project ownership in SQL. Continue with cross-account HTTP tests. |
| `/api/files/*`, notebook extract/fetch, preview creation | Account/validated guest identity | Files are owner-checked; preview retrieval is an expiring 192-bit bearer URL and remains intentionally viewable by anyone holding that URL. |
| `/api/vision/*` | Verified vision session and payload validation | Account-required; live provider behavior and retention still need deployment testing. |
| `/api/mcp/*` | Resolved conversation identity; audit is additionally admin-only | MCP records are keyed to the resolved owner; the feature remains an in-process gateway, not a production sandbox. |
| `/api/search/*`, `/api/notebook/ask`, `/api/notebook/studio`, `/api/template/*` | Global account login gate | Request-scoped, non-persistent operations; provider/API cost and request-size limits need separate review. |
| `/api/admin/*`, knowledge writes, system metrics, network, RootNet, incidents, alerts, business/staff reports | Shared admin middleware | Header credential only; supported headers are `x-admin-token`, `x-zearn-token`, and `x-admin-key`. |
| `/api/providers`, `/api/knowledge/stats`, `/api/thoughts`, `/api/brain/state`, `/api/router/stats` | Global account login gate | Shared operational metadata, not per-user private data. Review individual response fields before exposing more telemetry. |

`server/Agents/index_integration.js` declares an additional set of routes but no active import/mount was found during this source scan. Treat those routes as inactive; if the module is mounted later, add authentication and ownership middleware before enabling it.
- Phase 2 remains **in progress**. The complete route inventory, two-account HTTP integration coverage, live account creation/login, migration/recovery behavior and deployed Pages/Render check still need to be completed before claiming tenant isolation.

## Phase 4 initial project-container delta (2026-10-07)

- Added an additive migration for `zearn_projects` and nullable `conversations.project_id`; existing chats remain intact and unassigned.
- Backend startup creates/ensures the same schema. Project create/list/detail APIs are scoped by the verified account/guest owner key, and conversation creation checks that a selected project belongs to that owner.
- Sidebar now supports project creation/selection, filters the conversation list to the selected project, and attaches new conversations to it. The selected project name and description are included in model context as user-provided data, explicitly not system instructions.
- Unit/browser-script tests pass locally. No production SQL migration, HTTP integration test, or live Render deployment has been performed for this delta. Task graphs, workspace membership, files, decisions, artifacts, and project restore remain unimplemented.
>>>>>>> origin/main
