/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { startTurn, addStep, addFailure, finishTurn } from '../turnTrace.js';

function clock(start = 1000) {
  let value = start;
  const now = () => value;
  now.advance = ms => { value += ms; };
  return now;
}

test('a trace stores the query length, never the query text', () => {
  const trace = startTurn('my private login password is hunter2', { now: clock(), id: 'turn-1' });
  assert.equal(trace.id, 'turn-1');
  assert.equal(trace.queryChars, 36);
  assert.ok(!JSON.stringify(trace).includes('hunter2'));
  assert.deepEqual(trace.steps, []);
});

test('steps keep primitives and drop nested objects', () => {
  const trace = startTurn('q', { now: clock(), id: 't' });
  addStep(trace, 'retrieve', 12.6, { facts: 3, ok: true, nested: { secret: 'x' }, note: 'a'.repeat(300) });
  assert.deepEqual(trace.steps, [
    { name: 'retrieve', ms: 13, facts: 3, ok: true, note: 'a'.repeat(120) },
  ]);
});

test('invalid durations clamp to zero', () => {
  const trace = startTurn('q', { now: clock(), id: 't' });
  addStep(trace, 'a', -50);
  addStep(trace, 'b', Number.NaN);
  assert.deepEqual(trace.steps.map(s => s.ms), [0, 0]);
});

test('failures store a short message and accept plain strings', () => {
  const trace = startTurn('q', { now: clock(), id: 't' });
  addFailure(trace, 'generate', new Error('x'.repeat(400)));
  addFailure(trace, 'persist', 'db down');
  assert.equal(trace.failures[0].error.length, 200);
  assert.equal(trace.failures[1].error, 'db down');
});

test('finishTurn reports elapsed time and response size without content', () => {
  const now = clock();
  const trace = startTurn('question text', { now, id: 't' });
  addStep(trace, 'generate', 200, { provider: 'Groq' });
  now.advance(250);
  const done = finishTurn(trace, { provider: 'Groq', responseChars: 1234, now });
  assert.equal(done.totalMs, 250);
  assert.equal(done.responseChars, 1234);
  assert.equal(done.provider, 'Groq');
  assert.ok(!JSON.stringify(done).includes('question text'));
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(done)));
});

test('missing traces do not throw', () => {
  assert.equal(addStep(null, 'x', 1), null);
  assert.equal(addFailure(undefined, 'x', 'y'), undefined);
  assert.equal(finishTurn(null), null);
});
