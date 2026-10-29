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
  trimHistory,
} from '../promptBudget.js';

test('estimates tokens from characters', () => {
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

  assert.ok(out.totalChars <= 6000, `prompt used ${out.totalChars} chars`);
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
    [
      { name: 'agent', content: 'A'.repeat(2000) },
      { name: 'knowledge', content: 'K'.repeat(2000) },
    ],
    { total: 1000, sections: CHAT_BUDGET.sections }
  );
  assert.ok(out.sections.every(s => s.truncated));
  assert.ok(out.totalChars <= 1000);
});

test('empty sections are omitted rather than rendered', () => {
  const out = budgetSections([
    { name: 'agent', content: 'RULES' },
    { name: 'knowledge', content: '   ' },
  ]);
  assert.deepEqual(out.sections.map(s => s.name), ['agent']);
  assert.equal(out.prompt, 'RULES');
});

test('a zero budget drops everything instead of overshooting', () => {
  const out = budgetSections([{ name: 'agent', content: 'RULES' }], { total: 0 });
  assert.equal(out.prompt, '');
  assert.deepEqual(out.dropped, ['agent']);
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
