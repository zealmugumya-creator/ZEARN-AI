/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeKnowledgeFacts, formatKnowledge, safeRetrieve } from '../retrieval.js';
import { rankKnowledge } from '../retrievalRank.js';
import { classifyQuery, intentFromTasks, intentForQuery } from '../queryClassifier.js';
import { deterministicIntent, quickClassify, routeMessage } from '../agentRouter.js';
import { runProviderChain } from '../aiProviders.js';
import { composeChatPrompt } from '../promptBudget.js';
import { buildMemorySuffix } from '../conversationMemory.js';

// ── Retrieval ─────────────────────────────────────────────────
test('retrieval merge removes duplicates and keeps the stronger confidence', () => {
  const rows = mergeKnowledgeFacts(
    [{ fact: 'Use parameterized queries to stop SQL injection', category: 'security', confidence: 0.6 }],
    [
      { fact: 'use parameterized queries to stop sql injection', category: 'security', confidence: 0.9 },
      { fact: 'JWT tokens must be short-lived', category: 'security', confidence: 0.8 },
    ],
    10
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0].fact, 'use parameterized queries to stop sql injection');
  assert.equal(rows[0].confidence, 0.9);
});

test('retrieval merge respects the limit and accepts plain strings', () => {
  const rows = mergeKnowledgeFacts(['fact one', 'fact two'], [], 1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].fact, 'fact one');
});

test('formatKnowledge renders numbered verified facts and nothing when empty', () => {
  assert.equal(formatKnowledge([]), '');
  const text = formatKnowledge([{ fact: 'Postgres uses MVCC', category: 'databases', confidence: 1 }]);
  assert.ok(text.includes('RELEVANT KNOWLEDGE'));
  assert.ok(text.includes('1. [SOURCE_ID: unavailable] [databases] Postgres uses MVCC'));
});

test('safeRetrieve degrades a failed retrieval to its fallback', async () => {
  assert.deepEqual(await safeRetrieve(async () => { throw new Error('db down'); }, []), []);
  assert.deepEqual(await safeRetrieve(async () => null, ['fallback']), ['fallback']);
});

// ── Routing ───────────────────────────────────────────────────
test('fast keywords still win deterministically', () => {
  assert.equal(quickClassify('My React component throws TypeError undefined'), 'debugger');
  assert.equal(deterministicIntent('Explain transformer attention'), 'researcher');
  assert.equal(deterministicIntent('Set up a CI/CD pipeline with Docker'), 'systems');
  assert.equal(deterministicIntent('Design a multi-tenant database schema'), 'architect');
});

test('the orchestrator classifier only guesses when defaults are requested', () => {
  assert.deepEqual(classifyQuery('hello'), ['memory', 'coder', 'researcher']);
  assert.deepEqual(classifyQuery('hello', { defaults: false }), []);
});

test('orchestrator tasks collapse to one specialist', () => {
  assert.equal(intentForQuery('create a REST endpoint and database schema'), 'architect');
  assert.equal(intentForQuery('what is quantum entanglement'), 'researcher');
  assert.equal(intentFromTasks(['memory', 'critic']), null);
});

test('routeMessage uses the injected classifier instead of a provider', async () => {
  let asked = 0;
  const route = await routeMessage('Tell me about the history of Kigali', {
    classify: async () => { asked += 1; return 'writer'; },
  });
  assert.equal(route.intent, 'writer');
  assert.equal(asked, 1);
  assert.ok(route.systemPrompt.length > 0);
});

test('routeMessage reuses the previous specialist for short follow-ups', async () => {
  const route = await routeMessage('continue', {
    previousAgent: 'coder',
    classify: async () => { throw new Error('classifier must not run'); },
  });
  assert.equal(route.intent, 'coder');
});

test('the broader orchestrator rules remove an AI routing call', async () => {
  const noProvider = async () => { throw new Error('provider must not be called'); };
  assert.equal((await routeMessage('Refactor the checkout module', { classify: noProvider })).intent, 'coder');
  assert.equal((await routeMessage('Why is the sky blue?', { classify: noProvider })).intent, 'researcher');
});

test('an unrecognised classifier answer falls back to general', async () => {
  const route = await routeMessage('Blah blah', { classify: async () => 'not-a-real-agent' });
  assert.equal(route.intent, 'general');
});

// ── Provider failure handling ─────────────────────────────────
test('provider chain falls through to the next configured provider', async () => {
  const calls = [];
  const cooled = [];
  const outcome = await runProviderChain(['Groq', 'Gemini'], {
    run: async name => {
      calls.push(name);
      if (name === 'Groq') throw new Error('HTTP 429 rate limit');
      return `answer from ${name}`;
    },
    markCooldown: (name, err) => cooled.push([name, err.message]),
  });
  assert.equal(outcome.ok, true);
  assert.equal(outcome.provider, 'Gemini');
  assert.equal(outcome.result, 'answer from Gemini');
  assert.deepEqual(calls, ['Groq', 'Gemini']);
  assert.deepEqual(cooled, [['Groq', 'HTTP 429 rate limit']]);
});

test('provider chain skips unconfigured and cooling providers', async () => {
  const calls = [];
  const outcome = await runProviderChain(['Groq', 'Gemini', 'OpenAI'], {
    isAvailable: name => name !== 'OpenAI',
    isReady: name => name !== 'Gemini',
    run: async name => { calls.push(name); return name; },
  });
  assert.equal(outcome.provider, 'Groq');
  assert.deepEqual(calls, ['Groq']);
});

test('provider chain reports every failure instead of throwing', async () => {
  const tried = [];
  const outcome = await runProviderChain(['Groq', 'Gemini'], {
    run: async name => { tried.push(name); throw new Error('HTTP 500'); },
  });
  assert.equal(outcome.ok, false);
  assert.deepEqual(outcome.tried, ['Groq', 'Gemini']);
  assert.deepEqual(tried, ['Groq', 'Gemini']);
});

// ── End-to-end turn composition ───────────────────────────────
test('routing, retrieval, memory and fallback compose into one turn', async () => {
  const message = 'Audit my login endpoint for SQL injection';
  const route = await routeMessage(message, {
    classify: async () => { throw new Error('no provider call expected'); },
  });
  assert.equal(route.intent, 'security');

  const keywordHits = [
    { fact: 'Use parameterized queries to stop SQL injection', category: 'security', confidence: 0.6 },
  ];
  const fullTextHits = [
    { fact: 'use parameterized queries to stop sql injection', category: 'security', confidence: 0.9 },
    { fact: 'JWT tokens must be short-lived', category: 'security', confidence: 0.8 },
  ];
  const merged = mergeKnowledgeFacts(keywordHits, fullTextHits, 5);
  assert.equal(merged.length, 2);
  const knowledge = rankKnowledge(merged, message, { limit: 5 });
  assert.equal(knowledge[0].fact, 'use parameterized queries to stop sql injection');

  const memorySuffix = buildMemorySuffix({
    summary: 'Earlier the user described a login endpoint.',
    workingMemory: { recent_topics: ['login', 'SQL'] },
  });

  const budgeted = composeChatPrompt({
    agentPrompt: route.systemPrompt,
    ragContext: formatKnowledge(knowledge),
    memorySuffix,
  });

  assert.ok(budgeted.prompt.includes('JWT tokens must be short-lived'));
  assert.ok(budgeted.prompt.includes('Earlier the user described a login endpoint.'));
  assert.ok(budgeted.prompt.includes('Recent topics: login, SQL.'));
  assert.ok(budgeted.sections.some(s => s.name === 'knowledge' && s.keptChars > 0));
  assert.ok(budgeted.sections.some(s => s.name === 'memory' && s.keptChars > 0));
});

test('a turn still composes when retrieval and every provider fail', async () => {
  const knowledge = await safeRetrieve(async () => { throw new Error('db down'); }, []);
  const prompt = composeChatPrompt({
    agentPrompt: 'You are ZEARN.',
    ragContext: formatKnowledge(knowledge),
    memorySuffix: '',
  });
  assert.equal(prompt.prompt, 'You are ZEARN.');

  const outcome = await runProviderChain(['Groq', 'Gemini'], {
    run: async () => { throw new Error('provider down'); },
  });
  assert.equal(outcome.ok, false);
  assert.equal(outcome.tried.length, 2);
});
