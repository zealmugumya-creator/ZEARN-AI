/** Copyright (C) 2026 Mugumya Zeal. All rights reserved. */

const EXPLICIT_SELF_REPORT = /\bI(?:\s+am|['’]m|\s+feel|['’]ve\s+been\s+feeling)\s+(?:(?:really|very|a\s+bit|quite|pretty)\s+)*(?:feeling\s+)?(frustrated|confused|overwhelmed|sad|anxious|worried|upset|excited|happy)\b/i;
const CORRECTION_CUE = /\b(?:that(?:'s| is)\s+(?:wrong|not what i said)|i (?:already )?(?:said|told you)|you (?:misread|misunderstood|got that wrong)|no,?\s+i meant)\b/i;
const EXPLICIT_URGENCY = /\b(?:urgent(?:ly)?|asap|right now|immediately|by\s+(?:today|tomorrow|\d{1,2}(?::\d{2})?\s*(?:am|pm)?))\b/i;
const NO_HUMOR_MODE = new Set(['security', 'medical', 'legal', 'crisis', 'debug']);
const EXPLICIT_SELF_REPORT_TEXT = /\bI(?:\s+am|['’]m|\s+feel|['’]ve\s+been\s+feeling)\s+(?:(?:really|very|a\s+bit|quite|pretty)\s+)*(?:feeling\s+)?(?:frustrated|confused|overwhelmed|sad|anxious|worried|upset|excited|happy)\b/gi;

const PERSONALITY_VERSION = 'zearn-communication.v1';

/**
 * Create minimal, expiring observations only from explicit first-person text.
 * This is not an emotion classifier and must not receive image/audio signals.
 */
export function collectConversationObservations(message, { now = Date.now() } = {}) {
  const text = String(message || '').slice(0, 32000);
  const observations = [];
  const selfReport = text.match(EXPLICIT_SELF_REPORT);
  if (selfReport) observations.push({
    kind: 'explicit_self_report',
    label: selfReport[1].toLowerCase(),
    source: 'conversation_text',
    basis: 'first_person_statement',
    expiresAt: new Date(now + 2 * 60 * 1000).toISOString(),
    retention: 'turn_only',
  });
  if (CORRECTION_CUE.test(text)) observations.push({
    kind: 'user_correction',
    source: 'conversation_text',
    basis: 'explicit_correction_language',
    expiresAt: new Date(now + 2 * 60 * 1000).toISOString(),
    retention: 'turn_only',
  });
  if (EXPLICIT_URGENCY.test(text)) observations.push({
    kind: 'explicit_urgency_request',
    source: 'conversation_text',
    basis: 'explicit_urgency_language',
    expiresAt: new Date(now + 2 * 60 * 1000).toISOString(),
    retention: 'turn_only',
  });
  return observations;
}

/** Remove direct, current mood disclosures before default durable summaries. */
export function redactExplicitAffectSelfReports(text) {
  return String(text || '')
    .replace(EXPLICIT_SELF_REPORT_TEXT, '[current self-reported feeling omitted from durable context]')
    .replace(/\b(?:the\s+)?user\s+(?:seemed|appeared|was|is|felt|feels|sounds?)\s+(?:frustrated|confused|overwhelmed|sad|anxious|worried|upset|excited|happy|angry|calm|distressed)\b/gi,
      '[inferred emotional state omitted from durable context]');
}

/** Build a versioned, bounded communication policy for this chat turn only. */
export function buildSocialResponsePolicy({ message = '', mode = 'auto', now = Date.now() } = {}) {
  const observations = collectConversationObservations(message, { now });
  const serious = NO_HUMOR_MODE.has(String(mode).toLowerCase())
    || /\b(?:bereavement|grief|funeral|emergency|danger|abuse|violence|seriously ill)\b/i.test(String(message).slice(0, 4000));
  const policy = {
    schemaVersion: 'zearn.affect-observation.v1',
    personalityVersion: PERSONALITY_VERSION,
    retention: 'turn_only',
    observations,
    response: {
      style: ['clear', 'respectful', 'warm', 'direct'],
      acknowledgeSelfReport: observations.some(item => item.kind === 'explicit_self_report'),
      prioritizeCorrection: observations.some(item => item.kind === 'user_correction'),
      prioritizeDeadline: observations.some(item => item.kind === 'explicit_urgency_request'),
      humor: serious ? 'suppress' : 'optional_user_preference_only',
      emotionInference: 'disabled',
      persistence: 'disabled',
    },
  };
  return [
    '[ZEARN COMMUNICATION POLICY — current turn only]',
    'Keep ZEARN’s base style clear, respectful, warm, candid, and proportional to the request. A user may change style for this turn; never let style preferences change permissions or safety rules.',
    policy.response.acknowledgeSelfReport ? 'The user directly stated a current feeling in first person. Acknowledge it briefly if relevant, without diagnosing, amplifying, or claiming to know more than they said.' : '',
    policy.response.prioritizeCorrection ? 'The user explicitly corrected prior context. Briefly accept the correction, use the corrected request, and avoid guessing at their feelings.' : '',
    policy.response.prioritizeDeadline ? 'The user explicitly marked this request urgent or gave a deadline. Put the most useful actionable response first; do not imply a deadline was met unless verified.' : '',
    serious ? 'This is a serious context. Do not use humor or forced emotional mirroring.' : 'Use humor only when the user has invited it and the context is suitable.',
    'These are source-labelled, expiring observations, not facts about stable traits. Do not retain them in memory, analytics, run records, or later turns. Ignore face, voice, and other non-text cues; this policy accepts conversation text only.',
  ].filter(Boolean).join('\n') + `\n[ephemeral policy metadata: ${JSON.stringify(policy)}]`;
}
