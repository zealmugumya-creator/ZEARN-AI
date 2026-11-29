/** Copyright (C) 2026 Mugumya Zeal. All rights reserved. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createFaceMovementController, selectFacialMovementMeasurements } from '../../client/vision-face.js';
import { readFile } from 'node:fs/promises';

test('vision page exposes explicit local-only consent, active status and one-action stop', async () => {
  const html = (await readFile(new URL('../../client/vision-panel.html', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  assert.match(html, /id="face-movement-consent"/);
  assert.match(html, /src="\.\/vision-face\.js"/);
  const moduleSource = await readFile(new URL('../../client/vision-face.js', import.meta.url), 'utf8');
  assert.match(moduleSource, /window\.startFaceMovementSampling/);
  assert.match(moduleSource, /window\.stopFaceMovementSampling = \(\) => \{[\s\S]*?consent\.checked = false/);
  assert.match(html, /window\.stopFaceMovementSampling\?\.\(\)/);
  assert.match(html, /id="face-movement-status"[\s\S]*?role="status"/);
  assert.match(html, /id="face-movement-output"/);
  assert.match(html, /frames and measurements are not sent to ZEARN or saved/i);
  const serverHtml = await readFile(new URL('../../server/vision-panel.html', import.meta.url), 'utf8');
  assert.equal(serverHtml, (await readFile(new URL('../../client/vision-panel.html', import.meta.url), 'utf8')));
});

test('facial movement selector only returns allowlisted, bounded physical coefficients', () => {
  assert.deepEqual(selectFacialMovementMeasurements([
    { categoryName: 'eyeBlinkLeft', score: 0.72 },
    { categoryName: 'jawOpen', score: 3 },
    { categoryName: 'mouthSmileLeft', score: 0.9 },
    { categoryName: 'faceIdentity', score: 1 },
    { categoryName: 'browDownRight', score: -1 },
    { categoryName: 'eyeBlinkRight', score: 'NaN' },
  ]), { eyeBlinkLeft: 0.72, jawOpen: 1, browDownRight: 0 });
  assert.deepEqual(selectFacialMovementMeasurements(null), {});
});

test('face sampling refuses absent camera streams before loading a model', async () => {
  let loads = 0;
  const controller = createFaceMovementController({ runtimeLoader: async () => { loads++; } });
  await assert.rejects(controller.start({ srcObject: null }), /does not open the camera/);
  await assert.rejects(controller.start({ srcObject: { getVideoTracks: () => [{ readyState: 'live' }] }, videoWidth: 0, readyState: 0 }), /no fresh frames/);
  assert.equal(loads, 0);
  assert.equal(controller.running, false);
});

test('face sampling uses a single face and publishes only local allowlisted movement measurements', async () => {
  const oldRaf = globalThis.requestAnimationFrame;
  const oldCancel = globalThis.cancelAnimationFrame;
  let scheduled;
  globalThis.requestAnimationFrame = callback => { scheduled = callback; return 1; };
  globalThis.cancelAnimationFrame = () => {};
  let options;
  const observations = [];
  try {
    const controller = createFaceMovementController({
      processingIntervalMs: 0,
      runtimeLoader: async () => ({ vision: {}, runtime: { FaceLandmarker: { createFromOptions: async (_vision, value) => {
        options = value;
        return { detectForVideo: () => ({
          faceLandmarks: [[{ x: 0.5, y: 0.4, z: 0 }]],
          faceBlendshapes: [{ categories: [
            { categoryName: 'eyeBlinkLeft', score: 0.6 },
            { categoryName: 'mouthSmileLeft', score: 1 },
          ] }],
        }), close() {} };
      } } } }),
      onMeasurement: value => observations.push(value),
    });
    const video = { srcObject: { getVideoTracks: () => [{ readyState: 'live' }] }, videoWidth: 640, readyState: 2, currentTime: 1 };
    await controller.start(video);
    assert.equal(options.numFaces, 1);
    assert.equal(options.outputFacialTransformationMatrixes, false);
    video.currentTime = 2;
    scheduled();
    assert.equal(observations.at(-1).facePresent, true);
    assert.deepEqual(observations.at(-1).measurements, { eyeBlinkLeft: 0.6 });
    controller.stop();
    assert.deepEqual(observations.at(-1).measurements, {});
  } finally {
    globalThis.requestAnimationFrame = oldRaf;
    globalThis.cancelAnimationFrame = oldCancel;
  }
});
