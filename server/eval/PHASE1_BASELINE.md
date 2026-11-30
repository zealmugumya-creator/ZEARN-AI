# Phase 1 — Retrieval and token baseline

Run date: 2026-12-01 (Africa/Kampala)  
Branch: `codex/tokenisation-knowledge`

## Implemented

- Added a separate 55-case golden fixture built from repository knowledge: 40 single-source cases, 3 cases expecting two source sections, and 12 unanswerable cases. Each answerable case stores expected source file and section.
- Added a corpus scanner and an offline runner that records recall@6, precision@6, empty-retrieval rate for unanswerable questions, source-match rate, and p50/p95 in-process ranker latency.
- The scan normalized 12,391 facts. It found one invalid JSON file: `knowledge/344_typescript_advanced.json`. The fixture records this parse failure; matching current loader behavior, the benchmark excludes it.

## Tested

`node --check` passed for both new scripts. `node --test server/tests/retrievalBenchmark.test.js` passed all 7 tests.

Run the new baseline with:

```sh
node server/eval/buildGoldenSet.mjs
node server/eval/runGoldenBaseline.mjs
```

## Measured baseline

| Metric | Result |
|---|---:|
| Recall@6 (expected source sections retrieved) | 97.83% |
| Precision@6 (retrieved rows matching expected sections) | 17.44% |
| Unanswerable queries with empty retrieval | 0 / 12 (0%) |
| Queries retrieving every expected source section | 97.67% |
| Ranker latency p50 / p95 | 1,231 ms / 2,788 ms |

Latency is local lexical ranking over the 12,391-row corpus, excluding database retrieval, prompt construction, network, and model generation. Source-match is only a retrieval proxy; it does not establish that the generated answer used or cited the right source. The no-answer figure measures empty retrieval, not whether the model refuses to answer. The current ranker returned candidates for all 12 unanswerable questions.

The questions are reproducibly generated from real source facts and tagged with their source file/section. They still need human review for naturalness and ambiguity before these scores can be used as release gates. This is a provisional baseline, not an acceptance result.

## Token-count comparison — not run

The repository has no provider token-count SDK or local official tokenizer installed in `server` dependencies. A provider-real count for 20 samples cannot be produced offline from the app's current setup. I did not inspect `.env`, environment secret values, or transmit any prompt content. Therefore no token error percentage is claimed; Phase 1's token-count deliverable remains outstanding pending a configured, authorized provider counter or an approved local official tokenizer.

## Verified boundaries and risks

- These scripts exercise the existing in-process lexical ranker, not the production SQL/vector retrieval path or the answer-generating model.
- The invalid knowledge JSON remains unfixed in Phase 1; fixing ingestion behavior is Phase 3 scope.
- No runtime code changed, so there is nothing from this phase to deploy. Production deployment is deferred until an approved phase changes runtime behavior.
- Phase 1 is measurement-only. Stop here for review before Phase 2 implementation.
