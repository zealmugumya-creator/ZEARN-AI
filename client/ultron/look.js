/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Vision inside Ultron. The camera that unlocks the HUD stays live afterwards. Hand tracking runs on this device only.
 * LOOK sends ONE still image to ZEARN (/api/vision/ask) when the person asks, by button, voice or a gesture they chose.
 *
 * Safety rule baked in: a gesture can only trigger the harmless actions listed here. It can never approve a PC or
 * phone action. Approvals are buttons only.
 */

/** Modes the server accepts for a still-image question (the server also has "code", which stays on-device in the Vision page). */
export const LOOK_MODES = Object.freeze([
  ['ask', 'Just answer my question'], ['security', 'Security check'], ['learning', 'Learning'],
  ['traffic', 'Traffic'], ['inventory', 'Inventory'], ['analysis', 'Deep analysis'],
]);

/** Everything a gesture is allowed to do. There is deliberately no "approve", "run" or "confirm" here. */
export const GESTURE_ACTIONS = Object.freeze(['none', 'look', 'stop_speaking', 'lock', 'toggle_voice']);
export const GESTURES = Object.freeze(['thumbs_up', 'open_palm', 'fist', 'peace', 'pointing']);
export const DEFAULT_GESTURE_MAP = Object.freeze({ thumbs_up: 'look', open_palm: 'stop_speaking', fist: 'none', peace: 'toggle_voice', pointing: 'none' });

/** Accepts anything (e.g. parsed localStorage) and returns a map that can only contain allowed gestures and actions. */
export function sanitizeGestureMap(raw) {
  const out = { ...DEFAULT_GESTURE_MAP };
  if (raw && typeof raw === 'object') {
    for (const g of GESTURES) if (typeof raw[g] === 'string' && GESTURE_ACTIONS.includes(raw[g])) out[g] = raw[g];
  }
  return out;
}
export const actionFor = (gesture, map) => (GESTURES.includes(gesture) ? sanitizeGestureMap(map)[gesture] : 'none');

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** Draw the current video frame to a canvas and return JPEG base64 (no data: prefix), or null if there is no fresh frame. */
export function captureFrame(video, { maxSide = 1280, quality = 0.72, createCanvas = () => document.createElement('canvas') } = {}) {
  if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;
  const w = video.videoWidth, h = video.videoHeight, scale = Math.min(1, maxSide / Math.max(w, h));
  const c = createCanvas(); c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
  const ctx = c.getContext('2d', { alpha: false }); if (!ctx) return null;
  ctx.drawImage(video, 0, 0, c.width, c.height);
  const data = c.toDataURL('image/jpeg', clamp(quality, 0.3, 0.95)).split(',')[1];
  return data && data.length > 100 ? data : null;
}

/** Plain-language failure for the status codes /api/vision/ask can return. */
export function explainLookFailure(status) {
  if (status === 401 || status === 403) return 'Sign in to ZEARN in the Workspace first. Camera analysis needs your account. The live preview itself never leaves this device.';
  if (status === 413 || status === 415) return 'The picture could not be sent (too large or the wrong format). Try again.';
  if (status === 429) return 'Too many camera questions. Wait a little and try again.';
  if (status === 0) return 'Could not reach ZEARN. The server may be waking up; try again in a minute.';
  return `ZEARN could not answer (${status}).`;
}

export function createLookClient({ base, getHeaders = () => ({}), fetchFn = (...a) => fetch(...a) } = {}) {
  let conversationId = null;
  return {
    reset() { conversationId = null; },
    async ask({ image, question, mode = 'ask' }) {
      if (!image) throw new Error('No camera picture yet. Turn the camera on and wait for the preview.');
      const q = String(question || 'What do you see?').trim().slice(0, 900) || 'What do you see?';
      const body = { image, question: q, mime: 'image/jpeg', source: 'ultron', ...(mode !== 'ask' ? { mode } : {}), ...(conversationId ? { conversationId } : {}) };
      let res;
      try {
        res = await fetchFn(`${base}/api/vision/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...getHeaders() }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
      } catch { throw new Error(explainLookFailure(0)); }
      let json = {}; try { json = await res.json(); } catch { /* not JSON */ }
      if (!res.ok || json.error) throw new Error(res.ok ? String(json.error).slice(0, 160) : explainLookFailure(res.status));
      if (typeof json.conversationId === 'string') conversationId = json.conversationId;
      const answer = String(json.answer || json.description || '').trim();
      if (!answer) throw new Error('ZEARN looked but gave no answer.');
      return { answer };
    },
  };
}
