/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';

async function loadFrameWaiter() {
  const html = (await readFile(new URL('../../client/vision-panel.html', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const source = html.match(/async function waitForPresentedVideoFrame\([\s\S]*?\n}\n\nasync function captureFrame/)?.[0]
    ?.replace(/\n\nasync function captureFrame$/, '');
  assert.ok(source, 'Vision page defines the shared presented-frame wait helper');
  return new Script(`(${source})`).runInThisContext();
}

test('a browser-presented frame is accepted even when currentTime is quantized', async () => {
  const waitForPresentedVideoFrame = await loadFrameWaiter();
  const video = {
    currentTime: 2,
    requestVideoFrameCallback(callback) {
      setImmediate(() => callback(0, { presentedFrames: 12 }));
      return 7;
    },
    cancelVideoFrameCallback() { assert.fail('presented frame callback should cancel its timeout'); },
  };

  assert.equal(await waitForPresentedVideoFrame(video, 100), true);
});

test('a stalled video frame times out and cancels the pending callback', async () => {
  const waitForPresentedVideoFrame = await loadFrameWaiter();
  let cancelled;
  const video = {
    currentTime: 2,
    requestVideoFrameCallback() { return 11; },
    cancelVideoFrameCallback(id) { cancelled = id; },
  };

  assert.equal(await waitForPresentedVideoFrame(video, 5), false);
  assert.equal(cancelled, 11);
});

test('Vision capture awaits the frame-ready check before drawing and encoding', async () => {
  const html = (await readFile(new URL('../../client/vision-panel.html', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const capture = html.match(/async function captureFrame\(\) \{[\s\S]*?\n}\n\nfunction visionHeaders/)?.[0];
  assert.ok(capture, 'Vision page defines captureFrame');
  assert.match(capture, /await waitForPresentedVideoFrame\(video\)/);
  assert.match(capture, /drawImage\(source/);
  assert.match(capture, /toDataURL\('image\/jpeg'/);
});

test('security mode never labels incomplete model output as a clean scan', async () => {
  const html = (await readFile(new URL('../../client/vision-panel.html', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const helper = html.match(/function isCompleteSecurityResult\(result\) \{[\s\S]*?\n}/)?.[0];
  const processResult = html.match(/function processResult\(result\) \{[\s\S]*?\n}\n\n\/\//)?.[0];
  assert.ok(helper, 'Vision page validates structured security responses');
  assert.ok(processResult, 'Vision page handles structured scan results');
  const isCompleteSecurityResult = new Function(`${helper}; return isCompleteSecurityResult;`)();
  assert.equal(isCompleteSecurityResult({
    parsed: true, threat_detected: false, threat_level: 'none', scene_description: 'A clear indoor room.',
  }), true);
  assert.equal(isCompleteSecurityResult({ parsed: true, threat_detected: false, threat_level: 'none' }), false);
  assert.equal(isCompleteSecurityResult({
    parsed: false, threat_detected: false, threat_level: 'none', scene_description: 'A clear indoor room.',
  }), false);
  assert.match(processResult, /Analysis incomplete[\s\S]*No safety conclusion can be drawn/);
  assert.match(processResult, /if \(!isCompleteSecurityResult\(result\)\)/);
});
