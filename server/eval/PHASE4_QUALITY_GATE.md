# Phase 4 — Evaluation and dependency hardening

## Retrieval release gate

CI runs the 55-case offline golden set and fails if the candidate hybrid retriever falls below the Phase 1 measured baseline:

| Metric | Minimum |
| --- | ---: |
| Recall@6 | 45/46 (0.978261) |
| Precision@6 | 15/86 (0.174419) |
| Correct expected-source case rate | 42/43 (0.976744) |

The current measured candidate matches all three baseline values. The gate also fails on extraction failures or schema warnings. The implementation is `phase4QualityGate.mjs`; run it after `phase3RetrievalEval.mjs`.

These thresholds use the repository's provisional, generated golden set. Human review is still needed before they should be treated as a final product-quality standard.

## Measured boundaries

- The score sweep found that a minimum BM25 score of 20 emptied all 12 unanswerable retrieval cases, but reduced recall@6 to 0.9565. That cutoff is not enabled. The retrieval-empty metric is not a model refusal test, and answer generation/provider citations are not covered by this offline gate.
- The candidate component uses a local lexical simulation. PostgreSQL FTS, pgvector and deployed answer generation are outside this measurement.
- Phase 1's 20-sample provider token-count comparison remains outstanding because no official provider counter/tokenizer is configured for this offline run. No secrets were read and no prompts were sent to a provider.

## Dependency audit

The npm production audit started at 5 high and 7 moderate advisories. Nodemailer was updated from 6.10.1 to 10.6.3, reducing the audit to 4 high and 7 moderate advisories. The upgrade stays on Node 20 and retains the existing `createTransport` interface; CI exercises the project after the update.

Remaining high findings are in E2B's `tar`/`undici8` dependency path and `image-size` (used through document generation). Available resolutions require major-version substitutions or an unmaintained compatibility fork. Those need dedicated compatibility coverage, so this phase records them rather than forcing an unverified override. Moderate findings also include major-version fixes for Archiver/ExcelJS and transitive minimatch, plus compatible patched versions available for glob/qs; they remain for a follow-up with focused package tests.

## Release status

Phase 3 is deployed to Render at revision `9d63043ec32e42be57730c7b265d9f34a82e9dcc`, with `/health` reporting healthy and the database connected. Phase 4 changes the CI evaluation gate, report, and mail dependency; it does not change retrieval or production runtime behavior.
