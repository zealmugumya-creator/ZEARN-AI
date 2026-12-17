/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Gesture unlock logic for the ZEARN command HUD. Pure functions + a small state machine (no DOM, no camera)
 * so it is unit-tested in Node.
 *
 * SECURITY NOTE: this unlocks the HUD *screen* only. It is a UI lock, not authentication. Anyone who can
 * wave at the camera can pass it. Real access control remains the existing ZEARN login and server auth.
 */

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Thumb tip (4) to index tip (8), normalised by palm size (wrist 0 → middle-finger base 9). */
export function pinchRatio(hand) {
  if (!Array.isArray(hand) || hand.length < 21) return Infinity;
  const palm = dist(hand[0], hand[9]) || 1e-6;
  return dist(hand[4], hand[8]) / palm;
}
export const isPinching = (hand, threshold = 0.35) => pinchRatio(hand) < threshold;
export const pinchPoint = hand => ({ x: (hand[4].x + hand[8].x) / 2, y: (hand[4].y + hand[8].y) / 2 });

/**
 * "Pinch with both hands, then pull them apart" (the gesture in the reference clip).
 *   idle → armed (both hands pinched for `armFrames`) → unlocked (pinch points separate by `pullDistance`)
 * Losing either pinch/hand for longer than `graceMs` resets to idle. progress is 0..1 for the UI.
 */
export function createPullApartUnlock({ armFrames = 4, pullDistance = 0.22, graceMs = 600 } = {}) {
  let state = 'idle', frames = 0, baseline = 0, lastSeen = 0, progress = 0;
  const reset = () => { state = 'idle'; frames = 0; baseline = 0; progress = 0; };
  return {
    get state() { return state; },
    get progress() { return progress; },
    reset,
    /** hands: array of 21-point landmark arrays; now: ms timestamp. Returns { state, progress, unlocked }. */
    observe(hands, now) {
      if (state === 'unlocked') return { state, progress: 1, unlocked: true };
      const pinched = (hands || []).filter(h => isPinching(h));
      if (pinched.length >= 2) {
        lastSeen = now;
        const [a, b] = pinched.map(pinchPoint).sort((p, q) => p.x - q.x);
        const gap = dist(a, b);
        if (state === 'idle') {
          frames += 1;
          if (frames >= armFrames) { state = 'armed'; baseline = gap; }
        } else {
          if (gap < baseline) baseline = gap; // re-anchor if they move closer
          progress = Math.min(1, Math.max(0, (gap - baseline) / pullDistance));
          if (progress >= 1) { state = 'unlocked'; return { state, progress: 1, unlocked: true }; }
        }
      } else if (now - lastSeen > graceMs) reset();
      return { state, progress, unlocked: false };
    },
  };
}

/** Fallback: hold an open palm for `holdMs`. Feed it the stabilised gesture label every frame. */
export function createHoldUnlock({ holdMs = 1500, gesture = 'open_palm', graceMs = 300 } = {}) {
  let since = null, lastMatch = 0;
  return {
    observe(label, now) {
      if (label === gesture) { if (since === null) since = now; lastMatch = now; }
      else if (since !== null && now - lastMatch > graceMs) since = null;
      const progress = since === null ? 0 : Math.min(1, (now - since) / holdMs);
      return { progress, unlocked: progress >= 1 };
    },
    reset() { since = null; },
  };
}
