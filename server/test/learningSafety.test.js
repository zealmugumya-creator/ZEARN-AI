/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGroundedKnowledgeFallback, filterSourcedFacts } from '../learningSafety.js';

test('stores only facts with a source URL present in fetched evidence', () => {
  const sources = [{ url: 'https://docs.example.org/guide' }];
  const accepted = { fact: 'This statement is directly supported by the guide.', source_url: sources[0].url, confidence: 3 };
  const rejected = { fact: 'This statement has no verified source at all.', source_url: 'https://attacker.example/fake' };
  const result = filterSourcedFacts([accepted, rejected], sources);
  assert.equal(result.length, 1);
  assert.equal(result[0].confidence, 1);
});

test('bounds saved facts and rejects malformed or non-HTTPS evidence', () => {
  assert.deepEqual(filterSourcedFacts([{ fact: 'long enough fact with content', source_url: 'http://insecure.example' }], [
    { url: 'http://insecure.example' },
  ]), []);
  assert.deepEqual(filterSourcedFacts(null, []), []);
});

test('offline knowledge answers cite only sufficiently confident HTTPS-sourced facts', () => {
  const answer = buildGroundedKnowledgeFallback([
    { fact: 'Ollama can expose a local OpenAI-compatible chat endpoint.', source: 'https://docs.ollama.com/openai', confidence: 0.9 },
    { fact: 'Unverified stored statement that should not be used as evidence.', source: 'manual', confidence: 0.99 },
    { fact: 'A weakly supported claim from a web page.', source: 'https://example.com/weak', confidence: 0.2 },
  ]);
  assert.match(answer, /not a complete generated answer/);
  assert.match(answer, /https:\/\/docs\.ollama\.com\/openai/);
  assert.doesNotMatch(answer, /example\.com\/weak|Unverified stored statement/);
  assert.equal(buildGroundedKnowledgeFallback([{ fact: 'No verified supporting fact here.', source: 'manual', confidence: 0.8 }]), null);
});
