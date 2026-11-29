/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Optional, local-only facial movement measurements. This module does not
 * identify people or interpret emotion. It consumes an already-authorized
 * live video stream and never sends frames or measurements to the server.
 */

const MEDIAPIPE_VERSION = '1.1.0';
const MEDIAPIPE_MODULE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/vision_bundle.mjs`;
const MEDIAPIPE_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const FACE_MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const MEASUREMENTS = new Set(['eyeBlinkLeft', 'eyeBlinkRight', 'jawOpen', 'browInnerUp', 'browDownLeft', 'browDownRight']);

async function loadFaceLandmarker() {
  const runtime = await import(MEDIAPIPE_MODULE);
  const vision = await runtime.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);
  return { runtime, vision };
}

export function selectFacialMovementMeasurements(categories) {
  if (!Array.isArray(categories)) return {};
  const values = {};
  for (const category of categories) {
    const name = String(category?.categoryName || '');
    const score = Number(category?.score);
    if (MEASUREMENTS.has(name) && Number.isFinite(score)) values[name] = Math.max(0, Math.min(1, score));
  }
  return values;
}

export function createFaceMovementController({
  runtimeLoader = loadFaceLandmarker,
  onStatus = () => {},
  onMeasurement = () => {},
  onError = () => {},
  processingIntervalMs = 200,
} = {}) {
  let running = false;
  let rafId = 0;
  let landmarker = null;
  let lastVideoTime = -1;
  let lastInferenceAt = 0;
  let lastTimestamp = 0;

  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    try { landmarker?.close?.(); } catch {}
    landmarker = null;
    lastVideoTime = -1;
    onMeasurement({ measurements: {}, facePresent: false, latencyMs: 0 });
    onStatus({ state: 'stopped', message: 'Facial movement sampling stopped; temporary measurements cleared.' });
  }

  async function start(video) {
    stop();
    if (!video?.srcObject || !video.srcObject.getVideoTracks?.().some(track => track.readyState === 'live')) {
      throw new Error('Connect a live camera first. Facial movement sampling does not open the camera.');
    }
    if (!video.videoWidth || video.readyState < 2) throw new Error('Camera is connected but no fresh frames are available yet.');
    running = true;
    onStatus({ state: 'loading', message: 'Loading local facial movement model… camera frames remain on this device.' });
    try {
      const { runtime, vision } = await runtimeLoader();
      if (!running) return;
      landmarker = await runtime.FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: FACE_MODEL },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: false,
      });
      if (!running) { landmarker.close?.(); landmarker = null; return; }
      onStatus({ state: 'sampling', message: '● LOCAL FACIAL MOVEMENT SAMPLING ACTIVE — select Stop to clear temporary measurements.' });

      const loop = () => {
        if (!running) return;
        rafId = requestAnimationFrame(loop);
        if (!video || video.readyState < 2 || !video.videoWidth || video.currentTime === lastVideoTime) return;
        const now = performance.now();
        if (now - lastInferenceAt < processingIntervalMs) return;
        lastVideoTime = video.currentTime;
        lastInferenceAt = now;
        const timestamp = Math.max(Math.round(now), lastTimestamp + 1);
        lastTimestamp = timestamp;
        const started = performance.now();
        try {
          const result = landmarker.detectForVideo(video, timestamp);
          const categories = result.faceBlendshapes?.[0]?.categories || [];
          onMeasurement({
            measurements: selectFacialMovementMeasurements(categories),
            facePresent: Boolean(result.faceLandmarks?.length),
            latencyMs: Math.round(performance.now() - started),
          });
        } catch (error) {
          onError(error);
          stop();
          onStatus({ state: 'error', message: `Local sampling stopped: ${error.message}` });
        }
      };
      loop();
    } catch (error) {
      stop();
      onStatus({ state: 'error', message: error.message });
      onError(error);
      throw error;
    }
  }

  return { start, stop, get running() { return running; } };
}

const video = typeof document !== 'undefined' ? document.getElementById('live-video') : null;
const status = typeof document !== 'undefined' ? document.getElementById('face-movement-status') : null;
const output = typeof document !== 'undefined' ? document.getElementById('face-movement-output') : null;
const formatMeasurements = values => Object.entries(values || {}).map(([name, value]) => `${name}: ${Math.round(value * 100)}%`).join(' · ');

function setStatus(message, state = '') {
  if (!status) return;
  status.textContent = message;
  status.dataset.state = state;
}

const controller = createFaceMovementController({
  processingIntervalMs: 200,
  onStatus: ({ state, message }) => setStatus(message, state),
  onError: error => console.error('[Vision face movement]', error),
  onMeasurement: ({ measurements, facePresent, latencyMs }) => {
    if (output) output.textContent = facePresent
      ? `${formatMeasurements(measurements) || 'Face present; no listed movement above zero'} · ${latencyMs} ms`
      : 'No face visible · measurements cleared';
  },
});

if (typeof window !== 'undefined') {
  window.startFaceMovementSampling = async () => {
    if (!document.getElementById('face-movement-consent')?.checked) {
      setStatus('Confirm the local-processing and model-download notice before loading the face model.', 'error');
      return;
    }
    window.setMode?.('face');
    try { await controller.start(video); }
    catch (error) { setStatus(error.message, 'error'); console.error('[Vision face movement]', error); }
  };
  window.stopFaceMovementSampling = () => {
    controller.stop();
    const consent = document.getElementById('face-movement-consent');
    if (consent) consent.checked = false;
  };
  window.setFaceMovementMode = enabled => { if (!enabled) controller.stop(); };
  window.addEventListener('beforeunload', () => controller.stop(), { once: true });
}
