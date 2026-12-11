/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN — gap-driven learning.
 * The research loop used to study four fixed seed questions plus follow-ups the model invented, so
 * nothing connected "ZEARN could not answer this" to "go research this". When ZEARN_GAP_LEARNING=true,
 * chat questions that retrieval could not answer are recorded here and researched first, most-asked first.
 *
 * Privacy: a recorded question is later sent to public search engines, so only general-knowledge
 * questions are kept. Emails, links, phone numbers, credentials, personal references, mentions of
 * ZEARN itself and prompt-injection phrasing are never recorded. The queue is in memory only (a
 * restart clears it) and /health exposes counts, never question text.
 */

const MAX_GAPS = 200;
const RETRY_AFTER_MS = 6 * 60 * 60 * 1000;

const QUESTION_START = /^(?:what|why|how|when|where|who|which|whose|is|are|was|were|can|could|does|do|did|should|explain|define|describe|compare|list)\b/i;
const BLOCKED = [
  /[\w.+-]+@[\w-]+\.[\w.-]+/,                       // email
  /\bhttps?:\/\/|\bwww\.|\b[\w-]+\.(?:com|net|org|io|dev|app|ug)\b/i, // links / domains
  /(?:\+?\d[\s().-]*){7,}/,                          // phone-like digit runs
  /\b(?:password|passcode|passphrase|token|api[\s_-]?key|secret|credential|private key|otp|pin)\b/i,
  /\b(?:my|mine|myself|our|ours|me|i'm|i am|i've)\b/i, // personal references
  /\bzearn\b/i,                                      // the user's own project
  /\b(?:ignore (?:all |any |the )?(?:previous|prior|above)|disregard|system prompt|developer mode|jailbreak|you are now|act as|pretend)\b/i,
];

export function gapLearningEnabled(env = process.env) {
  return env.ZEARN_GAP_LEARNING === 'true';
}

export function isRecordableGap(question) {
  if (typeof question !== 'string') return false;
  const q = question.trim().replace(/\s+/g, ' ');
  if (q.length < 12 || q.length > 200 || /[\u0000-\u001f\u007f]/.test(q)) return false;
  if (!(q.includes('?') || QUESTION_START.test(q))) return false;
  return !BLOCKED.some(rx => rx.test(q));
}

const gaps = new Map(); // key -> { question, asked, firstAt, status, outcome, nextTryAt, learnedAt, askedAfterLearned }
const outcomes = { learned: 0, already_known: 0, quarantined: 0, no_usable_result: 0, error: 0 };

const keyOf = q => q.trim().replace(/\s+/g, ' ').toLowerCase().replace(/[?.!\s]+$/, '');

/** Record an unanswered question. Returns true if it was kept. */
export function recordGap(question, { enabled = gapLearningEnabled(), now = Date.now() } = {}) {
  if (!enabled || !isRecordableGap(question)) return false;
  const q = question.trim().replace(/\s+/g, ' ');
  const key = keyOf(q);
  const existing = gaps.get(key);
  if (existing) {
    existing.asked += 1;
    if (existing.status === 'learned') existing.askedAfterLearned += 1; // learning did not help
    return true;
  }
  if (gaps.size >= MAX_GAPS) {
    const oldest = [...gaps.entries()].filter(([, g]) => g.status !== 'pending').sort((a, b) => a[1].firstAt - b[1].firstAt)[0]
      || [...gaps.entries()].sort((a, b) => a[1].firstAt - b[1].firstAt)[0];
    gaps.delete(oldest[0]);
  }
  gaps.set(key, { question: q, asked: 1, firstAt: now, status: 'pending', outcome: null, nextTryAt: 0, askedAfterLearned: 0 });
  return true;
}

/** The most-asked gap that is due for research, or null. Marks it in progress. */
export function takeNextGap({ now = Date.now() } = {}) {
  const due = [...gaps.values()].filter(g => g.status === 'pending' && g.nextTryAt <= now)
    .sort((a, b) => b.asked - a.asked || a.firstAt - b.firstAt);
  if (!due.length) return null;
  due[0].status = 'in_progress';
  return due[0].question;
}

/** Record how a researched gap ended: learned | already_known | quarantined | no_usable_result | error. 'no_usable_result' is retried once after 6 hours. */
export function markGapOutcome(question, outcome, { now = Date.now() } = {}) {
  const g = gaps.get(keyOf(question || ''));
  if (!g) return false;
  if (!(outcome in outcomes)) outcome = 'error';
  outcomes[outcome] += 1;
  g.outcome = outcome;
  if (outcome === 'learned') { g.status = 'learned'; g.learnedAt = now; return true; }
  if (outcome === 'no_usable_result' && !g.retried) { g.retried = true; g.status = 'pending'; g.nextTryAt = now + RETRY_AFTER_MS; return true; }
  g.status = 'closed';
  return true;
}

/** Counts only; never question text. */
export function getGapStats() {
  const all = [...gaps.values()];
  const count = s => all.filter(g => g.status === s).length;
  const researched = Object.values(outcomes).reduce((a, b) => a + b, 0);
  return {
    enabled: gapLearningEnabled(),
    recorded: all.length,
    pending: count('pending'),
    inProgress: count('in_progress'),
    learned: count('learned'),
    closedWithoutResult: count('closed'),
    outcomes: { ...outcomes },
    closureRate: researched ? Number((outcomes.learned / researched).toFixed(3)) : null,
    learnedButAskedAgain: all.filter(g => g.askedAfterLearned > 0).length,
  };
}

export function resetGaps() {
  gaps.clear();
  for (const k of Object.keys(outcomes)) outcomes[k] = 0;
}
