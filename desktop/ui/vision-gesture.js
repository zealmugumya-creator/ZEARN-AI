/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

const MEDIAPIPE_VERSION = '1.1.0';
const MEDIAPIPE_MODULE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/vision_bundle.mjs`;
const MEDIAPIPE_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const GESTURE_MODEL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
const HAND_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export const HAND_CONNECTIONS = Object.freeze([
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]
]);

export function normalizeGestureLabel(label) {
  const value = String(label || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  return ({ open_palm: 'open_palm', closed_fist: 'fist', fist: 'fist', thumb_up: 'thumbs_up',
    thumbs_up: 'thumbs_up', pointing_up: 'pointing', point: 'pointing', victory: 'peace',
    none: 'none' })[value] || 'none';
}

export class GestureStabilizer {
  constructor({ threshold = 0.65, requiredFrames = 3, cooldownMs = 1200 } = {}) {
    this.threshold = Math.min(0.99, Math.max(0.1, Number(threshold) || 0.65));
    this.requiredFrames = Math.max(1, Math.min(12, Math.floor(requiredFrames) || 3));
    this.cooldownMs = Math.max(0, Number(cooldownMs) || 0);
    this.candidate = '';
    this.count = 0;
    this.lastEmittedAt = -Infinity;
  }

  observe(label, score, now = performance.now()) {
    const gesture = normalizeGestureLabel(label);
    const confidence = Number(score);
    if (gesture === 'none' || !Number.isFinite(confidence) || confidence < this.threshold) {
      this.candidate = '';
      this.count = 0;
      return null;
    }
    if (gesture === this.candidate) this.count += 1;
    else { this.candidate = gesture; this.count = 1; }
    if (this.count < this.requiredFrames || now - this.lastEmittedAt < this.cooldownMs) return null;
    this.lastEmittedAt = now;
    return { gesture, confidence, stableFrames: this.count, timestamp: now };
  }
}

async function loadMediaPipe() {
  const runtime = await import(MEDIAPIPE_MODULE);
  const vision = await runtime.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);
  return { runtime, vision };
}

export function createGestureController({
  onStatus = () => {}, onResult = () => {}, onGesture = () => {}, onError = () => {},
  runtimeLoader = loadMediaPipe, threshold = 0.65, processingIntervalMs = 100
} = {}) {
  let running = false;
  let rafId = 0;
  let recognizer = null;
  let handLandmarker = null;
  let lastVideoTime = -1;
  let lastInferenceAt = 0;
  let lastTimestamp = 0;
  let stabilizer = new GestureStabilizer({ threshold });
  let video = null;
  let canvas = null;

  function clearCanvas() {
    const ctx = canvas?.getContext?.('2d');
    if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    for (const task of [recognizer, handLandmarker]) {
      try { task?.close?.(); } catch {}
    }
    recognizer = null;
    handLandmarker = null;
    lastVideoTime = -1;
    clearCanvas();
    onStatus({ state: 'stopped', message: 'Gesture tracking stopped' });
  }

  function setSensitivity(value) {
    stabilizer = new GestureStabilizer({ threshold: value });
  }

  async function start(videoElement, canvasElement) {
    stop();
    video = videoElement;
    canvas = canvasElement;
    if (!video?.srcObject || !video.srcObject.getVideoTracks?.().some(track => track.readyState === 'live')) {
      throw new Error('Connect and allow a live camera before starting local gesture tracking.');
    }
    if (!video.videoWidth || video.readyState < 2) throw new Error('Camera is connected but no fresh frames are available yet.');
    running = true;
    onStatus({ state: 'loading', message: 'Loading on-device hand models…' });
    try {
      const { runtime, vision } = await runtimeLoader();
      if (!running) return;
      recognizer = await runtime.GestureRecognizer.createFromOptions(vision, {
        baseOptions: { modelAssetPath: GESTURE_MODEL }, runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: 0.45, minHandPresenceConfidence: 0.45, minTrackingConfidence: 0.45,
        cannedGesturesClassifierOptions: { scoreThreshold: 0 }
      });
      if (!running) { recognizer.close?.(); recognizer = null; return; }
      handLandmarker = await runtime.HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: HAND_MODEL }, runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: 0.45, minHandPresenceConfidence: 0.45, minTrackingConfidence: 0.45
      });
      if (!running) { stop(); return; }
      onStatus({ state: 'tracking', message: 'Tracking locally on this device' });
      loop();
    } catch (error) {
      stop();
      onStatus({ state: 'error', message: error.message });
      onError(error);
      throw error;
    }
  }

  function loop() {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    if (!video || video.readyState < 2 || !video.videoWidth || video.currentTime === lastVideoTime) return;
    const now = performance.now();
    if (now - lastInferenceAt < processingIntervalMs) return;
    lastVideoTime = video.currentTime;
    lastInferenceAt = now;
    const started = performance.now();
    const timestamp = Math.max(Math.round(started), lastTimestamp + 1);
    lastTimestamp = timestamp;
    try {
      const gestureResult = recognizer.recognizeForVideo(video, timestamp);
      const handResult = handLandmarker.detectForVideo(video, timestamp);
      const hands = handResult.landmarks || gestureResult.landmarks || [];
      const category = gestureResult.gestures?.[0]?.[0] || null;
      const stable = stabilizer.observe(category?.categoryName, category?.score, performance.now());
      const result = {
        gesture: normalizeGestureLabel(category?.categoryName),
        confidence: Number(category?.score) || 0,
        latencyMs: Math.round(performance.now() - started),
        hands,
        tracking: hands.length > 0,
        timestamp: new Date().toISOString()
      };
      onResult(result);
      if (stable) onGesture(stable);
    } catch (error) {
      onError(error);
      stop();
      onStatus({ state: 'error', message: `Gesture inference stopped: ${error.message}` });
    }
  }

  return { start, stop, setSensitivity, get running() { return running; } };
}
