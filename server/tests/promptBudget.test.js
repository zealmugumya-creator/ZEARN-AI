/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAT_BUDGET,
  estimateTokens,
  truncateMiddle,
  budgetSections,
  composeChatPrompt,
  composeTurnPrompt,
  trimHistory,
} from '../promptBudget.js';

test('estimates tokens with the local fallback', () => {
  assert.equal(estimateTokens('abcd'.repeat(100)), 100);
  assert.equal(estimateTokens(''), 0);
});

test('truncateMiddle keeps both ends and never exceeds the cap', () => {
  const text = `START-${'x'.repeat(500)}-END`;
  const out = truncateMiddle(text, 120);
  assert.equal(out.length, 120);
  assert.ok(out.startsWith('START-'));
  assert.ok(out.endsWith('-END'));
  assert.ok(out.includes('truncated'));
});

test('truncateMiddle leaves short text untouched', () => {
  assert.equal(truncateMiddle('short', 100), 'short');
});

test('small prompts keep every section intact', () => {
  const out = budgetSections([
    { name: 'agent', content: 'AGENT RULES' },
    { name: 'knowledge', content: 'KNOWLEDGE FACT' },
    { name: 'memory', content: 'MEMORY TOPIC' },
  ]);
  assert.equal(out.prompt, 'AGENT RULES\n\nKNOWLEDGE FACT\n\nMEMORY TOPIC');
  assert.equal(out.sections.length, 3);
  assert.ok(out.sections.every(s => s.truncated === false));
});

test('system rules remain whole and fail visibly when they exceed the budget', () => {
  const full = `SYSTEM RULES START ${'rule '.repeat(350)} SYSTEM RULES END`;
  const out = budgetSections([{ name: 'agent', content: full }, { name: 'knowledge', content: 'fact '.repeat(100) }], { totalTokens: 1000 });
  assert.ok(out.prompt.includes(full));
  assert.throws(() => budgetSections([{ name: 'agent', content: 'rules '.repeat(1200) }], { totalTokens: 1000 }), { code: 'SYSTEM_RULES_OVER_BUDGET' });
});

test('knowledge and memory survive when the prompt is over budget', () => {
  const agent = `AGENT-HEAD ${'a'.repeat(8000)}`;
  const knowledge = `KNOWLEDGE-HEAD ${'k'.repeat(8000)} FACT: MTN MoMo API uses USSD`;
  const memory = `MEMORY ${'m'.repeat(8000)} TOPIC: AgriBridge pricing`;

  const out = budgetSections(
    [
      { name: 'agent', content: agent },
      { name: 'knowledge', content: knowledge },
      { name: 'memory', content: memory },
    ],
    { ...CHAT_BUDGET, total: 6000 }
  );

  assert.ok(out.totalTokens <= 6000, `prompt used ${out.totalTokens} estimated tokens`);
  const byName = Object.fromEntries(out.sections.map(s => [s.name, s]));

  assert.ok(byName.agent.keptChars >= 1600);
  assert.ok(byName.knowledge.keptChars >= 900);
  assert.ok(byName.memory.keptChars >= 600);

  // The old provider trim deleted these tails entirely.
  assert.ok(out.prompt.includes('FACT: MTN MoMo API uses USSD'));
  assert.ok(out.prompt.includes('TOPIC: AgriBridge pricing'));
  assert.ok(out.prompt.startsWith('AGENT-HEAD'));
});

test('allocation reports truncation per section', () => {
  const out = budgetSections(
    [{ name: 'knowledge', content: 'K'.repeat(20000) }],
    { totalTokens: 1000, sections: CHAT_BUDGET.sections }
  );
  assert.ok(out.sections.every(s => s.truncated));
  assert.ok(out.totalTokens <= 1000);
});

test('empty sections are omitted rather than rendered', () => {
  const out = budgetSections([
    { name: 'agent', content: 'RULES' },
    { name: 'knowledge', content: '   ' },
  ]);
  assert.deepEqual(out.sections.map(s => s.name), ['agent']);
  assert.equal(out.prompt, 'RULES');
});

test('a zero budget drops optional content without losing system rules', () => {
  const out = budgetSections([{ name: 'knowledge', content: 'FACT' }], { totalTokens: 0 });
  assert.equal(out.prompt, '');
  assert.deepEqual(out.dropped, ['knowledge']);
  assert.throws(() => budgetSections([{ name: 'agent', content: 'RULES' }], { totalTokens: 0 }), { code: 'SYSTEM_RULES_OVER_BUDGET' });
});

test('composeChatPrompt keeps the section order the model expects', () => {
  const out = composeChatPrompt({
    agentPrompt: 'AGENT',
    projectContext: 'PROJECT',
    toolDescriptions: 'TOOLS',
    ragContext: 'KNOWLEDGE',
    memorySuffix: 'MEMORY',
  });
  assert.equal(out.prompt, 'AGENT\n\nPROJECT\n\nTOOLS\n\nKNOWLEDGE\n\nMEMORY');
});

test('trimHistory keeps the newest turns within the character cap', () => {
  const history = [
    { role: 'user', content: 'oldest' },
    { role: 'assistant', content: 'middle' },
    { role: 'user', content: 'newest' },
  ];
  const out = trimHistory(history, { maxChars: 13, maxTurnChars: 100 });
  assert.deepEqual(out.map(m => m.content), ['middle', 'newest']);
});

test('trimHistory truncates a single oversized turn from the middle', () => {
  const out = trimHistory(
    [{ role: 'user', content: `HEAD ${'z'.repeat(900)} TAIL` }],
    { maxChars: 200, maxTurnChars: 120 }
  );
  assert.equal(out.length, 1);
  assert.equal(out[0].content.length, 120);
  assert.ok(out[0].content.startsWith('HEAD'));
  assert.ok(out[0].content.endsWith('TAIL'));
});

test('token history budget removes oldest turns and reports the newest intact', () => {
  const out = trimHistory([
    { role: 'user', content: 'old '.repeat(80) },
    { role: 'assistant', content: 'middle '.repeat(80) },
    { role: 'user', content: 'newest question?' },
  ], { maxTurns: 10, maxTokens: 24, maxTurnTokens: 24 });
  assert.deepEqual(out.map(item => item.content), ['newest question?']);
});

// ── F-01: the whole chat turn fits one budget ──────────────────────────────
// The provider used to cut the finished prompt at 3,200 characters, which
// deleted memory, knowledge and web evidence appended after assembly. These
// tests build the worst realistic turn and require every section to survive.

const FACTS = [
  'MTN MoMo collections API uses a callback URL and an X-Reference-Id per request.',
  'USSD sessions expire after roughly 180 seconds of inactivity.',
  'PostgreSQL autovacuum is controlled by autovacuum_vacuum_scale_factor.',
  'OAuth PKCE replaces the implicit flow for public clients.',
  'Redis Cluster shards the keyspace across 16,384 hash slots.',
  'Kafka consumer groups rebalance when a member joins or leaves.',
];

function worstCaseTurn() {
  return composeTurnPrompt({
    agentPrompt: `IDENTITY-HEAD\n${'a'.repeat(9000)}\nIDENTITY-TAIL`,
    blocks: [
      { name: 'project', content: `PROJECT-BLOCK\n${'p'.repeat(7000)}` },
      { name: 'mode', content: `MODE-BLOCK\n${'m'.repeat(3000)}` },
      { name: 'knowledge', content: `KNOWLEDGE-BLOCK\n${FACTS.map((f, i) => `• [${i + 1}] ${f} (source: kb.json; confidence 0.75)`).join('\n')}\n${'k'.repeat(4000)}` },
      { name: 'evidence', content: `EVIDENCE-BLOCK\n${'e'.repeat(12000)}` },
      { name: 'memory', content: `MEMORY-BLOCK\n${'x'.repeat(4000)}\nMEMORY-TAIL` },
      { name: 'tools', content: `TOOLS-BLOCK\n${'t'.repeat(5000)}` },
      { name: 'style', content: `STYLE-BLOCK\n${'s'.repeat(3000)}` },
    ],
  });
}

test('a worst-case turn stays inside the chat budget', () => {
  const out = worstCaseTurn();
  assert.ok(out.totalTokens <= CHAT_BUDGET.totalTokens, `prompt used ${out.totalTokens} of ${CHAT_BUDGET.totalTokens} estimated tokens`);
  // Below the provider safety cap, which truncates the middle of whatever it gets.
  assert.ok(out.totalChars < 30000);
  assert.deepEqual(out.dropped, []);
});

test('every section keeps its header under budget pressure', () => {
  const headers = {
    agent: 'IDENTITY-HEAD',
    project: 'PROJECT-BLOCK',
    mode: 'MODE-BLOCK',
    knowledge: 'KNOWLEDGE-BLOCK',
    evidence: 'EVIDENCE-BLOCK',
    memory: 'MEMORY-BLOCK',
    tools: 'TOOLS-BLOCK',
    style: 'STYLE-BLOCK',
  };
  const out = worstCaseTurn();
  for (const [name, marker] of Object.entries(headers)) {
    assert.ok(out.prompt.includes(marker), `${name} section was lost`);
  }
});

test('all six retrieved facts and the memory tail survive the turn budget', () => {
  const out = worstCaseTurn();
  const knowledge = out.sections.find(s => s.name === 'knowledge');
  assert.ok(knowledge, 'knowledge section missing');
  assert.equal(knowledge.truncated, false, 'knowledge must not be truncated in a realistic turn');
  for (const fact of FACTS) assert.ok(out.prompt.includes(fact), `fact was cut: ${fact}`);
  assert.ok(out.prompt.includes('MEMORY-TAIL'), 'memory tail was cut');
});

test('blocks sharing a name are merged, not double-allocated', () => {
  const out = composeTurnPrompt({
    agentPrompt: 'AGENT',
    blocks: [
      { name: 'evidence', content: 'FIRST-EVIDENCE' },
      { name: 'evidence', content: 'SECOND-EVIDENCE' },
    ],
  });
  assert.equal(out.sections.length, 2);
  assert.deepEqual(out.sections.map(s => s.name).sort(), ['agent', 'evidence']);
  assert.ok(out.prompt.includes('FIRST-EVIDENCE') && out.prompt.includes('SECOND-EVIDENCE'));
});
