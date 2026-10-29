/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createLocalOcr } from '../../client/vision-ocr.js';

const image = `data:image/jpeg;base64,${'a'.repeat(128)}`;

test('local OCR validates frames before loading its engine', async () => {
  let loads = 0;
  const ocr = createLocalOcr({ loadEngine: async () => { loads++; return {}; } });
  for (const invalid of ['', 'https://example.test/image.jpg', 'data:image/gif;base64,YQ==', 'data:image/jpeg;base64,%%%']) {
    await assert.rejects(ocr.recognize(invalid), /valid, bounded JPEG, PNG, or WebP/);
  }
  assert.equal(loads, 0);
});

test('local OCR uses one worker, reports progress, bounds confidence, and terminates cleanly', async () => {
  let loads = 0;
  let workerCreates = 0;
  let terminations = 0;
  let reportProgress;
  const ocr = createLocalOcr({ loadEngine: async () => {
    loads++;
    return { createWorker: async (language, count, options) => {
      workerCreates++;
      assert.equal(language, 'eng');
      assert.equal(count, 1);
      reportProgress = options.logger;
      reportProgress({ status: 'loading', progress: 0.5 });
      return {
        recognize: async () => {
          reportProgress({ status: 'recognizing text', progress: 0.8 });
          return { data: { text: '  const ok = true;  ', confidence: 180 } };
        },
        terminate: async () => { terminations++; },
      };
    } };
  } });
  const progress = [];
  const first = await ocr.recognize(image, event => progress.push(event));
  const second = await ocr.recognize(image);
  assert.deepEqual(first, { text: 'const ok = true;', confidence: 100, engine: 'Tesseract.js 7.0.0 (English)' });
  assert.equal(second.text, first.text);
  assert.deepEqual(progress, [
    { phase: 'loading', progress: 0.5 },
    { phase: 'recognizing text', progress: 0.8 },
  ]);
  const nextProgress = [];
  await ocr.recognize(image, event => nextProgress.push(event));
  assert.deepEqual(nextProgress, [{ phase: 'recognizing text', progress: 0.8 }]);
  assert.equal(loads, 1);
  assert.equal(workerCreates, 1);
  await ocr.terminate();
  assert.equal(terminations, 1);
});

test('local OCR rejects overlapping work and clears busy state on inference failure', async () => {
  let finish;
  const ocr = createLocalOcr({ loadEngine: async () => ({ createWorker: async () => ({
    recognize: () => new Promise((_, reject) => { finish = reject; }),
    terminate: async () => {},
  }) }) });
  const pending = ocr.recognize(image);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ocr.busy, true);
  await assert.rejects(ocr.recognize(image), /already processing/);
  finish(new Error('inference failed'));
  await assert.rejects(pending, /inference failed/);
  assert.equal(ocr.busy, false);
});

test('Code Vision Snap is wired to local OCR and the page explains image egress accurately', async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const html = await readFile(path.resolve(testDir, '../../client/vision-panel.html'), 'utf8');
  assert.match(html, /if \(currentMode === 'code'\)[\s\S]*?runLocalVisionOcr\(frame/);
  assert.match(html, /src="\.\/vision-ocr\.js"/);
  assert.match(html, /Code Vision Snap runs English OCR on-device/);
  assert.match(html, /Other modes and Ask about this frame send a still image to ZEARN/);
});
