/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — deterministic grounding check.
 *
 * Answers a narrow question: how much of the reply is traceable to the evidence
 * that was admitted to the prompt, and how much is unsupported assertion? It is
 * deliberately not an LLM judge — the promotion signal must be reproducible.
 *
 * Two things are excluded from the denominator so the number stays honest:
 * code blocks (an artifact, not a claim) and hedged sentences ("I don't have
 * evidence for that"), because refusing to answer is not a grounding failure.
 */

import { tokenize } from './retrievalRank.js';

const HEDGE = /\b(?:i (?:do not|don't) have (?:enough |the )?(?:evidence|information|data)|i (?:cannot|can't) (?:verify|confirm)|no (?:reliable|verifiable|supporting) (?:evidence|information|source)|not (?:in|from) (?:the )?(?:provided|retrieved|supplied) (?:knowledge|evidence|sources|context)|cannot be determined from|unknown)\b/i;

const SHORT_SENTENCE_TERMS = 5;

function stripCode(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]{0,200}`/g, ' ');
}

export function splitSentences(text) {
  return stripCode(text)
    .split(/(?<=[.!?])\s+|\n{2,}/)
    .map(s => s.trim())
    .filter(s => s.length > 0 && tokenize(s).length > 0);
}

/**
 * @param {string} answer        the reply actually sent to the user
 * @param {string[]} evidence    text of the claims admitted to the prompt
 * @returns {{sentences:number,supported:number,hedged:number,ungrounded:number,
 *            supportRate:number|null,evidenceTerms:number}}
 */
export function groundingScore(answer, evidence = [], { minSupportTerms = 2 } = {}) {
  const sentences = splitSentences(answer);
  const evidenceTerms = new Set();
  for (const text of Array.isArray(evidence) ? evidence : []) {
    for (const term of tokenize(text)) evidenceTerms.add(term);
  }

  let supported = 0;
  let hedged = 0;
  for (const sentence of sentences) {
    if (HEDGE.test(sentence)) { hedged += 1; continue; }
    const terms = tokenize(sentence);
    const need = terms.length >= SHORT_SENTENCE_TERMS ? minSupportTerms : 1;
    const shared = terms.filter(t => evidenceTerms.has(t)).length;
    if (shared >= need) supported += 1;
  }

  const claims = sentences.length - hedged;
  return {
    sentences: sentences.length,
    supported,
    hedged,
    ungrounded: claims - supported,
    evidenceTerms: evidenceTerms.size,
    supportRate: claims > 0 ? supported / claims : null,
  };
}
