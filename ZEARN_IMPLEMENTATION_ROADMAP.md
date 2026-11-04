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
