# ZEARN Capability Matrix

**Audit baseline:** `claude/build-part1` / `5bdc2fb`, 2026-11-04. “Implemented” means evidence exists in the current local code; it does not imply hosted configuration or operational effectiveness was independently measured.

| Capability | Status | Evidence and current behavior | Main gap / next step | Priority / phase |
|---|---|---|---|---|
| Production chat context assembly | **Implemented** | `server/index.js:623–930`; canonical owner-scoped transcript, project context, retrieval, memory, MCP descriptions, web context, prompt budget | Add end-to-end decision/evidence lineage | P1 / 1 |
| Executive planner in main chat | **Missing** | Main route directly builds prompt and calls provider; comment at `index.js:104–106` explicitly leaves routers/orchestrator disconnected | Introduce typed planner and baseline comparison | P1 / 3 |
| Specialist agent implementations | **Partial** | `server/Agents/{coder,architect,security,researcher,critic,memory}Agent.js` and legacy `Agents/orchestrator.js` | Not coordinated in active chat; inconsistent scopes/contracts | P1 / 3 |
| Specialist delegation & synthesis | **Partial / dormant** | Legacy orchestrator uses parallel tasks and synthesis | Not production path; naïve score rewards length/format/agent count | P1 / 3 |
| Working/task memory | **Partial** | Per-turn `Workspace` claim admission (`index.js:737–753`); project build checkpoint and prompt context | No shared task state schema across chat, tools, and specialists | P1 / 1 |
| Episodic memory | **Partial** | `memorySystem.js`, `Agents/memoryAgent.js`; explicit memory consent guards persistence | Lexical matching, lifecycle/deletion/scope policy need end-to-end audit | P1 / 1 |
| Semantic memory | **Partial** | Shared `knowledge` facts with category/confidence/source; optional vector embeddings | Facts lack robust source spans, tenant and typed relationships | P1 / 1 |
| Procedural memory | **Missing as distinct store** | Prompted policies and static knowledge categories exist | Instructions/procedures are not typed separately from facts/experiences | P2 / 2 |
| Long-term personal/project knowledge | **Partial** | Profiles/session memories; owner-scoped projects/tasks/artifacts | General knowledge table is global; no integrated project KB tenancy | P1 / 1 |
| General knowledge graph | **Missing** | `server/knowledgeGraph.js` models staff/incidents/cameras | No concept/document/claim graph used in RAG | P2 / 2 |
| Domain incident graph | **Implemented** | `knowledgeGraph.js` entity/relationship workflows | Keep scope explicit; do not represent as general cognition | P3 / 2 |
| Curated JSON knowledge ingestion | **Implemented** | `knowledgeLoader.js:302–417`, startup loader, normalization, instruction-like row filtering | Provenance mostly filename-level; globals loaded by filename | P2 / 1 |
| Uploaded document-to-knowledge ingestion | **Partial** | `/api/notebook/extract`, `/api/notebook/teach` in `server/serverPatch.js`; teach admin-gated, AI extracts fact JSON | Extraction result does not retain source spans/content hash/typed trust; shared global writes | P1 / 1 |
| Retrieval: lexical/full text | **Implemented** | `knowledgeLoader.js:421–498`; `ts_rank_cd`, keyword fallback | English-only lexical setup; scope filters absent | P1 / 2 |
| Retrieval: vector | **Partial** | Optional pgvector and configured local embeddings in `knowledgeLoader.js:97–184` | Deployment availability/index tuning and actual quality unverified; separate vector ranking path | P2 / 2 |
| Reranking/evidence admission | **Implemented** | `retrievalRank.js`, `retrieval.js`, `workspace.js`, `index.js:734–753`; bounded claims and admission diagnostics | Need evidence IDs and source trace into generated answer | P1 / 2 |
| Retrieval evaluation | **Implemented** | `server/eval/*`, frozen holdout tests | Synthetic/static corpus does not prove heterogeneous ingestion quality | P2 / 2 |
| Provenance/confidence | **Partial** | Knowledge rows have source/category/confidence/verified/evidence; promotion ledger | Confidence not calibrated; no passage-level provenance or consistent trust taxonomy | P1 / 1 |
| Prompt injection boundary | **Partial** | Web evidence and project context explicitly labelled untrusted; `docAgent.detectInjection`; text facts screened with `looksLikeInstruction` | Model-level labels/detectors are not isolation; uploaded extraction, image text, legacy agents and tool outputs need common policy wrapper | P1 / 1 |
| Context/token budgeting | **Implemented with limitation** | `promptBudget.js`, 24,000 char allocation + separate history cap, tests | Character/4 estimate; provider tokenizer/limits vary | P2 / 2 |
| File upload size cap | **Implemented for notebook endpoint** | `readBoundedBody`, 12 MiB limit in `server/serverPatch.js` | In-memory full buffering; concurrency/resource quotas not established | P1 / 1 |
| Actual file type validation | **Partial (updated post-audit)** | `server/uploadValidation.js` allowlists formats; validates PDF/legacy DOC signatures and UTF-8 text; DOCX ZIP preflight in `server/archiveSafety.js` | No full MIME detector, polyglot analysis, quarantine, malware scan or parser isolation | P1 / 1 |
| Single PDF/DOCX/text/source extraction | **Partial** | PDF via `pdf-parse`, DOCX via Mammoth, selected extensions as text | No parser isolation, malformed-document limits, source offsets; scanned PDF returns placeholder | P1 / 2 |
| Multiple/folder uploads | **Missing** | Notebook handler accepts first multipart file only | No batch/folder workflow, manifest, deduplication or per-file status | P2 / 2 |
| ZIP archive inspection | **Partial (updated post-audit)** | `server/archiveSafety.js` preflights DOCX and saved-project ZIP metadata; project ZIP parsing still applies its existing normalized source-path/count/size checks | General user archive extraction remains unsupported; valid project round-trip integration awaits missing `archiver`/`jszip` dependencies | P1 / 1 |
| Word/PDF/PPTX/spreadsheet ingestion | **Partial** | Mammoth and pdf-parse ingestion; ExcelJS/JSZip/PPTX generation deps exist | PowerPoint/Excel ingestion not shown in notebook extractor; no stable row/sheet/slide provenance | P2 / 2 |
| Images and vision | **Partial** | `server/zearnVision.js`, authenticated `/api/vision/ask`, vision history/scan records; chat can attach base64 image | OCR is narrowly scoped/browser-assisted (`client/vision-ocr.js`); no robust image/file intake pipeline | P2 / 2 |
| Audio/video extraction/transcription | **Missing** | No FFmpeg/transcription pipeline or dependency found in manifests | Isolated worker, media quotas and transcription provenance needed | P3 / 2 |
| OCR | **Partial** | Browser-side OCR helper and OCR tests exist | No server-side OCR worker for scans/bulk docs; Tesseract absent/unverified in deployments | P2 / 2 |
| Tool permissions and approvals | **Partial** | `server/mcpGateway.js` has per-session servers, per-tool risk/approval, audit records; `/api/mcp/*` routes | Verify endpoint auth/login deployment setting, capability schema enforcement, server-side path/network confinement and approval expiry | P1 / 1 |
| Project sandbox execution | **Partial** | Daytona/E2B adapters and bounded project-check dispatcher; opted-in checks | Actual production account, network/resource policies and runtime contract not independently verified | P1 / 3 |
| Structured execution errors | **Partial** | project checks capture status/exit code; turn trace captures categories/messages | No unified stack/file/line/stdout/stderr/timeout record and bounded redaction | P1 / 3 |
| Repair and retry | **Partial** | Project builder has independent review, one repair pass, run retry/resume, persisted checkpoint | No full test-driven diagnosis loop, regression comparison or automatic rollback | P1 / 3 |
| Verification before success | **Partial** | Project route separates static checks, reviewer status, optional runtime checks and acceptance criteria status | `executeChecks` defaults false; static validation is not test execution | P1 / 3 |
| Cancellation/emergency stop | **Partial** | Owner-scoped project cancel/pause and abort controller | No global tool/revocation kill switch demonstrated; ensure each adapter honors abort | P1 / 3 |
| Turn observability | **Partial** | Retrieval/workspace/prompt/provider/latency traces, errors, model call metadata | Missing stable source IDs, agent/tool permission/evidence lineage and joined durable events | P1 / 1 |
| Security event logging | **Implemented / partial** | `securitySystem.js`, `auditLedger.js`, MCP audit; hash-chain validation | Coverage and immutability/retention controls across all actions unverified | P2 / 4 |
| User/project isolation | **Partial** | Chat owner key; projects/runs/artifacts scoped by owner; vision conversations owner-scoped | Global RAG/teach path shared; session vs account scope consistency needs policy and tests | P1 / 1 |
| Secret scanning | **Missing in application pipeline** | `secretBox.js` encrypts configured MCP credentials; project path rejects live `.env` files | No repository/file-upload secret scan shown; encryption at rest != secret discovery | P1 / 1 |
| Malware scanning | **Missing / unverified** | No AV scanner integration or deployment-side scan config identified | Add quarantine + scan decision for file pipeline; scanner failure must fail closed for risky formats | P2 / 1 |
| Cloudflare edge protection | **Unverified** | Static-client Cloudflare `client/wrangler.toml`; no WAF/rate rules for API origin in repo | Verify/configure zone/origin DNS, WAF, route-specific limits, bot/abuse and origin bypass | P1 / 1 |
| CI verification | **Implemented / partial** | `.github/workflows/deploy.yml` provisions Postgres, installs, checks syntax, runs core tests | Local core run has missing deps; no evidence of upload adversarial suite, secret scanner, dependency policy or SBOM gates | P1 / 1 |

## Test run

`npm run test:core` in `server/`: **162 passed, 6 failed, 168 total**. Six failed due to missing package `pg` in this checkout; no dependencies were installed per audit scope. See architecture report for interpretation.


## Post-audit implementation delta (2026-11-04)

A bounded retrieval-to-project-build slice was implemented after the baseline audit: hybrid lexical/semantic fusion, vector threshold filtering, source metadata propagation, untrusted-reference prompt framing, and task-scoped knowledge inclusion across the existing project-build stages. This does not resolve the matrix's broader provenance/tenant-scope/upload gaps and does not activate multi-agent orchestration. Focused tests and dependency limitations are recorded in `ZEARN_IMPLEMENTATION_ROADMAP.md`.

## Platform file-intelligence implementation status (2026-11-04)

| Capability | Current status | Evidence / limits |
|---|---|---|
| Shared inspection service | Partial | `server/fileIntelligenceService.js`, registered at `/api/files/inspect`; also used by legacy Notebook adapter. Text/code, optional PDF/DOCX, ZIP inventory. |
| Durable owner-scoped file identity | Partial, migration pending | `server/fileIntelligenceStore.js`; additive migration `services/database/migrations/20261104_001_platform_file_intelligence.sql` is not applied. |
| Main chat document/folder attachment | Partial | `client/index.html` uses shared inspector; `/api/chat/:conversationId` associates and loads conversation-scoped IDs. Specialized image path remains separate; audio/video rejected/not understood. |
| Notebook compatibility | Partial | `client/notebook.html` uses shared inspector and sends owner-scoped notebook file references; legacy local text/URL remains supported. |
| Project import/explorer | Missing | Existing project ZIP path handles generated/saved artifacts; not general user project intake or conflict-resolved import. |
| Tasks and agent file references | Missing | Association schema supports task contexts, but execution/delegation does not yet resolve authorized file references. |
| Persistent knowledge library reuse | Missing | No UI/API promotes an existing attachment via explicit library association plus knowledge indexing. |
| OCR / images / PPTX / XLSX / audio / video | Missing | No corresponding processor is run by the shared service. |
| Shared pipeline tests | Partial | Shared/legacy route tests 3/3; store owner/dedup/quota tests 3/3; no true DB-backed cross-surface test because migration/dependencies are unavailable locally. |

Main-chat folder references now retain relative paths even when identical content is owner-deduplicated. This is conversation-level attachment context only; it does not import files into a project tree.
