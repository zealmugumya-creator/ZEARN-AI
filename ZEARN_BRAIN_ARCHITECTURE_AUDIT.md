# ZEARN Brain Architecture Audit

**Audit date:** 2026-11-04  
**Repository state:** `claude/build-part1` at `5bdc2fb`, tracking `origin/claude/build-part1`; working tree clean at audit start. Git required a command-scoped `safe.directory` override because of repository ownership metadata; no Git configuration was changed.  
**Scope:** Read-only review of the local checkout, its code/configuration, and the supplied architecture notes. No application files or dependencies were changed. The five requested reports are the only intended new files.

## Executive assessment

ZEARN is a substantial Node/Express application with a measured, intentionally single-model production chat path, PostgreSQL-backed knowledge and memory, retrieval evaluation, source/evidence handling, security mechanisms, a project builder, durable run controls, vision, and operational telemetry. The architecture is more mature than a chatbot prototype. The central cognitive architecture described in the notes is **partially implemented**: components exist, but they do not yet form one coherent knowledge-to-planning-to-specialist-to-verified-learning loop.

The most important architectural fact is that [server/index.js](server/index.js) explicitly excludes `agentRouter.js` and `orchestrator.js` from the main chat route; the active route is single model call plus context and optional post-generation MCP interpretation. The standalone `server/Agents/orchestrator.js` is a legacy multi-agent implementation with an unsafe quality heuristic and non-owner-scoped knowledge retrieval. Treat it as dormant code, not an active executive brain.

The best path forward is incremental: preserve the active chat baseline; first make knowledge tenancy, typed provenance, and trust boundaries explicit; then instrument actual retrieval and context use; then introduce a benchmarked executive planner and specialists behind an opt-in feature flag. Make project building and document/media ingestion join this same context and evidence model only after these boundaries are tested.

## Architecture as implemented

```text
Chat request
  -> identity + canonical owner-scoped conversation load
  -> global knowledge retrieval (semantic when configured, else lexical)
  -> rerank/admit evidence into per-turn Workspace
  -> assemble system context + memory + MCP descriptions + optional web evidence
  -> character-budget prompt composition -> provider call
  -> parse MCP-shaped tool calls from model response -> permission/approval gateway
  -> response, persistence, provider trace, turn trace; background memory extraction

Project build (separate route)
  -> persistent owner/project-scoped run + checkpoints/cancellation
  -> plan -> generate -> model review/repair -> static validation / bounded retry
  -> optional Daytona/E2B checks -> package and persist artifact
```

This is a useful modular foundation. It lacks a consistently enforced trust/provenance envelope that survives from file intake through extraction, knowledge storage, retrieval, prompt assembly, model/tool decisions, and audit output. The knowledge graph is currently a domain-specific staff/incident graph, not the general concept graph described in the user vision.

## Findings

Each finding lists evidence, observed behavior, gap, recommendation, affected components, proof tests, priority, and phase. Phases align with [ZEARN_IMPLEMENTATION_ROADMAP.md](ZEARN_IMPLEMENTATION_ROADMAP.md).

### B-01 — Main chat has no active executive or coordinated specialists

- **Evidence:** `server/index.js` imports only `MemoryAgent` for agent integration at lines 104–110 and comments at lines 104–106 that `agentRouter.js`/`orchestrator.js` are deliberately unused pending benchmark. Main chat retrieves context and calls `callAI` at lines 716–930. `server/Agents/orchestrator.js` separately classifies, runs parallel agents, synthesizes and critiques (roughly lines 120–238); `server/Agents/index_integration.js` says it is an integration patch and shows example routes, not the production wiring. `server/agentRouter.js` has a separate keyword/provider router.
- **Current behavior:** Production chat assembles a shared prompt but delegates no specialist subtasks. Project build uses sequential model stages, not the general specialist framework. Several agent implementations exist, but the live chat route does not invoke them.
- **Gap:** No canonical task object, planner-owned plan, specialist contracts, evidence-return protocol, shared task state, bounded delegation policy, or arbitration/verification step. Dormant paths disagree on memory, routing, and output semantics. The old orchestrator's `scoreResponse` rewards length, Markdown structure, and agent count rather than correctness.
- **Recommendation:** Preserve the single-call path as control. Define task/plan/step/result/evidence schemas and a central executor that owns context, budget, authorization, deadlines, and final verification. Add specialists incrementally behind a flag and promote only after paired evaluation shows reliable gains over the baseline.
- **Dependencies/components:** `index.js`, `agentRouter.js`, `Agents/*`, `orchestrator.js`, provider router, turn trace, evaluation fixtures.
- **Tests required:** Deterministic planner routing; specialist contract/schema validation; partial agent failure and timeout; malicious specialist output treated as untrusted; evidence-preserving synthesis; controlled A/B benchmark including latency/cost and task success; regression proving disabled path equals baseline.
- **Priority/phase:** P1, Phase 3.

### B-02 — Memory has useful pieces but incomplete semantic/procedural/project memory boundaries

- **Evidence:** `server/memorySystem.js` sets up `user_memory` and `episodic_memory`, profile and conversation summaries (`setupMemoryTables`, `buildMemoryContext`, `extractMemoriesFromConversation`). `server/Agents/memoryAgent.js` retrieves fact rows and session episodes; writes episodes only when `explicitlyRequestsMemory` passes. The active route calls `buildMemoryContext` at `index.js:817–820` and asynchronously invokes extraction/store at `1077–1100`.
- **Current behavior:** Conversation history, profile, summaries, explicitly requested episodic memory, and shared fact retrieval coexist. Query-term `ILIKE` matching is used for episodic context; profile/session IDs are the primary scope. Curiosity/self-reflection and promotion/quarantine code provide additional learning-adjacent mechanisms.
- **Gap:** There is no common typed memory record separating user instructions/preferences, independently sourced facts, procedures, project state, task scratchpad, and outcomes. Memory retrieval is mostly lexical and may surface stale or mismatched episodes. The main `knowledge` corpus is shared; project-specific memory lifecycle and explicit retention/expiry controls are not integrated into retrieval. Extracted profile memory and episodic storage need consistent consent, provenance, deletion, and review semantics.
- **Recommendation:** Define memory classes and scope IDs (turn/task, conversation, user, project, organization/global) with explicit retention, consent, provenance, verification state, and deletion policy. Make retrieval scope explicit and default to the narrowest scope; expose task scratchpad separately from durable memory.
- **Dependencies/components:** `memorySystem.js`, `memoryConsent.js`, `Agents/memoryAgent.js`, `conversationHistory.js`, schema/migrations, chat/project context assembly.
- **Tests required:** Cross-user/project isolation; consent/no-consent writes; deletion/retention; memory-class separation; stale/conflicting memories; retrieval ranking and budget behavior; migration compatibility.
- **Priority/phase:** P1, Phase 1.

### B-03 — The existing graph is not the intended general knowledge graph

- **Evidence:** `server/knowledgeGraph.js` exposes `recordIncidentInGraph`, high-risk staff/camera hotspots/staff profiles, and graph-context retrieval. Its entities are staff, incidents and cameras; `services/database/schema_v4.sql` should be checked alongside migrations before schema changes. General RAG lives separately in `knowledgeLoader.js`.
- **Current behavior:** Domain graph relationships aid a business-security workflow. Global knowledge facts have no entity nodes or typed relationships.
- **Gap:** No persistent links among concepts, documents, claims, procedures, projects, evidence or contradictions for general reasoning. A query cannot traverse “authentication depends on authorization policy” across separately ingested sources.
- **Recommendation:** Build an additive claim/entity/relation layer with typed edges, source spans, validity intervals, confidence/verification, tenant scope, and contradiction/supersession links. Keep existing incident graph tables intact; use adapters or separate tables rather than a rewrite.
- **Dependencies/components:** `knowledgeGraph.js`, `workspace.js`, knowledge migrations, retrieval/ranker, admin review.
- **Tests required:** Relation persistence/traversal, cycles and duplicate entities, tenant scoping, contradiction handling, source-span integrity, retrieval quality with/without graph expansion.
- **Priority/phase:** P2, Phase 2.

### B-04 — Retrieval and evidence are active and evaluated, but knowledge is mostly unstructured facts

- **Evidence:** `knowledgeLoader.js` loads curated JSON and stores `fact/source/category/confidence/verified/evidence`; vector search is optional and falls back to Postgres full-text then keyword matching (`retrieveRelevantKnowledge`). `index.js:726–753` retrieves a 60 candidate pool, reranks/selects, creates a per-turn `Workspace`, admits claims within a 4,000-character evidence budget, and records a retrieval/workspace trace step. `retrievalRank.js`, `retrieval.js`, `eval/retrievalEval.js`, `eval/holdout.js`, and tests provide lexical ranking, selection and frozen fixtures. Web evidence is labelled untrusted at `index.js:892–895`.
- **Current behavior:** Retrieval reaches the live planner/model prompt via `formatKnowledgeBlock`; the retrieval path records candidate/fact counts and admission summary. Vector setup depends on a configured local embedding endpoint and pgvector; otherwise lexical retrieval applies. Sourced web retrieval is separate from memory knowledge.
- **Gap:** Knowledge row shape does not carry robust document IDs, offsets/chunk IDs, content hash, author/tenant, capture time, source trust class, or extraction method. Confidence is not a calibrated probability. Vector ranking returns rows directly without the same reranker path in `knowledgeLoader.js`; project/user-specific filtering is absent on global knowledge. Exact evidence actually relied on by the model is not observable: trace says counts and budget decisions, not stable IDs/source references for prompt claims or citations. Retrieval eval fixtures do not establish upload-to-answer relevance across real heterogeneous corpora.
- **Recommendation:** Use typed claim/evidence records with immutable source references and calibrated status labels; unify lexical/vector candidates before one reranker and admission policy; partition/filter by scope and trust; preserve claim IDs into context, trace, citations and final answer verification. Add a corpus-specific end-to-end evaluation suite.
- **Dependencies/components:** `knowledgeLoader.js`, `retrieval.js`, `retrievalRank.js`, `workspace.js`, `promptBudget.js`, `index.js`, vector setup/migrations, evaluation corpus.
- **Tests required:** Upload-to-retrieval-to-prompt integration; vector and lexical parity; tenant filtering; source passage citations; token/character truncation under adversarially long sources; retrieval metrics and contamination tests; exact evidence-use trace.
- **Priority/phase:** P1, Phase 1–2.

### B-05 — Context budgeting is a strength, but character-based truncation is only an estimate

- **Evidence:** `server/promptBudget.js` budgets named sections to a 24,000-character maximum, records kept/truncated/dropped sections, and trims history separately. `index.js:915–922` uses `composeTurnPrompt` and records section stats; tests cover knowledge/memory survival and truncation.
- **Current behavior:** It prevents the prior silent first-N-character truncation and gives explicit estimates. Section allocation reserves weighted/min/max slots; history is sent separately.
- **Gap:** Token estimate is `ceil(chars/4)` and provider/model tokenizers, multimodal image payloads, and provider-specific system limits vary. Middle truncation can remove the exact source passage or relation that justifies a fact. It reports section-level truncation, not which evidence claims were cut.
- **Recommendation:** Retain the deterministic allocator but add provider-aware tokenizer/limit adapters and claim-boundary truncation; order evidence by score and keep provenance attached. Record actual provider token usage when available and reconcile estimates.
- **Dependencies/components:** `promptBudget.js`, `aiProviders.js`, evidence IDs, model registry and trace.
- **Tests required:** Tokenizer fixtures per provider/model; Unicode/code/table content; long-context source preservation; output token reconciliation and graceful provider-limit recovery.
- **Priority/phase:** P2, Phase 2.

### B-06 — Learning/evaluation components exist, but verified improvement loop is partial

- **Evidence:** Retrieval dev/holdout evaluators and tests exist; `workspace.js` and `promotionGate.js` distinguish claim admission/promotion; `learningSafety.js` supports source-backed extractive facts; `knowledgeLoader.js` has quarantined facts and `markFactVerified`; `curiosityEngine.js`, `selfAudit.js`, `learningSafety.js` are initialized in `index.js`. CI (`.github/workflows/deploy.yml`) runs a core suite.
- **Current behavior:** Some machine-derived knowledge can be quarantined, selected facts can be promoted, and retrieval ranking has fixed regression targets. Curiosity can research and produce source-backed evidence paths.
- **Gap:** No end-to-end objective/outcome label links a user task, plan, tool execution, verification result, generated knowledge, and measured later improvement. A curated “verified” flag defaults true in storage, so status semantics require audit. The quality score in dormant agent orchestrator is not a learning metric. No continuous suite assesses adversarial file ingestion, agent coordination, project execution quality, or prompt injection resilience.
- **Recommendation:** Adopt an evaluation ledger: immutable task/attempt/plan/evidence/check outcomes, explicit evaluator/version, reviewer decision, and promotion provenance. Promote learning only from independently verifiable outcomes; maintain frozen holdouts and staged rollout/rollback.
- **Dependencies/components:** `promotionGate.js`, `workspace.js`, `learningSafety.js`, `curiosityEngine.js`, `selfAudit.js`, project run/check state, CI.
- **Tests required:** Reject unsupported learning; promotion decision audit chain; holdout non-contamination; outcome evaluator calibration; canary/rollback on regression.
- **Priority/phase:** P2, Phase 4.

### B-07 — Traces and audit records exist, but decision lineage is incomplete

- **Evidence:** `turnTrace.js` stores query length only plus named steps/failures, provider, duration, response length. `index.js:752–753`, `915–922`, `1059–1071`, `1111–1155` record retrieval, workspace admission, prompt allocation, model trace and errors. `aiDiagnostics.js` stores provider attempts/model usage; `auditLedger.js` and MCP audit log provide stronger event evidence. Analytics tracks events.
- **Current behavior:** Useful privacy-conscious turn and provider telemetry is available. Build runs persist phases/checkpoints and a generic failure summary; execution details get stored in acceptance/check records.
- **Gap:** No durable, joined trace across request, plan, agents, source IDs, policy decisions, tool input/output summaries, approval, repair attempt, tests, and final artifact. User-facing stream can include raw error message at `index.js:1121`; project run deliberately stores a generic failure and stream message rather than structured error fields. Observability cannot answer “which exact source, agent, decision, permission, and evidence changed this outcome?”
- **Recommendation:** Add a redacted append-only run event model with correlation IDs and typed events, with source/claim IDs and decisions, execution metadata, bounded stdout/stderr excerpts, stack/file/line where available, exit code/timeout, provider/cost. Set retention, access, and PII policy; never log secrets or full user data by default.
- **Dependencies/components:** `turnTrace.js`, `aiDiagnostics.js`, `auditLedger.js`, `projectRunStore.js`, `mcpGateway.js`, `analyticsEngine.js`, database migrations/observatory UI.
- **Tests required:** Trace correlation completeness; secret/PII redaction; append-only integrity and authorization; failure/timeout/cancel paths; telemetry volume/retention and no content leakage.
- **Priority/phase:** P1, Phase 1 baseline then Phase 4 expansion.

### B-08 — Project builder has real recovery/verification controls, but tests are not automatically run by default

- **Evidence:** `server/index.js:2582–2660` scopes project/run ownership and validates input; `2676–2715` reloads prior artifacts as untrusted source; `2735+` plans, generates, independent-model reviews, repairs and validates; `2802–2827` allows one bounded static repair; `2837–2864` invokes optional runtime checks; `2925–2963` labels results; `projectBuilder.js` writes temporary source files and invokes only `node --check`; `projectRunStore.js` enforces state transitions/version and stores checkpoints; `projectRunCancellation.js` monitors cancellation. Daytona and E2B adapters are in the repo and dependency lock.
- **Current behavior:** Build artifacts can be generated and statically validated without execution. Requested checks use adapters; cancellation/pause/retry and durable owner-scoped runs are implemented. Delivery distinguishes static, executed, failed, blocked, and unavailable statuses.
- **Gap:** `executeChecks` defaults false, so verification may be unrun. Repair is model-based and limited to one retry, but regression comparison/rollback of generated versions is not evidenced. Returned runtime errors are not standardized with file/line/stack/stdout/stderr/timeout in a unified run event. `validateProjectFiles` creates then recursively removes a temp directory; within this bounded check it is application code, but platform isolation and crash cleanup are assumed. The deployment account/config/network policies for sandbox adapters are not proven by source.
- **Recommendation:** Preserve this flow; add structured execution results and per-stage traces; capture immutable artifact revisions and safe rollback; define a confidence-based “verified” status requiring requested checks. Ensure runtime policies are least-privilege, bounded and tenant-scoped; document selected provider guarantees and test them.
- **Dependencies/components:** `index.js`, `projectBuilder.js`, `projectRuntimeExecution.js`, `daytonaProjectRuntime.js`, `e2bProjectRuntime.js`, `projectRunStore.js`, artifact store.
- **Tests required:** Runtime cancellation/timeout/resource/network controls; nonzero exit and structured errors; run ownership; repair limit; artifact immutability/rollback; explicit distinction among static, reviewed, and executed acceptance criteria.
- **Priority/phase:** P1, Phase 3.

## Audit execution and limitations

- Read local code/configuration only; no secrets were printed or included in this report. Repository metadata was read using `git -c safe.directory=...` due to a Git ownership warning.
- `npm run test:core` ran without installing dependencies: **168 total, 162 passed, 6 failed**. The observed failures were import-time `ERR_MODULE_NOT_FOUND: pg` for DB-dependent suites because no `server/node_modules` dependency tree is present. This makes the core suite unverified as a whole in this checkout; do not treat it as evidence those six tests fail functionally. Existing suites do cover ranking, budgeting, workspace admission, traces, URL/upload bounds, runtime/run lifecycle, cancellation, and security helpers.
- No database was contacted, no deployment was inspected, no runtime sandbox was exercised, and no Cloudflare zone configuration was accessible. Deployment controls that depend on hosted settings are marked unverified in the companion reports.
- Candidate tools were researched online on 2026-11-04. A discovery result is not a security certification; dependencies must undergo independent review, pinned-version/source integrity checks, and representative corpus/attack testing before adoption.

