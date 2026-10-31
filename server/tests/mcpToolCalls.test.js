/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { extractToolCalls, MAX_TOOL_CALLS_PER_REPLY } from '../mcpGateway.js';

const block = body => '```mcp_tool_call\n' + (typeof body === 'string' ? body : JSON.stringify(body)) + '\n```';

test('extracts well-formed calls and defaults input to an object', () => {
  const { calls, errors, skipped } = extractToolCalls(`hi ${block({ server: 'db', tool: 'query', input: { sql: 'select 1' } })} ${block({ server: 'a', tool: 'b' })}`);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], { server: 'a', tool: 'b', input: {} });
  assert.equal(errors.length + skipped, 0);
});

test('rejects malformed calls instead of executing them', () => {
  const text = [block('not json'), block({ server: 1, tool: 'x' }), block({ tool: 'x' }), block({ server: 's', tool: 't', input: [1] }), block({ server: 's', tool: 't', input: null }), block('null')].join('\n');
  const { calls, errors } = extractToolCalls(text, 10);
  assert.equal(calls.length, 0);
  assert.equal(errors.length, 6);
});

test('an injected flood of calls is capped', () => {
  const flood = Array.from({ length: 40 }, (_, i) => block({ server: 'db', tool: 'query', input: { n: i } })).join('\n');
  const { calls, skipped } = extractToolCalls(flood);
  assert.equal(calls.length, MAX_TOOL_CALLS_PER_REPLY);
  assert.equal(skipped, 40 - MAX_TOOL_CALLS_PER_REPLY);
});

test('malformed blocks count toward the cap too', () => {
  const text = Array.from({ length: 12 }, () => block('garbage')).join('\n');
  const { calls, errors, skipped } = extractToolCalls(text);
  assert.equal(calls.length, 0);
  assert.equal(errors.length, MAX_TOOL_CALLS_PER_REPLY);
  assert.equal(skipped, 12 - MAX_TOOL_CALLS_PER_REPLY);
});

test('non-string input and plain text yield nothing', () => {
  for (const v of [undefined, null, 42, '', 'no blocks here']) {
    const r = extractToolCalls(v);
    assert.deepEqual([r.calls.length, r.errors.length, r.skipped], [0, 0, 0]);
  }
});
