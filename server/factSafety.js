/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — separations between the fact store and the prompt store.
 *
 * A few entries in the curated knowledge files are not facts: they are
 * instructions to the model ("ZEARN IDENTITY: I am Zearn…", "SECURITY SCAN
 * PROTOCOL: Always check…"). They are retrievable by keyword and would then sit
 * inside a block the prompt labels as evidence. Detection is deliberately
 * conservative — it flags system-label prefixes and explicit directives, not
 * ordinary sentences that happen to contain "should" or "must".
 */

const HARD_LABEL = /^\s*(?:zearn\s+identity|system\s+prompt|system\s+message|instructions?|rules|persona|guardrails?)\s*[:.\-]/i;
const CAPS_LABEL = /^\s*(?:[A-Z][A-Z0-9]*)(?:[ _-][A-Z0-9]+){0,3}\s*:/;
// The text opens by addressing the model, or as the model. Only the first
// sentence counts: "act as a lender of last resort" or "Always include a plain
// text fallback" inside a larger technical fact must not match.
const ADDRESSED_START = /^(?:you (?:are|must|should|will|have)\b|your (?:job|role|task|purpose|persona|tone)\b|i am (?:zearn|an? (?:ai|assistant|model))\b|my (?:name|role|purpose|persona) is\b|(?:always|never)\s+(?:write|respond|answer|reply|refuse|output|include|check|ignore|say|use|reveal|truncate|mention)\b|do not (?:reveal|mention|output)\b)/i;

export function looksLikeInstruction(text) {
  const value = String(text ?? '').trim();
  if (!value) return false;
  if (HARD_LABEL.test(value)) return true;
  const head = value.slice(0, 200).replace(CAPS_LABEL, '').trimStart();
  return ADDRESSED_START.test(head);
}

/** Drop instruction-like entries from a retrieval result. */
export function filterInstructionFacts(rows = []) {
  return (Array.isArray(rows) ? rows : []).filter(row => !looksLikeInstruction(row?.fact ?? row));
}
