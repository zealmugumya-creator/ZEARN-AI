# ZEARN Phase 3 — Knowledge Read Path

Implemented 2026-12-01.

## Delivered

- Added a provenance-preserving `knowledge_chunks` index with stable chunk IDs, source file/hash, JSON section path, parent title, category, confidence, chunk position, and index timestamp.
- Added structural JSON extraction for supported object/array shapes, including string arrays. Parse/schema failures and filtered instruction-like text are reported; a failed file retains its previous indexed chunks.
- Added ~400-token word-boundary chunking with overlap, deterministic IDs, title/path-aware vector text, and a GIN FTS index using PostgreSQL's `simple` configuration. Identifier expansion handles file paths, camelCase, snake_case, symbols, and digits, with ILIKE support for identifier fragments.
- Added lexical + vector retrieval across both chunk and legacy knowledge rows. Legacy lexical rankings retain most weight; stable chunk IDs win when duplicate facts are fused.
- Added an incremental `npm run knowledge:reindex` command. It reports added, updated, unchanged, removed, and failed sources and removes chunks for deleted files.
- Passed source IDs and provenance through chat, planner, and project guidance prompts. Prompts ask for exact source-ID citations, explicit “not found in knowledge” when retrieval is insufficient, and clear labels for any general model knowledge.

## Evaluation

Golden set: 55 questions. Corpus scan: 571 available JSON files and 12,422 chunks. The loader repairs an invalid JSON escape in `knowledge/344_typescript_advanced.json` and reports the repair before indexing. A pre-existing uncommitted deletion of `knowledge/82_hacking_offensive_security.json` was excluded from this scan and left untouched.

| Component | Recall@6 | Correct-source rate | p50 local ms |
| --- | ---: | ---: | ---: |
| Legacy BM25 lexical | 0.9783 | 0.9767 | 23.0 |
| Structure/identifier lexical simulation | 0.8913 | 0.8837 | 213.0 |
| BM25 + structure-aware candidate fusion + BM25 rerank | 0.9783 | 0.9767 | 195.5 |

The candidate fusion ties the established lexical baseline on retrieval quality but is slower in this local simulation. The component comparison is not the production Postgres/pgvector path. The runtime therefore gives the established lexical ranking higher weight. Phase 4's CI gate checks that the candidate does not fall below the measured Phase 1 retrieval metrics. The report is saved in `phase3RetrievalEval.json`.

## Limits

- The TypeScript file's bad escape is repaired by the loader's conservative repair path and the repair is surfaced in logs and the reindex report.
- Live production database reindex, production FTS/vector measurements, and end-to-end answer citation compliance were not exercised in this environment.
