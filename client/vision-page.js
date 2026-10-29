/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { HAND_CONNECTIONS, createGestureController } from './vision-gesture.js';

const video = document.getElementById('live-video');
const canvas = document.getElementById('live-canvas');
const status = document.getElementById('gesture-status');
const sensitivity = document.getElementById('gesture-sensitivity');
let controller;

function setStatus(message, state = '') {
  if (!status) return;
  status.textContent = message;
  status.dataset.state = state;
}

function drawHands(hands) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!hands?.length || !canvas.width || !canvas.height) return;
  ctx.lineWidth = Math.max(2, canvas.width / 500);
  ctx.strokeStyle = '#00ffc3';
  ctx.fillStyle = '#00d4ff';
  for (const hand of hands) {
    for (const [from, to] of HAND_CONNECTIONS) {
      const a = hand[from], b = hand[to];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * canvas.width, a.y * canvas.height);
      ctx.lineTo(b.x * canvas.width, b.y * canvas.height);
      ctx.stroke();
    }
    for (const point of hand) {
      ctx.beginPath();
      ctx.arc(point.x * canvas.width, point.y * canvas.height, Math.max(2.5, canvas.width / 240), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

controller = createGestureController({
  threshold: Number(sensitivity.value) / 100,
  processingIntervalMs: 100,
  onStatus: ({ state, message }) => setStatus(message, state),
  onError: error => console.error('[Vision gesture]', error),
  onResult: result => {
    drawHands(result.hands);
    if (result.tracking) {
      const label = result.gesture === 'none' ? 'Hand detected — stabilizing gesture' : result.gesture.replace(/_/g, ' ');
      setStatus(`${label} · ${(result.confidence * 100).toFixed(0)}% · ${result.hands.length} hand(s) · ${result.latencyMs} ms`, 'tracking');
    } else setStatus(`No hand tracked · ${result.latencyMs} ms`, 'tracking');
  },
  onGesture: event => window.onStableGesture?.(event)
});

window.startGestureControl = async () => {
  const privacyConsent = document.getElementById('gesture-privacy-consent');
  if (!privacyConsent?.checked) {
    setStatus('Confirm the local-processing and MediaPipe metrics notice before loading gesture models.', 'error');
    return;
  }
  const modeIsGesture = document.querySelector('.mode-item.active')?.dataset.m === 'gesture';
  if (!modeIsGesture) window.setMode?.('gesture');
  try {
    await controller.start(video, canvas);
  } catch (error) {
    setStatus(error.message, 'error');
    console.error('[Vision gesture]', error);
  }
};

window.stopGestureControl = () => controller.stop();
window.setGestureSensitivity = value => {
  const percent = Math.max(40, Math.min(90, Number(value) || 65));
  document.getElementById('gesture-sensitivity-value').textContent = `${percent}%`;
  controller.setSensitivity(percent / 100);
};
window.setGestureMode = enabled => {
  if (!enabled) {
    document.getElementById('gesture-actions-enabled').checked = false;
    controller.stop();
  }
};

window.addEventListener('beforeunload', () => controller.stop(), { once: true });
