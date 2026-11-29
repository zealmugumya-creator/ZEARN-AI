/** Copyright (C) 2026 Mugumya Zeal. All rights reserved. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildSocialResponsePolicy, collectConversationObservations, redactExplicitAffectSelfReports } from '../socialResponsePolicy.js';

test('only explicit first-person disclosures become short-lived self-report observations', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');
  const [observation] = collectConversationObservations("I'm feeling overwhelmed today.", { now });
  assert.deepEqual(observation, {
    kind: 'explicit_self_report', label: 'overwhelmed', source: 'conversation_text', basis: 'first_person_statement',
    expiresAt: '2026-11-30T12:02:00.000Z', retention: 'turn_only',
  });
  assert.deepEqual(collectConversationObservations('My friend is sad.'), []);
  assert.deepEqual(collectConversationObservations('I am not upset.'), []);
  assert.deepEqual(collectConversationObservations('I was diagnosed with depression.'), []);
});

test('corrections and stated urgency produce response guidance without emotional inference', () => {
  const observations = collectConversationObservations('No, I meant this. That is urgent, please do it right now.');
  assert.deepEqual(observations.map(item => item.kind), ['user_correction', 'explicit_urgency_request']);
  const prompt = buildSocialResponsePolicy({ message: 'No, I meant this. That is urgent, please do it right now.' });
  assert.match(prompt, /accept the correction/i);
  assert.match(prompt, /explicitly marked this request urgent/i);
  assert.match(prompt, /emotionInference":"disabled/);
  assert.match(prompt, /Do not retain them in memory/);
});

test('serious modes suppress humor and explicit user self-report is acknowledged cautiously', () => {
  const prompt = buildSocialResponsePolicy({ mode: 'security', message: 'I am worried about this vulnerability.' });
  assert.match(prompt, /Acknowledge it briefly/i);
  assert.match(prompt, /Do not use humor/i);
  assert.match(prompt, /Do not retain them/);
});

test('durable conversation summaries redact explicit present feelings but keep task context', () => {
  const clean = redactExplicitAffectSelfReports("I am overwhelmed with this deployment. Please help me finish the release checklist.");
  assert.match(clean, /omitted from durable context/);
  assert.match(clean, /Please help me finish the release checklist/);
  assert.doesNotMatch(clean, /overwhelmed/i);
  assert.doesNotMatch(redactExplicitAffectSelfReports('The user seemed frustrated by the repeated tests.'), /frustrated/i);
});

test('chat route includes the turn-only policy without persisting its observations', async () => {
  const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(source, /buildSocialResponsePolicy/);
  assert.match(source, /addPromptBlock\('social_policy', buildSocialResponsePolicy/);
  const memorySource = await readFile(new URL('../memorySystem.js', import.meta.url), 'utf8');
  assert.match(memorySource, /redactExplicitAffectSelfReports/);
  assert.match(memorySource, /Do not infer or retain current emotions/);
});
