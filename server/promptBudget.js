/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — prompt budgeting.
 * Pure functions so the allocation rules can be tested without a provider.
 *
 * The failure this replaces: the provider layer chopped the finished system
 * prompt to its first 3,050 characters, so knowledge and memory appended at the
 * end were discarded. Budgeting now happens per section, before assembly.
 */
import { estimateLocalTokens } from './tokenAccounting.js';

export const CHAT_BUDGET = Object.freeze({
  totalTokens: 6000,
  sections: Object.freeze({
    agent: { weight: 0.28, min: 0, max: 6000 },
    project: { weight: 0.06, min: 0, max: 1000 },
    mode: { weight: 0.05, min: 75, max: 625 },
    knowledge: { weight: 0.24, min: 225, max: 1750 },
    evidence: { weight: 0.18, min: 125, max: 1750 },
    memory: { weight: 0.10, min: 150, max: 750 },
    tools: { weight: 0.06, min: 0, max: 1000 },
    style: { weight: 0.03, min: 0, max: 625 },
  }),
});

const SEPARATOR = '\n\n';
const TRUNCATION_MARKER = '\n[…truncated…]\n';

export function estimateTokens(text) {
  return estimateLocalTokens(text);
}

/**
 * Keep both ends of a section: instructions and conclusions are usually at the
 * edges, while the middle is repetitive bulk.
 */
export function truncateMiddle(text, maxChars, marker = TRUNCATION_MARKER) {
  const src = String(text ?? '');
  const max = Math.max(0, Math.floor(maxChars) || 0);
  if (src.length <= max) return src;
  if (max <= marker.length + 8) return src.slice(0, max);
  const budget = max - marker.length;
  const head = Math.ceil(budget * 0.7);
  const tail = budget - head;
  return src.slice(0, head) + marker + src.slice(src.length - tail);
}

function truncateToTokens(text, maxTokens, marker = TRUNCATION_MARKER) {
  const source = String(text ?? '');
  if (estimateTokens(source) <= maxTokens) return source;
  let low = 0;
  let high = source.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (estimateTokens(truncateMiddle(source, mid, marker)) <= maxTokens) low = mid;
    else high = mid - 1;
  }
  return truncateMiddle(source, low, marker);
}

/**
 * Allocate a token budget across named sections.
 * Every non-empty section gets its minimum first, then spare space is shared by
 * weight. A section that fills up stops growing; its share moves to the others.
 */
export function budgetSections(sections = [], budget = CHAT_BUDGET) {
  const total = Math.max(0, Number(budget.totalTokens ?? budget.total) || 0);
  const policy = budget.sections || CHAT_BUDGET.sections;

  const active = (Array.isArray(sections) ? sections : [])
    .map(s => ({
      name: String(s?.name || 'section'),
      content: String(s?.content || '').trim(),
      contentTokens: estimateTokens(s?.content || ''),
      policy: policy[s?.name] || { weight: 1, min: 0, max: total },
    }))
    .filter(s => s.content.length > 0);

  if (active.length === 0) {
    return { prompt: '', sections: [], tokens: 0, totalTokens: 0, totalChars: 0, dropped: [] };
  }

  const overhead = estimateTokens(SEPARATOR) * Math.max(0, active.length - 1);
  const usable = Math.max(0, total - overhead);
  const allocated = new Map();

  const floorFor = s => Math.min(s.policy.min || 0, s.contentTokens);
  const ceilFor = s => Math.min(s.policy.max ?? usable, s.contentTokens);
  const agent = active.find(section => section.name === 'agent');
  if (agent && agent.contentTokens > usable) {
    const error = new RangeError('System rules exceed the prompt token budget and cannot be truncated.');
    error.code = 'SYSTEM_RULES_OVER_BUDGET';
    throw error;
  }
  if (agent) allocated.set(agent.name, agent.contentTokens);
  const otherSections = active.filter(section => section !== agent);
  const availableForOther = usable - (agent ? agent.contentTokens : 0);
  const minSum = otherSections.reduce((n, s) => n + floorFor(s), 0);
  if (minSum > availableForOther) {
    // Preserve the complete system rules, then scale optional section floors.
    const scale = minSum > 0 ? availableForOther / minSum : 0;
    for (const s of otherSections) allocated.set(s.name, Math.floor(floorFor(s) * scale));
  } else {
    for (const s of otherSections) allocated.set(s.name, floorFor(s));
  }

  let remaining = usable - [...allocated.values()].reduce((n, v) => n + v, 0);

  // Distribute spare tokens. The loop is bounded: each pass either gives
  // space away or finds nothing left that can grow.
  for (let pass = 0; pass < 20 && remaining > 0; pass++) {
    const growable = active.filter(s => allocated.get(s.name) < ceilFor(s));
    if (growable.length === 0) break;
    const weightSum = growable.reduce((n, s) => n + (s.policy.weight || 1), 0);
    let spent = 0;
    for (const s of growable) {
      const room = remaining - spent;
      if (room <= 0) break;
      const share = Math.floor(room * ((s.policy.weight || 1) / weightSum));
      const give = Math.min(Math.max(share, 1), ceilFor(s) - allocated.get(s.name), room);
      if (give > 0) {
        allocated.set(s.name, allocated.get(s.name) + give);
        spent += give;
      }
    }
    if (spent === 0) break;
    remaining -= spent;
  }

  const sectionsOut = [];
  const dropped = [];
  const rendered = [];
  for (const s of active) {
    const keptTokens = Math.max(0, allocated.get(s.name) || 0);
    if (keptTokens === 0) {
      dropped.push(s.name);
      continue;
    }
    const content = s.contentTokens <= keptTokens ? s.content : truncateToTokens(s.content, keptTokens);
    rendered.push(content);
    sectionsOut.push({
      name: s.name,
      originalChars: s.content.length,
      keptChars: content.length,
      originalTokens: s.contentTokens,
      keptTokens: estimateTokens(content),
      truncated: content.length < s.content.length,
    });
  }

  const prompt = rendered.join(SEPARATOR);
  return {
    prompt,
    sections: sectionsOut,
    tokens: estimateTokens(prompt),
    totalTokens: estimateTokens(prompt),
    totalChars: prompt.length,
    dropped,
  };
}

/**
 * The chat route assembles its context here. Sections are ordered so the
 * specialist instructions open the prompt and memory closes it, and none of
 * them can be silently dropped: each has a floor in CHAT_BUDGET.
 */
export function composeChatPrompt({
  agentPrompt = '',
  projectContext = '',
  toolDescriptions = '',
  ragContext = '',
  memorySuffix = '',
  budget = CHAT_BUDGET,
} = {}) {
  return budgetSections([
    { name: 'agent', content: agentPrompt },
    { name: 'project', content: projectContext },
    { name: 'tools', content: toolDescriptions },
    { name: 'knowledge', content: ragContext },
    { name: 'memory', content: memorySuffix },
  ], budget);
}

/**
 * Compose the real chat turn: the agent prompt plus every block the route
 * appends (mode, evidence, memory, tools, style). Blocks with the same name are
 * concatenated first so one name maps to one budget allocation, and the whole
 * turn is fitted to CHAT_BUDGET before it reaches a provider.
 */
export function composeTurnPrompt({ agentPrompt = '', blocks = [], budget = CHAT_BUDGET } = {}) {
  const merged = new Map();
  const add = (name, content) => {
    const text = String(content ?? '').trim();
    if (!text) return;
    merged.set(name, merged.has(name) ? `${merged.get(name)}\n\n${text}` : text);
  };
  add('agent', agentPrompt);
  for (const block of Array.isArray(blocks) ? blocks : []) {
    add(String(block?.name || 'extra'), block?.content);
  }
  return budgetSections([...merged].map(([name, content]) => ({ name, content })), budget);
}

/**
 * Conversation history travels separately from the system prompt, so it needs
 * its own cap. Keep the newest turns; truncate long ones from the middle.
 */
export function trimHistory(history = [], {
  maxChars = 12000,
  maxTurnChars = 4000,
  maxTurns = 10,
  maxTokens = null,
  maxTurnTokens = null,
} = {}) {
  if (!Array.isArray(history)) return [];
  const normalized = history
    .filter(m => m && typeof m.content === 'string' && m.content.trim())
    .map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content.trim(),
    }));

  const kept = [];
  let used = 0;
  for (const m of normalized.slice(-Math.max(1, maxTurns)).reverse()) {
    const content = Number.isFinite(maxTurnTokens) && estimateTokens(m.content) > maxTurnTokens
      ? truncateToTokens(m.content, maxTurnTokens)
      : m.content.length > maxTurnChars ? truncateMiddle(m.content, maxTurnChars) : m.content;
    const measure = Number.isFinite(maxTokens) ? estimateTokens : value => value.length;
    const currentSize = measure(content);
    const limit = Number.isFinite(maxTokens) ? maxTokens : maxChars;
    if (kept.length > 0 && used + currentSize > limit) break;
    kept.push({ role: m.role, content });
    used += currentSize;
  }
  return kept.reverse();
}
