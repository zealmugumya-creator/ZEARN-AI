/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/** @test-environment node */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createVisionScanRecorder, normalizeVisionScanRecord } from '../visionScanStore.js';

test('vision scan history stores only bounded owner-scoped metadata', async () => {
  let statement;
  let values;
  const recordVisionScan = createVisionScanRecorder(async (sql, params) => {
    statement = sql;
    values = params;
  });
  const saved = await recordVisionScan({
    id: 'request-1', ownerId: 'owner-7', mode: 'analysis', source: 'webcam',
    status: 'completed', provider: 'Local (moondream)', actualModel: 'moondream:latest',
    latencyMs: 987, prompt: 'private question', image: 'base64-secret',
    result: 'private visual description',
  });

  assert.match(statement, /INSERT INTO vision_sessions/);
  assert.deepEqual(values, [
    'request-1', 'owner-7', 'analysis', 'webcam', 'completed',
    'Local (moondream)', 'moondream:latest', 987, null,
  ]);
  assert.equal(saved.ownerId, 'owner-7');
  assert.doesNotMatch(statement, /prompt|image|description|result/i);
  assert.equal(JSON.stringify(values).includes('base64-secret'), false);
});

test('vision scan records constrain status, source, provider metadata, and latency', () => {
  assert.deepEqual(normalizeVisionScanRecord({
    id: 'id', ownerId: 'user', mode: 'unknown', source: 'rtsp://private-camera',
    status: 'maybe', provider: 'p'.repeat(200), actualModel: 'm'.repeat(200),
    latencyMs: 9999999, errorCategory: 'raw upstream error with secret',
  }), {
    id: 'id', ownerId: 'user', mode: 'analysis', source: 'unknown', status: 'failed',
    provider: 'p'.repeat(120), actualModel: 'm'.repeat(120), latencyMs: 600000, errorCategory: null,
  });
});

test('vision scan recorder requires an authenticated owner and request ID', async () => {
  const recordVisionScan = createVisionScanRecorder(async () => assert.fail('database must not be called'));
  await assert.rejects(recordVisionScan({ id: 'id' }), /authenticated owner/);
  await assert.rejects(recordVisionScan({ ownerId: 'owner' }), /authenticated owner/);
});
