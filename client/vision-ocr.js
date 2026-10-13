/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Lazy, single-worker, browser-local OCR for the explicit Code Vision flow.
 * The screenshot is processed locally and is never sent to the OCR CDN or ZEARN
 * by this OCR flow. Other explicit vision-analysis actions use their own route.
 */

const TESSERACT_VERSION = '7.0.0';
const WORKER_URL = `https://cdn.jsdelivr.net/npm/tesseract.js@${TESSERACT_VERSION}/dist/worker.min.js`;
const CORE_URL = `https://cdn.jsdelivr.net/npm/tesseract.js-core@${TESSERACT_VERSION}`;
const MODULE_URL = `https://cdn.jsdelivr.net/npm/tesseract.js@${TESSERACT_VERSION}/dist/tesseract.esm.min.js`;
const MAX_IMAGE_DATA_URL_CHARS = 5_700_000;
const MAX_OCR_TEXT_CHARS = 24_000;

async function loadTesseract() {
  return import(/* @vite-ignore */ MODULE_URL);
}

export function createLocalOcr({ loadEngine = loadTesseract } = {}) {
  let workerPromise = null;
  let busy = false;
  let progressHandler = null;

  async function getWorker(onProgress) {
    if (!workerPromise) {
      workerPromise = (async () => {
        const engine = await loadEngine();
        if (typeof engine.createWorker !== 'function') throw new Error('The OCR engine did not load correctly.');
        return engine.createWorker('eng', 1, {
          workerPath: WORKER_URL,
          corePath: CORE_URL,
          logger: message => {
            const progress = Number(message?.progress);
            if (typeof progressHandler === 'function' && Number.isFinite(progress)) {
              progressHandler({ phase: String(message?.status || 'loading'), progress: Math.max(0, Math.min(1, progress)) });
            }
          },
        });
      })().catch(error => {
        workerPromise = null;
        throw error;
      });
    }
    return workerPromise;
  }

  return {
    async recognize(imageDataUrl, onProgress) {
      if (typeof imageDataUrl !== 'string' || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(imageDataUrl)
          || imageDataUrl.length > MAX_IMAGE_DATA_URL_CHARS) {
        throw new Error('OCR needs a valid, bounded JPEG, PNG, or WebP image.');
      }
      if (busy) throw new Error('OCR is already processing a frame. Please wait.');
      busy = true;
      progressHandler = onProgress;
      try {
        const worker = await getWorker(onProgress);
        const result = await worker.recognize(imageDataUrl);
        return {
          text: String(result?.data?.text || '').trim().slice(0, MAX_OCR_TEXT_CHARS),
          confidence: Number.isFinite(Number(result?.data?.confidence))
            ? Math.max(0, Math.min(100, Number(result.data.confidence))) : null,
          engine: `Tesseract.js ${TESSERACT_VERSION} (English)`,
        };
      } finally {
        busy = false;
        progressHandler = null;
      }
    },
    async terminate() {
      const pending = workerPromise;
      workerPromise = null;
      if (!pending) return;
      try { await (await pending).terminate(); } catch {}
    },
    get busy() { return busy; },
  };
}

if (typeof window !== 'undefined') {
  const localOcr = createLocalOcr();
  window.runLocalVisionOcr = (imageDataUrl, onProgress) => localOcr.recognize(imageDataUrl, onProgress);
  window.stopLocalVisionOcr = () => localOcr.terminate();
  window.addEventListener('pagehide', () => { void localOcr.terminate(); }, { once: true });
}
