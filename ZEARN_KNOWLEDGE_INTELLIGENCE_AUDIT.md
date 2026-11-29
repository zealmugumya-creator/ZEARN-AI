# ZEARN Knowledge Intelligence Audit

**Baseline:** 2026-11-04, local clean checkout `claude/build-part1` / `5bdc2fb`. This report follows one important workflow from intake through retrieval to model context.

## Current workflow trace

### Curated knowledge files

`knowledge/*.json` -> `server/knowledgeLoader.js:302–417` finds and parses files -> `normalizeFacts()` derives plain fact/category/confidence -> instruction-like entries are filtered -> rows are inserted into global `knowledge` with the filename in `source` -> `retrieveRelevantKnowledge()` uses optional vectors or Postgres English full text / ILIKE -> active chat at `server/index.js:726–753` retrieves a wide candidate pool, runs `selectChatKnowledge`, creates Workspace claims and admits within 4,000 characters -> `formatKnowledgeBlock` is added at `index.js:779` -> `composeTurnPrompt()` budgets the context at `915–922` -> `callAI()` receives it at `927`.

### Uploaded document

Browser sends multipart to `/api/notebook/extract` -> `serverPatch.js:97–114` reads at most 12 MiB and calls `parseMultipartFile()` -> file extension determines PDF/Mammoth/plain-text behavior -> extracted text is truncated to 60,000 characters and returned to caller. A separate `/api/notebook/teach` route accepts text in JSON, requires admin, asks model to extract reusable facts, parses JSON (or falls back to lines), and inserts facts into the same shared global table with the supplied `sourceName`. There is no automatic persisted source document/chunk table or per-project/user knowledge link in this route.

This means documents do **not** generally become a connected knowledge graph, and ordinary chat upload does not imply that source reaches the persistent store. The “teach” operation is a distinct admin action, and provenance currently collapses largely to a text field.

## Findings

### K-01 — Ingestion classifies by extension, not detected content

- **Priority:** P1 / Phase 1.
- **Evidence:** `server/serverPatch.js` `extractTextFromBuffer` (around lines 48–94) branches on filename extension. `multipartUpload.js` returns a filename and bytes only. Unknown files may be returned as UTF-8 if a simple control-character test passes.
- **Current behavior:** PDF/DOCX/text/source are parsed in-process, selected by suffix; scan-only PDF receives a placeholder. No magic-byte mismatch rejection.
- **Gap:** Inaccurate identification risks incorrect extraction, parser abuse and trust mistakes. The model cannot know whether bytes were actually a PDF versus a renamed executable/polyglot.
- **Recommendation:** Add content signature detection, explicit allowlists, extension mismatch handling, parser-version metadata, and quarantine before any extraction. Keep plain text support only after UTF-8/encoding validation and size limits.
- **Affected:** `serverPatch.js`, `multipartUpload.js`, upload endpoint, extraction workers.
- **Tests:** Magic-byte/extension disagreement, polyglot, malformed content, unsupported MIME, UTF-8/Unicode, parser crash/timeout.

### K-02 — No durable document/chunk/evidence record for uploads

- **Priority:** P1 / Phase 1.
- **Evidence:** `serverPatch.js:97–114` returns extracted text; `/api/notebook/teach` stores extracted facts, not original document identity, hash, page/paragraph/table offsets or extractor version. `knowledgeLoader.js` stores fact/source/category/confidence/verified/evidence but no source document/chunk foreign key.
- **Current behavior:** `sourceName` can appear in fact source field. There is no reconstructable citation to page/slide/sheet/cell/line for a taught fact.
- **Gap:** Provenance cannot be independently checked or updated when source changes; duplicate facts from multiple sources overwrite/select one source; no document deletion/expiry cascade.
- **Recommendation:** Add `source_document`, `source_chunk`, and typed `claim` records with content hash, owner/project scope, filename metadata, parser version, offsets/page/sheet/slide, captured time and trust classification. Preserve immutable origin; represent assertions separately from source text.
- **Affected:** database migrations, `serverPatch.js`, `knowledgeLoader.js`, document parsers, citations and deletion API.
- **Tests:** Stable spans across parsers, source replacement/versioning, multiple-source support, owner-scoped deletion, broken-reference detection.

### K-03 — Fact classification is shallow; instructions/facts/procedures/experiences are not first-class types

- **Priority:** P1 / Phase 1.
- **Evidence:** `normalizeFacts()` in `knowledgeLoader.js:30–63` handles JSON envelope keys and metadata; category/source/confidence are text/numeric fields. `looksLikeInstruction()` filters prompt-like strings. Notebook teach asks model for facts and categories `coding/science/business/history/general` in `serverPatch.js:117–178`.
- **Current behavior:** Curated data gets normalized into facts. Some instruction-like entries are excluded; a machine extraction can assign confidence and category.
- **Gap:** “Instruction” detection is a heuristic, and the model assigns confidence/category without a typed, validated provenance basis. Procedures, user directives, normative policy, reported claims, source facts, inferences and observed experience can be conflated. User data and instructions need different handling but are not typed throughout the pipeline.
- **Recommendation:** Define a closed schema for claim kind, source kind, authority, scope, temporal validity, evidence pointer, extractor, verification status, confidence semantics and intended use. Use deterministic parsing for input envelopes and human review for durable policy/procedure promotion.
- **Affected:** knowledge ingestion, admin review, retrieval, prompt format, promotion ledger.
- **Tests:** Type confusion and prompt-injection fixtures; malformed model output; category enum validation; instruction policy changes; fact/procedure retrieval separation.

### K-04 — Global shared knowledge does not enforce project/user scope

- **Priority:** P1 / Phase 1.
- **Evidence:** Knowledge table setup in `knowledgeLoader.js:207–242` contains no owner/project columns. `/api/notebook/teach` inserts to that table; active chat queries `retrieveKnowledge(trimmedMsg, ...)` with no scope argument at `index.js:726–750`. Project metadata/source file context, in contrast, is owner-scoped (`index.js:667–678`, `projectStore.js`, `projectRunStore.js`).
- **Current behavior:** A stored global fact can be retrieved by any chat turn. Profile and episodic memory are session-scoped separately.
- **Gap:** The vision asks temporary task knowledge versus reusable personal/project knowledge. Current schema cannot reliably distinguish them or prevent cross-project reuse.
- **Recommendation:** Make scope mandatory, default upload-derived content to task/project; require explicit consent/review gate to promote to user/global. Enforce in the retrieval query and keys, not just prompt. Build data export, delete and retention controls per scope.
- **Affected:** schema, database access layer, notebook teach, `knowledgeLoader.js`, retrieval/ranking, memory controls.
- **Tests:** Two-user/two-project retrieval isolation; promotion consent; expiry; project deletion; global curated facts remain accessible according to policy.

### K-05 — Documents are not connected into general semantic relationships

- **Priority:** P2 / Phase 2.
- **Evidence:** `server/knowledgeGraph.js` contains staff/camera/incident graph functions. General knowledge is fact rows in `knowledgeLoader.js`; retrieval returns fact/source/category/confidence/rank. No ingestion path writes general entities/typed edges.
- **Current behavior:** Full-text and optional embedding retrieval can surface isolated fact strings. A domain incident graph is separate.
- **Gap:** Documents are not linked by entities, dependencies, contradiction, support, procedure step, version or citation. “Connected knowledge” described in the vision is not implemented for general knowledge.
- **Recommendation:** Add an incremental claim graph over durable source/claim records. Store explicit edges with provenance and allow graph-expanded retrieval only after direct evidence ranking; never turn inferred relations into verified facts automatically.
- **Affected:** document ingestion, graph schema, retrieval, Workspace, citation rendering.
- **Tests:** Extract entity/relation precision/recall; provenance propagation; contradiction/supersession; graph traversal scope; no low-confidence graph expansion polluting top results.

### K-06 — Relevant knowledge does reach the live model, with useful ranking and budget safeguards

- **Priority:** P2 / Phase 2.
- **Evidence:** `server/index.js:726–753` runs knowledge retrieval and selection, then admits claims into workspace. `index.js:779` formats admitted rows; `promptBudget.js` uses a bounded named-section prompt and `index.js:915–927` sends it to provider. `retrievalRank.js`, `retrieval.js`, `eval/retrievalEval.js`, `eval/holdout.js` and tests implement ranking and frozen test targets. Context admission records candidate/fact count and dropped reasons.
- **Current behavior:** Retrieval is not merely a library stub: the primary chat path actually injects admitted knowledge. Optional vector retrieval falls back to lexical full-text and keyword mode.
- **Gap:** Current evaluation proves ranking over known test corpus, not extraction accuracy, citation fidelity, private-scope filtering, contradiction behavior or real-world uploaded-doc retrieval. Vector results and lexical results may have different score scales/selection behavior. The model trace records knowledge counts but not source IDs actually included/used.
- **Recommendation:** Preserve path and strengthen end-to-end evaluations. Unify vector/lexical candidate pools, calibrate rank features on heldout domain queries, keep passage IDs through prompt and output, and use citation/source-grounding checks before claims of evidence use.
- **Affected:** retrieval, embeddings, ranker, workspace, prompt budget, trace/evals.
- **Tests:** Upload-to-answer recall/MRR, exact source citation, conflicting source abstention, scope filter, candidate fallback and tokenizer-specific truncation.

### K-07 — Context truncation is visible but evidence-level impact is not

- **Priority:** P2 / Phase 2.
- **Evidence:** `promptBudget.js` uses a 24,000-character budget and truncates oversized sections from the middle; trace reports per-section kept/original character counts. Retrieval Workspace admits up to 4,000 chars before the final prompt.
- **Current behavior:** Main prompt sections survive budget pressure by allocation; knowledge is not silently dropped wholesale. Character-to-token estimate is approximate.
- **Gap:** Truncation can sever a citation or passage boundary; no check ensures a claim and its source pointer are kept together. Provider-specific tokenization and multimodal image costs differ.
- **Recommendation:** Keep evidence as structured atomic items with IDs and short source excerpts; rank then pack complete items; report item-level truncation/rejection reason. Reconcile tokenizer estimate against actual provider usage.
- **Affected:** `promptBudget.js`, Workspace, model/provider adapter, trace.
- **Tests:** Long document/table/code, Unicode, multiple citations, model context limits, preserve evidence/source pointer pairs.

### K-08 — Memory supports episodic/profile recall but is not fully scoped or searchable by meaning

- **Priority:** P1 / Phase 1.
- **Evidence:** `memorySystem.js` has `user_memory`, `episodic_memory`, conversation summaries and `buildMemoryContext`; episodes use session ID and query-token ILIKE; `memoryConsent.js` controls explicit retention. `index.js:817–820` calls it per turn; background persistence follows at `1077–1100`.
- **Current behavior:** Conversation history is canonical and owner-scoped; explicitly requested episodes and selected profiles/summaries may be included. The memory agent also searches shared facts lexically.
- **Gap:** No normalized distinction between current-task working memory, user preferences, project decisions, procedural knowledge and factual claims; no common retrieval ranker or user-facing memory inspector/lifecycle is shown. Lexical matches can retrieve episodes with surface overlap but wrong intent.
- **Recommendation:** Add typed scope and relation fields, retrieval relevance/recency/consent checks, conflict handling, inspect/edit/delete controls, and per-project episodic contexts. Do not automatically turn task outcomes into reusable knowledge without independent evidence.
- **Affected:** `memorySystem.js`, `memoryAgent.js`, consent and schema, chat/project context.
- **Tests:** Consent, scope, stale/conflicting memory, project/user deletion, privacy, semantically related and lexical decoy retrieval.

### K-09 — Web learning separates source-backed facts but needs the same provenance path as files

- **Priority:** P2 / Phase 2.
- **Evidence:** `server/index.js:847–897` collects web search/wiki snippets and URLs, labels evidence untrusted and calls `learnFromWebSources(learningSources, callAI)`. `learningSafety.js` contains source-backed fact extraction and grounding fallback; `promotionGate.js` and ledger support admission/promotion.
- **Current behavior:** Retrieved web evidence can enter the current prompt and background web-learning path. It can be source-linked at URL/snippet level.
- **Gap:** File and web inputs have different provenance/trust data models; a URL/snippet can become a fact without durable capture timestamp/content hash or passage-level citation. Freshness/authority and source changes are not represented.
- **Recommendation:** Reuse the same source document/claim/evidence schema for web snapshots and local files; persist capture date, URL, content hash, excerpt offsets and authority policy. Keep retrieval-time evidence separate from durable promotion.
- **Affected:** `webCrawler.js`, `learningSafety.js`, knowledge schema, promotion gate, context formatting.
- **Tests:** URL/source retention, stale source supersession, spoofed snippets, unsupported extraction refusal, promotion audit.

## Knowledge workflow status

| Stage | Current status | Notes |
|---|---|---|
| Intake | **Partial** | One multipart file route and separate JSON teach route; no folder/batch knowledge import. |
| Identification | **Missing** | Filename extension controls parsers. |
| Extraction | **Partial** | PDF/DOCX/plain text and code-like text; scanned PDF has no server OCR. |
| Classification | **Partial** | JSON envelope normalization and model-suggested category; no durable instruction/fact/procedure/experience schema. |
| Structuring | **Partial** | Facts with metadata; no general entity/relation graph. |
| Provenance | **Partial** | Filename/source/category/confidence/evidence fields; no stable source passage lineage. |
| Scope | **Partial / risk** | User memory and projects scoped, main knowledge corpus global. |
| Retrieval | **Implemented** | Vector optional, lexical fallback, reranking, Workspace evidence admission. |
| Context delivery | **Implemented** | Admitted knowledge flows into main chat prompt under section budgeting. |
| Reasoning | **Partial** | Model receives evidence with source instructions; no deterministic evidence-to-claim verifier integrated with every answer. |
| Learning | **Partial** | Quarantine/promotion/curiosity/holdout mechanisms exist; end-to-end measured learning is not established. |

## Tests required before calling document knowledge “connected and understood”

1. Upload 3+ related documents in different formats, establish source IDs and passage offsets, and verify a query retrieves a connected but scope-appropriate evidence set.
2. Inject contradiction and malicious instructions into one document; verify provenance stays intact, contradictory claims are represented distinctly, and instructions never grant tool authority.
3. Run a low-token-budget case and show every included claim retains a source pointer, while dropped items are observable.
4. Repeat across two projects and two users to prove no cross-scope retrieval.
5. Compare against a frozen holdout using recall@k, MRR/nDCG, grounded answer accuracy, citation precision, abstention quality, latency and cost.


## Post-audit implementation note (2026-11-04)

After the baseline audit, the user requested implementation in phases and authorized beginning with knowledge propagation. Hybrid lexical/semantic retrieval, source preservation, no-answer filtering, untrusted-reference framing, and bounded task-scoped context in the existing project-build route have now been implemented in the working tree. Detailed scope and verification limits are in `ZEARN_IMPLEMENTATION_ROADMAP.md`. Baseline findings above describe the pre-change checkout; remaining findings still require separate verification/fixes.

## Shared file-intake integration progress (2026-11-04)

Document/code uploads from main chat and Notebook now traverse `processFileIntelligence` and can be persisted once per owner with an explicit association for conversation or notebook use. Notebook questions resolve attachment IDs from the associated notebook on the server; the browser-provided content is ignored for those referenced files. Existing text/URL notebook sources remain compatible. ZIP yields a bounded inventory, not extracted files; this is not yet searchable project or knowledge-library ingestion.

Remaining: project-scoped import/indexing, task-agent references, explicit attachment-to-library promotion, passage-level provenance, durable document classification, Office spreadsheet/slides, OCR and media processors, retrieval indexing for file passages, and retrieval-quality evaluation over file sources. Existing main knowledge corpus scope risk remains as described above.
