# ZEARN Implementation Roadmap — Unified Cognitive Architecture

**Governing revision: 2026-11-04.** This sequence supersedes the earlier proposal below where phases conflict. It is grounded in the active code paths at commit `236759b`; it describes a target architecture, not completed functionality.

## Current architecture map

| Concern | Current implementation and live path | State and consequence |
|---|---|---|
| Executive request path | `server/index.js` `POST /api/chat/:conversationId` authenticates, claims an idempotent turn through `chatTurnStore.js`, loads canonical history, retrieves knowledge, assembles context, calls a provider, optionally critiques selected modes and completes the turn. | Active baseline. Single-model execution with retrieval/review stages, not general delegation. Preserve and measure it. |
| Standalone orchestrator | `server/orchestrator.js` exports `orchestrate()`. `server/index.js` explicitly says `orchestrator.js` and `agentRouter.js` are not used by main chat. | Present but disconnected from canonical chat execution. Do not switch chat wholesale. |
| Task specialization | `taskRouter.js` classifies task/provider; `agentRouter.js` identifies specialist domains; `/api/agent/build` performs staged project planning, generation, review and repair. | Routing and staged model calls exist, but no general coordinator shares findings through canonical task state. |
| Working evidence | `workspace.js` builds an in-memory per-turn claims/contradictions/admission view; active chat fills it from retrieval and traces a compact summary. | Useful transient evidence model, not a durable cross-interface workspace; no plan, assignment, tool, approval or verification state. |
| Turn observability | `turnTrace.js` captures bounded stage names, durations, primitive details and failures. | In-process/response trace, not a durable event stream; it omits user text/output and does not cover every execution stage. |
| Persistent conversation | `chatTurnStore.js` and `conversationHistory.js` own canonical chat messages and idempotent turns. | Persistent chat is separate from project tasks/runs. Keep as an integration anchor. |
| Project lifecycle | `taskStore.js` owns project tasks; `projectRunStore.js` persists versioned run state/checkpoints/leases; run routes handle pause/resume/cancel. | Durable project lifecycle exists but is not correlated with chat-turn evidence/events. |
| Knowledge and memory | `knowledgeLoader.js`, `retrieval.js`, and chat implement hybrid lexical/vector retrieval, ranking, admission and provenance; profile/episodic/user-memory paths remain separate. | Retrieval-to-chat and project-build knowledge propagation improved in `236759b`; scope and lifecycle unification remain incomplete. |
| File intelligence | `fileIntelligenceService.js` and `fileIntelligenceStore.js` provide shared document/code intake, owner-scoped identities, explicit associations, bounded text and ZIP inventory. Chat and Notebook consume it. | Partial integration. Migration unapplied; project import, task-agent use, knowledge promotion and media processors are missing. |
| Tool permissions | `mcpGateway.js` and approval/audit modules centralize parts of MCP; sandbox/runtime and Project Builder have separate policy paths. | Partial central authorization, not one policy contract across tools, agents and sandboxes. |
| Experience/evaluation | Knowledge promotion, self-audit, project checks and tests exist in separate modules. | No unified outcome record links objective, evidence, actions, failures, tests, verification and approved lessons. |

### Dependency sketch

```text
Chat UI -> conversation + active chat route -> retrieval / transient Workspace -> provider
  |                                            -> turnTrace / critique / response
  +-> shared file intake -> owner file + conversation association -----------+
  +-> Project Builder -> project tasks + project runs -> sandbox / artifacts
Notebook UI -> shared file intake -> owner file + notebook association -> notebook ask resolver
Knowledge / memory / orchestrator / agent routers / MCP / sandbox / monitor
  currently connect through separate or partial paths, not one durable task/evidence lifecycle.
```

The gap is primarily **shared state and lifecycle integration**, not a lack of modules. Add small canonical contracts and adapters around proven paths; avoid broad schema replacement.

## Governing implementation sequence

| Phase | Objective | Deliverables | Exit evidence |
|---|---|---|---|
| 0. Release and baseline readiness | Make the branch reproducible and establish safe rollout facts. | Reconcile branch non-destructively; install from lockfiles in CI/disposable environment; green or classified full tests; disposable PostgreSQL migration test; migration/rollback plan; chat/build quality, latency and cost baselines. | Exact candidate passes CI; migration works against empty and representative schema; repair/rollback documented. |
| 1. Canonical cognitive contracts | Define common identity, scope, task, context, evidence and activity types without replacing stores. | `TaskRef`, `ScopeRef`, `EvidenceRef`, `ContextSnapshot`, `ExecutionEvent`, `CapabilityRequest`, `VerificationResult`; validators, size limits and redaction; adapters for chat, project task/run, Notebook and file associations. | Round-trip/provenance tests; caller cannot widen scope; existing APIs remain compatible. |
| 2. Shared task lifecycle and executive adapter | Correlate chat and project operations while retaining current executors. | Stable task/execution ID across conversation, project/task/run; lifecycle transitions; events for plan, retrieval, delegation, tool, approval, failure, test and verification; adapter selects current chat or project path by policy. | Chat-origin task continues into selected project run with the same authorized context; task monitor/API agree; chat baseline does not regress. |
| 3. Shared context, evidence and memory | Make retrieval, memory and file sources available to one task as authorized evidence references. | Adapt hybrid retrieval and `workspace.js` into canonical `EvidenceRef`; scope-aware file chunks/provenance; explicit task/project/personal promotion; memory lifecycle fields; known-answer/no-answer evaluation. | Isolation tests; citations survive prompt budgets; retrieval metrics published; reuse requires explicit association. |
| 4. Shared file and perception services | Expand ingestion after contracts and lifecycle stabilize. | Project import manifest and conflict/merge UI; isolated safe ZIP extraction; task-agent references; attachment-to-library promotion without reupload; processing jobs/status/cancellation/previews; later Office/OCR/image/audio/video workers. | Chat, Notebook, project, task and knowledge use the same service; paths/exclusions/provenance visible; security and authorization tests pass. |
| 5. Unified capability and authorization gateway | Apply one policy path to tools and specialist requests. | Capability metadata (schema, risk, grants, budgets, network); adapters for MCP, sandbox, file, Git, browser and APIs; approvals/revocation; task-linked audit. | Cross-tool policy tests; content cannot grant authority; cancellation and sandbox limits verified. |
| 6. Measured specialist coordination | Add specialists only where paired evaluation shows value. | Typed worker request/result with objective, minimal context, evidence, allowed tools, constraints and verification; coordinator resolves dependencies/conflicts and owns synthesis; start read-only, then gated mutation. | Measurable success/grounding gains without security/cost/latency regression; safe degradation and write leases. |
| 7. Verification, debugging and recovery | Connect real execution evidence to repair and completion state. | Redacted bounded errors with file/line/stack/exit/stdout/stderr; repair proposal, approval, bounded retry, regression run and artifact rollback. | Injected failures diagnosed; retries cancellable; completion requires checks; rollback restores prior artifact. |
| 8. Coordinated interfaces, observability and experience | Make interfaces views over shared state and promote only verified lessons. | Chat/Notebook/project/tasks/Command Centre share task/event/evidence IDs; role-scoped traces; verified experience records and reviewed procedural promotion; cost/performance views. | Cross-system workflows pass; events attributable/redacted/retained; lessons trace to outcomes and can be superseded. |

### Why this order differs from the original proposal

The initial proposal put broad knowledge/file expansion before executive/task state. Shared file identity and chat/Notebook adapters now exist, while the durable cross-interface lifecycle remains missing. The directive makes that foundation. Define contracts and lifecycle adapters next, then attach file/knowledge services. This preserves current implementations and avoids deepening feature-specific islands. Media expansion follows because there is no shared processing-job/cancellation contract yet.

## Cross-system acceptance tests

1. Start in chat, continue in Coding on an authorized project task, and prove objective, constraints, task ID, evidence and progress remain correlated.
2. Upload once, explicitly associate to another authorized scope, reuse without duplicate bytes, and prove cross-owner/project access fails.
3. Run known-answer/no-answer retrieval and expose ranks, thresholds, source IDs, scope, admitted/dropped evidence and citation fidelity.
4. Let two specialists exchange typed findings; test conflict resolution and prove neither exceeds its grant.
5. Deny or require approval for unsafe tool requests; test cancellation for every execution provider.
6. Show the same plan, events, agent state, test failure and verification in Chat and task monitor.
7. Inject a command/test failure with file, line, stack, exit code and bounded output; repair, rerun and test rollback.
8. Verify only tasks with passing checks can complete or be proposed for procedural learning.
9. Test user/project isolation across chat, task, project file, Notebook and knowledge scopes.
10. Run API, browser, retrieval, Project Builder, sandbox, migration, security and cancellation regression suites on the candidate commit.

## Immediate next work

1. Reconcile `claude/build-part1` with current `origin/main` using a non-destructive integration branch; do not reset or overwrite history.
2. Restore reproducible dependencies from lockfiles in CI/disposable workspace; get full suites green or classify every failure before merge/deploy.
3. Add contract-only adapters/tests around `chatTurnStore`, `projectRunStore`, `taskStore`, `workspace`, `turnTrace` and file associations; do not migrate all persistence at once.
4. Add disposable PostgreSQL tests for the file migration/store, authorization, folder paths and identical-content deduplication.
5. Correlate lifecycle events and show identical state in chat/task monitor before adding specialist or media execution.

## Release status

Commit `236759b` is local on `claude/build-part1`; the branch was observed 91 commits behind `origin/main`. The local full suite reported 384 passed, 25 failed and 3 skipped; missing dependencies (including `pg`) prevent treating this as a release pass. Migration `20261104_001_platform_file_intelligence.sql` is unapplied, absent from `services/database/schema.sql`, and the workflow deploys only pushes to `main` after test/client jobs. No deployment occurred. Reconcile the branch, obtain green CI and plan/apply the additive migration before enabling stored file intake in production.

## Preserve

- Owner-scoped canonical chat history, idempotent turns and provider failover baseline.
- Hybrid retrieval, evidence admission, prompt budgets and source provenance from `236759b`.
- Project task/run leases, version checks, cancellation and artifact ownership.
- User-memory consent, promotion gates, MCP approvals/audit and existing sandbox adapters.
- Domain incident/staff graph as a domain capability; add a general evidence graph rather than replacing it.
- Existing edits and branch history. Resolve conflicts deliberately; never reset, clean or bulk-rewrite.

## Historical audit plan and implementation log

The original audit sequencing and progress notes follow for traceability. Where they conflict with this governing unified sequence, this revision controls.

---
# ZEARN Implementation Roadmap

**Prepared from the read-only audit of `claude/build-part1` / `5bdc2fb` on 2026-11-04.** This is a proposed order, not authorization to implement. No application changes were made during the audit.

## Principles for sequencing

1. Preserve the live single-model chat path as a measurable baseline while building opt-in alternatives.
2. Fix data scope and trust before expanding ingestion or persistent learning.
3. Prefer additive schemas and adapters; do not rewrite working memory, retrieval, project builder, or incident graph.
4. Require observable evidence and automated tests before promoting a phase.
5. Keep production deployment, credentials, and sandbox policy out of model control; enforce authorization in code and infrastructure.

## Phased plan

| Phase | Objective | Deliverable / exit gate | Main components | Priority |
|---|---|---|---|---|
| 0. Baseline and deployment facts | Validate this local audit, production settings, and current hosted protections | Reviewed reports; dependency inventory; verify login/origin/Cloudflare/sandbox config without secrets; establish baseline metrics and DB migration strategy | Repo, ops settings, CI, DB | Required before implementation |
| 1. Trust, provenance, and tenancy | Establish secure knowledge/file boundaries | Typed source/claim/scope contracts; owner/project filtering enforced in DB retrieval; upload quarantine/type identification; archive limits; privacy deletion/retention; baseline secret scan and adversarial tests | `knowledgeLoader.js`, DB migrations, `serverPatch.js`, `multipartUpload.js`, `uploadSafety.js`, auth, CI | P1 |
| 2. Knowledge intelligence | Make uploaded sources searchable with evidence | Extraction workers and source spans for PDF/DOCX/XLSX/PPTX/code; common lexical/vector ranking path; claim/source IDs survive context budgeting; ingestion and retrieval evaluation corpus | parsers, `knowledgeLoader.js`, retrieval, Workspace, prompt budget, evals | P1 |
| 3. Project execution and recovery | Improve verified software construction safely | Runtime policy reviewed; structured execution events and bounded stdout/stderr/error/exit/timeout; test execution in isolated providers; artifact versioning/rollback; retry cap and acceptance verification | project runs, Daytona/E2B adapters, `projectBuilder.js`, `projectRuntimeExecution.js` | P1 |
| 4. Executive brain and specialist delegation | Add orchestrated cognition without degrading baseline | Typed task plan and specialist result/evidence contracts; context/permission budget owned centrally; deadlines/cancellation; independently checked synthesis; controlled A/B benchmark gates | `index.js`, `Agents/*`, router, task/run state, trace | P1 |
| 5. Graph, procedural/episodic reasoning, verified learning | Connect facts, procedures, episodes, projects, evidence and outcomes | Additive general claim graph; contradiction/supersession; scoped memory UX/lifecycle; outcome ledger; reviewed promotion; frozen holdouts and rollback | graph/schema, memory, promotion, eval, Observatory | P2 |
| 6. File and media expansion | Add safe multi-file and modality coverage | Batch/folder intake and previews; OCR worker; audio/video extraction/transcription; quotas; per-stage provenance/status; parser and prompt-injection stress tests | upload worker, Tesseract/FFmpeg candidates, UI, extraction schemas | P2â€“P3 |
| 7. Observatory and ongoing hardening | Give operators trustworthy visibility and stop controls | Joined trace across sources, plan, agents, tools, security, errors, verification, cost; emergency stop/revoke; retention/PII policy; production Cloudflare check; CI security suite | admin UI, event ledger, alerts, Cloudflare, CI | P2 |

## Phase details and completion criteria

### Phase 0 â€” Establish the operational truth

Before code edits, verify which backend is public, whether `REQUIRE_LOGIN` is true in production, actual trusted proxy configuration, direct-origin reachability, Cloudflare zone WAF/rate policies, E2B/Daytona adapter configuration, data retention expectations, and DB schema/migration process. Record outcomes without credentials. Confirm the user's desired scope promotion rules: task-only by default, then project/user/global only after an explicit policy.

**Gate:** Written current-state table with configuration owners and rollback path; no unknown production auth or origin assumption.

### Phase 1 â€” Trust, provenance, and tenancy first

Additive schema proposal:

- `knowledge_source`: immutable source identity/hash, kind (upload/web/curated/user instruction/experience), owner/project scope, timestamps, parser/extractor version, status.
- `knowledge_chunk`: source locator (page/slide/sheet/cell/line/time range), text hash, safe excerpt, extraction metadata.
- `knowledge_claim`: claim text, type (fact/procedure/instruction/experience/inference), scope, confidence semantics, verification status, validity period.
- `knowledge_evidence`: claim-to-source-chunk relation with support/contradiction relation and reviewer/promotion event.

Do not migrate existing global corpus blindly. Backfill existing rows as `legacy_global`, preserve existing source text, and require review before downgrading or promoting data. Enforce row-level/application ownership predicates in retrieval. Implement detected MIME/type and quarantine pipeline before expanding formats; set archive expanded byte, count, ratio and depth limits. Add gitleaks CI candidate after version/license/API review; scanner is advisory for source secrets and not a malware boundary.

**Gate:** Cross-tenant tests, prompt-injection test corpus, malicious ZIP corpus, upload parser resource tests, migration round-trip and existing chat regression suite pass.

### Phase 2 â€” Make knowledge useful and traceable

Document extractors should produce stable source pointers and bounded chunks, then claims as separate records. Merge vector/full-text/keyword candidate pools before reranking. Add `source_id`, `chunk_id`, rank signals, scope, and confidence type to each Workspace claim. Make prompt packs atomic evidence items, preserving citation IDs through provider input and answer rendering. Establish an evaluation corpus that covers paraphrase, contradictions, stale sources, table extraction, scan OCR, multilingual/local terminology, private scope, and prompt injection.

**Gate:** End-to-end source-to-answer metrics have frozen thresholds; inspectable trace shows the exact evidence items admitted and omitted; source citations point to original passage.

### Phase 3 â€” Make software execution diagnosable and bounded

Keep static syntax checking distinct from executed tests. Add run events for every plan/review/repair/check stage with standardized `{run_id, step_id, status, error_type, message, file, line, stack, exit_code, timed_out, stdout_excerpt, stderr_excerpt, changed_files, recovery_status}`; apply redaction and byte caps before persistence. Store immutable artifact revisions with parent hash and rollback pointer. Require runtime policy profiles, no production secrets, bounded time/resources and configured network policy. Make cancellation test each provider adapter.

**Gate:** Adversarial project cannot escape or persist across sandbox; failing output is diagnostic and honest; regression test proves rollback restores prior artifact; retry ceiling enforced.

### Phase 4 â€” Introduce central planning and specialists

Represent each task with a goal, constraints, assumptions, scoped context, acceptance checks, risk, and cancellation token. Specialists receive least context needed and return structured result, sources/evidence, uncertainty, proposed actions and artifacts. The central executive validates results, resolves conflicts, and asks for approval when an action exceeds policy. Begin with non-mutating researcher/critic tasks, then architect/coder/tester. Do not run independent loops that can write to shared project state concurrently without version/lease control.

Use paired tests against the production single-model baseline for task success, groundedness, security violations, cost, latency and cancellation behavior. Keep multi-agent disabled when confidence intervals do not show a material gain.

**Gate:** Specialists cannot directly grant tool permissions; all tool calls go through gateway; one failed agent degrades safely; evidence and costs are traceable; baseline route remains available.

### Phase 5 â€” Graph and verified learning

Build an additive graph over claims, concepts, sources, procedures, projects and outcomes. Require evidence for edges and track inferred versus verified links. Capture verified project tests and user-reviewed outcomes as experience events, but do not equate model self-critique or a successful HTTP response with correctness. Promote reusable lessons through human/automatic policy threshold and frozen evaluation. Support correction, expiry and supersession.

**Gate:** Holdout results improve with no privacy/security regression; every promoted item can be traced to evidence and review event; rollback to earlier knowledge/index snapshot is possible.

### Phase 6â€“7 â€” Media and observatory

Add multi-file and folder manifests with per-file outcome and cancellation. Run PDF/Office parsers, OCR, FFmpeg media extraction, transcription and secret/malware scanners in isolated, resource-capped workers. Verify native binaries/build flags/license, language data and per-tenant throughput. For untrusted documents, OCR/transcription output remains data, never policy.

Observatory should show task stages, planned specialists, knowledge source IDs and rank, prompt-budget effects, tool permissions/approvals, security events, errors/recovery, provider/model/token/cost, verification status, and cancellation. Use redaction, role-based visibility, retention and tamper-evidence policies. Display inferred metrics as estimates, not facts.

## Candidate dependency decisions

- **safezip:** Potentially useful if Python worker already exists; MIT, Python 3.10+, API covers path traversal, size/ratio limits and symlink rejection. Small package and separate runtime argue against adding it just to handle ZIPs; first evaluate JSZip's current archive path with hard limits/tests or use a reviewed Node-compatible option. [safezip upstream](https://github.com/barseghyanartur/safezip).
- **upload-guard:** Newly published Python package, beta, MIT, one maintainer as observed on 2026-11-04. No recommendation to depend on it as primary upload security boundary. [PyPI project](https://pypi.org/project/upload-guard/).
- **Gitleaks:** Good candidate for repository and staged source secret checks after pinned CLI/API/license review. It does not replace runtime secret management or malware scanning. [Upstream](https://github.com/gitleaks/gitleaks).
- **Presidio:** Optional Python API/REST service for PII detection/redaction; useful for privacy preprocessing, not file type or malware. Confirm community maintenance, locale coverage and private deployment. [Analyzer docs](https://github.com/data-privacy-stack/presidio/blob/main/docs/analyzer/index.md).
- **Tesseract:** Native OCR candidate, Apache 2.0 with Leptonica dependency note. Use an isolated worker and language-specific quality tests. [Upstream](https://github.com/tesseract-ocr/tesseract).
- **FFmpeg:** Mature multimedia toolset; license is mainly LGPL with optional GPL parts. Pin configuration/build, disable unwanted protocols, and verify licensing for distribution. [README](https://github.com/FFmpeg/FFmpeg/blob/master/README.md), [license](https://github.com/FFmpeg/FFmpeg/blob/master/LICENSE.md).
- **Daytona/E2B:** Existing adapters/dependencies mean inspect and validate current integration before choosing anything new. Daytona v2 docs explicitly indicate alpha; hosted isolation/network guarantees and project settings must be verified. [Daytona isolation](https://www.daytona.io/docs/en/v2/isolation/).
- **Cloudflare:** Configure at edge only after verifying zone and origin topology; official docs support path-specific WAF/rate controls and caution on normalization/order. [Rate limits](https://developers.cloudflare.com/waf/account/rate-limiting-rulesets/), [WAF rule order](https://developers.cloudflare.com/waf/concepts/).

## What to preserve

- Main chat's canonical, owner-scoped history and measured single-model baseline.
- Existing retrieval reranking, Workspace admission, prompt budgets, and holdout tests.
- Existing user memory consent behavior and owner/project-scoped project/run/artifact flow.
- Project static validation and honest status reporting when tests were not executed.
- Existing MCP approval path, audit ledger, provider diagnostics, and cancellation mechanismsâ€”after boundary tests validate them.
- Domain staff/incident graph as its own capability; general knowledge graph should be additive.

## Audit validation note

The existing core suite was attempted without dependency installation: 162 tests passed, 6 failed due to missing `pg` package in this checkout. Any implementation phase should begin only after dependencies are made available in an approved environment and the baseline suite is green or failures are triaged. The user asked to review and approve before implementation; this roadmap ends at the audit proposal.


## Post-audit implementation status â€” Phase 1 (2026-11-04)

The user subsequently authorized phased implementation beginning with the knowledge propagation/retrieval slice described in the supplied master prompt. This is a bounded Phase 1 change set against the existing live paths; it does not activate the dormant specialist orchestrator or replace the upload architecture. No database migration, dependency addition, deployment, commit, or production change was made.

Implemented in the current working tree:

- Merge lexical and semantic candidates with reciprocal-rank fusion (lexical weight 0.65, semantic weight 0.35); vector candidates use a configurable similarity floor (default 0.35), and unverified rows are excluded by the vector query.
- Prevent zero-score lexical filler and below-threshold/unscored vectors from becoming evidence; preserve source IDs and source labels through retrieval, Workspace and prompt formatting.
- Mark retrieved content as untrusted reference material, with source labels, and propagate bounded task-scoped engineering knowledge to the existing project build planning, coding, review and repair calls. The build trace/checkpoint records retrieval metadata.
- Add focused tests for hybrid candidate fusion, source provenance, no-answer filtering, project prompt propagation and Workspace metadata.

Verification: JavaScript syntax checks passed for the five changed server modules. Focused Node tests passed (see final report for the exact suite command/count); `git diff --check` passed. Installing missing server dependencies was attempted with `npm ci --ignore-scripts --no-audit --no-fund` and failed with Windows `EPERM` while creating nested `node_modules`; no dependency manifests or lockfiles were changed. The hybrid integration test is skipped when `pg` is unavailable, so its live database-backed execution remains unverified in this environment. The initial full core suite baseline had 162 passes and 6 failures due to missing `pg`.

**Next gate:** review this Phase 1 diff and audit reports. Do not start the subsequent security/tenant-schema, upload/archive, media, sandbox, or deployment phases until the user approves them.


## Post-audit implementation update — secure single-file intake tranche (2026-11-04)

Following the user's instruction to start building, Phase 1 continued with hardening the existing `/api/notebook/extract` route without introducing a replacement upload stack.

- `server/multipartUpload.js` now parses file bytes without converting the payload to a binary string, limits multipart header size and boundary length, strips client path components/control characters, rejects malformed/incomplete requests, and refuses multiple file parts on this single-file endpoint.
- `server/uploadValidation.js` allowlists text/code, PDF, legacy DOC, and DOCX extensions; checks UTF-8 text, PDF/legacy DOC signatures, and prevents arbitrary binary fallback.
- `server/archiveSafety.js` preflights DOCX ZIP central-directory metadata before Mammoth sees it: no multi-disk/ZIP64 or encryption, and bounds of 2,000 entries, 48 MiB expanded total, 24 MiB per entry, and 100:1 ratio; rejects traversal/symlink names and requires DOCX content members.
- The route retains the existing 12 MiB request-body limit and extraction behavior for accepted formats. No dependency was added. General ZIP/project import, parser process isolation, malware scanning, upload quotas/rate policy, multi-file/folder upload, scope ownership, OCR, PPTX/XLSX ingestion, and source-span persistence remain outstanding.

Verification: intake/security tests plus the prior retrieval/project propagation suite: 36 passed, 0 failed, 1 skipped (the PostgreSQL retrieval integration test; `pg` is missing). Syntax checks for multipart, archive, upload validation and route modules passed. `git diff --check` passed. The skipped test and full-suite dependency failure are recorded above.

**Remaining Phase 1 gates:** scope/ownership model, quarantine and scanner policy, parser isolation and aggregate resource limits, broader archive fuzzing against the project ZIP import path, cross-tenant tests and operations/Cloudflare verification. This tranche is not a production-readiness claim.

### Project archive reopen path update (2026-11-04)

The existing `server/projectBuilder.js:extractProjectArchive` path now runs the same central-directory safety preflight before JSZip loads an owner-scoped saved project archive. Its limits are 250 entries, 16 MiB expanded total, 6 MiB per entry, 100:1 compression ratio, and no symlink/traversal/encryption/ZIP64/multi-disk entries. Existing per-source limits and normalized output path checks still apply. Adversarial preflight tests passed. The valid save-and-reopen integration test could not complete because this checkout lacks `archiver` (and the PPTX regression lacks `pptxgenjs`); dependencies were not installed after the earlier Windows EPERM.



## Platform file-intelligence implementation update (2026-11-04)

Following the user's platform-wide correction, work now extends the earlier intake tranche through a shared owner-scoped file record and explicit context associations. This is still an incomplete foundation; the completion criteria in the user's prompt are not met yet.

- `server/fileIntelligenceService.js` is used by the shared `POST /api/files/inspect` entry point and the legacy Notebook extraction adapter. It currently extracts UTF-8 text/code, PDF text when `pdf-parse` is available, DOCX text when `mammoth` is available, and ZIP central-directory inventory only. It does not claim OCR, extraction of archive members, image/audio/video understanding, PPTX, or XLSX.
- `server/fileIntelligenceStore.js` stores private owner-keyed file bytes, SHA-256 deduplicates only within one owner, persists extraction metadata, imposes batch/per-file/account quotas and requires explicit context associations. A new additive migration defines private file, extraction, and association tables; it has not been applied.
- Main chat composer uploads multiple documents/folders through the shared endpoint and sends returned file references. Chat associates the records to its authorized conversation and loads only those references into bounded, explicitly untrusted prompt context. Existing image Vision handling remains separate.
- Notebook uploads use the same inspection endpoint, associate successful file records to the selected notebook, and send file IDs. `/api/notebook/ask` and `/api/notebook/studio` now resolve file content only through owner + notebook association checks. Older text and URL sources continue through the legacy source body. The old `/api/notebook/extract` route remains a compatibility adapter.
- No project explorer import/merge UI, task/agent execution attachment resolver, persistent knowledge-library conversion/reuse UI, drag/drop in main chat, media extraction, cancellation job model, or preview service has been implemented. Do not deploy the route before the additive database migration and runtime dependencies have been reviewed and applied through the approved release process.

Verification on this tranche: Node syntax check for `server/index.js` passed; shared route tests 3/3, store tests 3/3, schema audit tests 13/13, and main browser-script checks 11/11 passed. The first browser test attempt found that `client/index.html` and `server/index.html` had diverged; the server twin was synchronized and the regression test then passed. These tests do not establish production DB compatibility, parser availability, media support, or cross-interface completion.

### Folder reference preservation follow-up

Main-chat upload references now carry each original relative path alongside the owner-scoped file ID. The server associates and resolves by both file identity and path, so identical-content files can share stored bytes without collapsing distinct folder entries. This preserves the uploaded manifest relationship in conversation context; project import into the authorized project tree and conflict review are still unimplemented.

## Unified cognitive contract implementation � foundation slice (2026-11-04)

The first additive contract slice is now implemented in `server/cognitiveContracts.js` and used by the active chat and Project Builder routes. It defines versioned task context, explicit scope references, evidence references without copied evidence text, flat redacted execution events, a context byte cap, and adapters from chat turns, admitted Workspace claims, and persisted project runs. Chat emits a bounded cognitive-context SSE record with file/knowledge provenance references and stage events; Project Builder's existing `Run` event carries the same contract version and task/run identity, and its retrieved engineering sources are represented as project-scoped evidence references.

This is a compatibility adapter, not yet a shared durable workspace: task events remain request-scoped and are not persisted; the task monitor does not yet consume them; chat-to-project continuation does not yet map a conversation task to a project task/run; no specialist delegation has been activated. Existing chat history, project tasks, run/checkpoint persistence, and the single-model baseline remain the source of truth.

Focused evidence for this slice: cognitive-contract unit/adapter tests and existing project knowledge propagation tests; server syntax and browser-script regression checks. Next: add lifecycle correlation between conversation turns and project runs through an explicit authorized link, then persist bounded task events and expose them to the task monitor under owner/project authorization.

### Lifecycle event adapter follow-up (2026-11-04)

The Project Builder now adapts each persisted `projectRunStore` checkpoint/status update into a bounded `task.state_changed` cognitive event and streams it on the same run SSE connection. Chat emits a correlated task context, attached file evidence references, admitted knowledge references, and compact stage events. The Project Builder `Run` marker carries the context schema version and task/run ID. These additions are additive to current response contracts and leave the existing run database/checkpoint and chat-turn stores unchanged. Events are streamed only; durable event storage and Command Centre rendering are future work.
