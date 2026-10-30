/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — frozen retrieval holdout.
 *
 * Rule: these cases are a promotion gate, not a development set. Never edit a
 * case, an expectation or a fact here to make a change pass. If a change fails
 * the holdout, either reject the change or rotate the holdout wholesale (new
 * version, new topics, logged in ZEARN_SYSTEM_AUDIT.md) — do not tune to it.
 *
 * `tests/holdout.test.js` enforces that no query or fact here duplicates the
 * development benchmark, so tuning cases cannot be copied in.
 */

import { evaluateRanker } from './retrievalEval.js';

export const HOLDOUT_VERSION = '2026-10-30.1';

export const HOLDOUT_CORPUS = [
  { id: 'h-go-interface', category: 'coding', confidence: 0.89, fact: 'A Go interface is satisfied implicitly: any type with the required method set satisfies it without an implements declaration.' },
  { id: 'h-go-goroutine', category: 'coding', confidence: 0.87, fact: 'Goroutines are multiplexed onto OS threads by the Go scheduler, so blocking one does not block the program.' },
  { id: 'h-java-gc', category: 'coding', confidence: 0.86, fact: 'The Java garbage collector reclaims unreachable objects automatically; generations keep short-lived allocations cheap to collect.' },
  { id: 'h-c-dangling', category: 'coding', confidence: 0.9, fact: 'A dangling pointer references memory that has already been freed, and using it is undefined behaviour in C.' },
  { id: 'h-oauth-pkce', category: 'security', confidence: 0.91, fact: 'OAuth PKCE binds an authorization code to a code verifier so an intercepted code cannot be redeemed by an attacker.' },
  { id: 'h-sqli-orm', category: 'security', confidence: 0.88, fact: 'ORMs prevent SQL injection only when query parameters stay bound; string-concatenated raw fragments reintroduce the flaw.' },
  { id: 'h-tls-pinning', category: 'security', confidence: 0.85, fact: 'Certificate pinning refuses connections whose certificate chain does not match a pinned key, blocking forged certificate authorities.' },
  { id: 'h-rate-limit', category: 'security', confidence: 0.84, fact: 'Token bucket rate limiting allows short bursts while capping long-run traffic, unlike a fixed window counter.' },
  { id: 'h-postgres-vacuum', category: 'databases', confidence: 0.88, fact: 'PostgreSQL autovacuum reclaims dead tuple versions left by MVCC updates and prevents transaction ID wraparound.' },
  { id: 'h-postgres-partition', category: 'databases', confidence: 0.85, fact: 'Declarative table partitioning prunes irrelevant partitions at plan time when queries filter on the partition key.' },
  { id: 'h-redis-cluster', category: 'databases', confidence: 0.84, fact: 'Redis Cluster shards keys across hash slots, with multi-key operations required to stay within one slot.' },
  { id: 'h-kafka-partition', category: 'systems', confidence: 0.87, fact: 'Kafka ordering is guaranteed only within a partition; consumer groups assign each partition to one consumer.' },
  { id: 'h-raft', category: 'systems', confidence: 0.89, fact: 'Raft elects a leader by majority vote and replicates a log, tolerating a minority of node failures.' },
  { id: 'h-http2', category: 'systems', confidence: 0.83, fact: 'HTTP/2 multiplexes many streams over one TCP connection, reducing head-of-line blocking at the application layer.' },
  { id: 'h-momo-float', category: 'africa-tech', confidence: 0.87, fact: 'Mobile money float is the balance of e-money an agent holds; running out of float blocks customer cash-outs.' },
  { id: 'h-ussd-session', category: 'africa-tech', confidence: 0.85, fact: 'A USSD session is stateful and expires quickly, so menus must stay short and tolerate dropped connections.' },
  { id: 'h-finetune-lora', category: 'machine-learning', confidence: 0.88, fact: 'LoRA freezes base weights and trains low-rank adapter matrices, cutting fine-tuning memory and storage costs.' },
  { id: 'h-finetune-forget', category: 'machine-learning', confidence: 0.87, fact: 'Catastrophic forgetting is the loss of previously learned capability after training on a narrow new dataset.' },
  { id: 'h-rerank-cross', category: 'machine-learning', confidence: 0.86, fact: 'A cross-encoder reranker scores query and document jointly, which is slower than bi-encoder similarity but more precise.' },
  { id: 'h-npv', category: 'finance', confidence: 0.86, fact: 'Net present value discounts future cash flows at a chosen rate; a positive NPV means the project beats that hurdle.' },
  { id: 'h-inflation', category: 'finance', confidence: 0.83, fact: 'Inflation erodes the real value of fixed cash flows, so nominal returns must exceed it to preserve purchasing power.' },
  { id: 'h-okr', category: 'business', confidence: 0.82, fact: 'Objectives and key results pair a qualitative objective with a few measurable key results, reviewed on a fixed cadence.' },
  { id: 'h-ccpa', category: 'business', confidence: 0.81, fact: 'Data protection rules require a lawful basis and deletion on request; retention periods must be documented.' },
  { id: 'h-ugx-budget', category: 'africa-tech', confidence: 0.8, fact: 'A household budget in UGX should separate fixed rent and transport from variable food and airtime spending.' },
];

export const HOLDOUT_CASES = [
  { query: 'How does Go handle interfaces without implements?', expected: ['h-go-interface'] },
  { query: 'What happens when a goroutine blocks?', expected: ['h-go-goroutine'] },
  { query: 'Why does Java collect garbage automatically?', expected: ['h-java-gc'] },
  { query: 'What is a dangling pointer in C?', expected: ['h-c-dangling'] },
  { query: 'What does PKCE protect in OAuth?', expected: ['h-oauth-pkce'] },
  { query: 'Does an ORM stop SQL injection?', expected: ['h-sqli-orm'] },
  { query: 'What is certificate pinning?', expected: ['h-tls-pinning'] },
  { query: 'How does a token bucket rate limiter behave?', expected: ['h-rate-limit'] },
  { query: 'What does autovacuum do in PostgreSQL?', expected: ['h-postgres-vacuum'] },
  { query: 'How does partition pruning work?', expected: ['h-postgres-partition'] },
  { query: 'How are keys sharded in Redis Cluster?', expected: ['h-redis-cluster'] },
  { query: 'Is Kafka ordering global or per partition?', expected: ['h-kafka-partition'] },
  { query: 'How does Raft choose a leader?', expected: ['h-raft'] },
  { query: 'What does HTTP/2 multiplexing fix?', expected: ['h-http2'] },
  { query: 'What is mobile money float?', expected: ['h-momo-float'] },
  { query: 'Why do USSD sessions expire?', expected: ['h-ussd-session'] },
  { query: 'How does LoRA reduce fine-tuning cost?', expected: ['h-finetune-lora'] },
  { query: 'What is catastrophic forgetting?', expected: ['h-finetune-forget'] },
  { query: 'How is a cross-encoder reranker different?', expected: ['h-rerank-cross'] },
  { query: 'What does a positive NPV mean?', expected: ['h-npv'] },
  { query: 'How does inflation affect fixed cash flows?', expected: ['h-inflation'] },
  { query: 'How do objectives and key results work?', expected: ['h-okr'] },
  { query: 'What do data protection rules require for retention?', expected: ['h-ccpa'] },
  { query: 'How should a household budget in UGX be split?', expected: ['h-ugx-budget'] },
  { query: 'What is the gestation period of a giraffe?', noEvidence: true },
  { query: 'Who composed the 1812 Overture?', noEvidence: true },
  { query: 'How do I replace a bicycle chain?', noEvidence: true },
  { query: 'What is the population of Reykjavik?', noEvidence: true },
];

/** Score the frozen holdout. Callers report the result; they do not tune on it. */
export function evaluateHoldout(rankFn, { k = 6 } = {}) {
  return evaluateRanker(rankFn, HOLDOUT_CORPUS, HOLDOUT_CASES, { k });
}
