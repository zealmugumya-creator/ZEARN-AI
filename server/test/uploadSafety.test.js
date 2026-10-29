/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { isTextWithinByteLimit, readBoundedBody } from '../uploadSafety.js';

test('bounded reader returns request bytes within the configured limit', async () => {
  const body = await readBoundedBody(Readable.from([Buffer.from('safe'), Buffer.from(' upload')]), 32);
  assert.equal(body.toString(), 'safe upload');
});

test('bounded reader rejects oversized requests without retaining their chunks', async () => {
  await assert.rejects(
    readBoundedBody(Readable.from([Buffer.alloc(8), Buffer.alloc(8)]), 10),
    error => error.statusCode === 413,
  );
});

test('generated text payload limits are measured in UTF-8 bytes', () => {
  assert.equal(isTextWithinByteLimit('hello', 5), true);
  assert.equal(isTextWithinByteLimit('🙂', 3), false);
  assert.equal(isTextWithinByteLimit({}, 10), false);
});
