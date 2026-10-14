/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';
import { createGestureController, GestureStabilizer, normalizeGestureLabel } from '../../client/vision-gesture.js';

test('normalizes MediaPipe built-in gesture names used by ZEARN UI', () => {
  assert.equal(normalizeGestureLabel('Open_Palm'), 'open_palm');
  assert.equal(normalizeGestureLabel('Closed_Fist'), 'fist');
  assert.equal(normalizeGestureLabel('Thumb_Up'), 'thumbs_up');
  assert.equal(normalizeGestureLabel('Pointing_Up'), 'pointing');
  assert.equal(normalizeGestureLabel('Victory'), 'peace');
  assert.equal(normalizeGestureLabel('unrecognized-custom-label'), 'none');
});

test('Vision page inline JavaScript parses independently of browser execution', async () => {
  const html = await readFile(new URL('../../client/vision-panel.html', import.meta.url), 'utf8');
  const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  assert.equal(inlineScripts.length, 1);
  assert.doesNotThrow(() => new Script(inlineScripts[0][1]));
});

test('gesture actions are configurable and remote still analysis requires separate consent', async () => {
  const html = await readFile(new URL('../../client/vision-panel.html', import.meta.url), 'utf8');
  for (const gesture of ['thumbs_up', 'open_palm', 'fist', 'pointing', 'peace']) {
    assert.match(html, new RegExp(`<option value="${gesture}">`));
  }
  assert.match(html, /id="gesture-cloud-consent"/);
  assert.match(html, /selectedAction === 'snapshot'[\s\S]*?gesture-cloud-consent[\s\S]*?takeSingleSnap\(\)/);
  assert.match(html, /function emergencyStopGesture\(\)[\s\S]*?stopCamera\(\)/);
});

test('gesture stability requires confidence and consecutive matches and enforces cooldown', () => {
  const stable = new GestureStabilizer({ threshold: 0.7, requiredFrames: 3, cooldownMs: 1000 });
  assert.equal(stable.observe('Thumb_Up', 0.6, 1), null);
  assert.equal(stable.observe('Thumb_Up', 0.9, 2), null);
  assert.equal(stable.observe('Open_Palm', 0.9, 3), null);
  assert.equal(stable.observe('Open_Palm', 0.9, 4), null);
  assert.equal(stable.observe('Open_Palm', 0.9, 5)?.gesture, 'open_palm');
  assert.equal(stable.observe('Open_Palm', 0.9, 100), null);
  assert.equal(stable.observe('none', 0, 1100), null);
  assert.equal(stable.observe('Open_Palm', 0.9, 1200), null);
  assert.equal(stable.observe('Open_Palm', 0.9, 1201), null);
  assert.equal(stable.observe('Open_Palm', 0.9, 1202)?.gesture, 'open_palm');
});

test('local controller rejects absent or stale camera frames before loading models', async () => {
  let loads = 0;
  const controller = createGestureController({ runtimeLoader: async () => { loads++; } });
  await assert.rejects(controller.start({ srcObject: null }), /Connect and allow a live camera/);
  await assert.rejects(controller.start({ srcObject: { getVideoTracks: () => [{ readyState: 'live' }] }, videoWidth: 0, readyState: 0 }), /no fresh frames/);
  assert.equal(loads, 0);
});

test('controller processes the initial live frame and subsequent frames in one bounded loop', async () => {
  const previousRaf = globalThis.requestAnimationFrame;
  const previousCancel = globalThis.cancelAnimationFrame;
  let scheduled;
  globalThis.requestAnimationFrame = callback => { scheduled = callback; return 1; };
  globalThis.cancelAnimationFrame = () => {};
  let recognitions = 0;
  let detections = 0;
  let stableGestures = 0;
  let results = 0;
  const runtimeLoader = async () => ({
    vision: {},
    runtime: {
      GestureRecognizer: { createFromOptions: async () => ({
        recognizeForVideo: () => { recognitions++; return { gestures: [[{ categoryName: 'Thumb_Up', score: 0.95 }]], landmarks: [] }; },
        close() {}
      }) },
      HandLandmarker: { createFromOptions: async () => ({
        detectForVideo: () => { detections++; return { landmarks: [[{ x: 0.5, y: 0.5 }]] }; },
        close() {}
      }) }
    }
  });
  const context = { clearRect() {} };
  const canvas = { getContext: () => context };
  const video = {
    srcObject: { getVideoTracks: () => [{ readyState: 'live' }] },
    videoWidth: 640, videoHeight: 480, readyState: 2, currentTime: 1
  };
  try {
    const controller = createGestureController({
      runtimeLoader, processingIntervalMs: 0,
      onResult: result => { results++; assert.equal(result.tracking, true); },
      onGesture: event => { stableGestures++; assert.equal(event.gesture, 'thumbs_up'); }
    });
    await controller.start(video, canvas);
    for (let i = 0; i < 3; i++) {
      video.currentTime += 1;
      const callback = scheduled;
      callback();
    }
    assert.equal(recognitions, 4);
    assert.equal(detections, 4);
    assert.equal(results, 4);
    assert.equal(stableGestures, 1);
    controller.stop();
    assert.equal(controller.running, false);
  } finally {
    globalThis.requestAnimationFrame = previousRaf;
    globalThis.cancelAnimationFrame = previousCancel;
  }
});
