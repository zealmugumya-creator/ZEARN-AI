/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { pinchRatio, isPinching, createPullApartUnlock, createHoldUnlock } from '../../client/ultron/unlock.js';

// Build a 21-landmark hand: wrist at (cx, cy+0.2), middle base 0.2 above it, thumb/index tips `gap` apart.
function hand(cx, cy, gap) {
  const pts = Array.from({ length: 21 }, () => ({ x: cx, y: cy }));
  pts[0] = { x: cx, y: cy + 0.2 }; pts[9] = { x: cx, y: cy };
  pts[4] = { x: cx - gap / 2, y: cy - 0.05 }; pts[8] = { x: cx + gap / 2, y: cy - 0.05 };
  return pts;
}
const pinched = (cx, cy = 0.5) => hand(cx, cy, 0.02);
const open = (cx, cy = 0.5) => hand(cx, cy, 0.3);

test('pinch detection is relative to palm size and rejects malformed input', () => {
  assert.ok(isPinching(pinched(0.5)));
  assert.ok(!isPinching(open(0.5)));
  assert.equal(pinchRatio(null), Infinity);
  assert.equal(pinchRatio([{ x: 0, y: 0 }]), Infinity);
});

test('pull-apart: two pinched hands moving apart unlock; progress rises monotonically', () => {
  const u = createPullApartUnlock();
  let t = 0;
  for (let i = 0; i < 4; i++) u.observe([pinched(0.45), pinched(0.55)], (t += 33));
  assert.equal(u.state, 'armed');
  let last = 0;
  for (const spread of [0.05, 0.1, 0.15, 0.2]) {
    const r = u.observe([pinched(0.5 - spread), pinched(0.5 + spread)], (t += 33));
    assert.ok(r.progress >= last); last = r.progress;
  }
  assert.equal(u.state, 'unlocked');
});

test('pull-apart: one hand, open hands, or a slow drift never unlock', () => {
  const run = frames => { const u = createPullApartUnlock(); let t = 0, r; for (const f of frames) r = u.observe(f, (t += 33)); return r.unlocked; };
  assert.equal(run(Array(30).fill([pinched(0.5)])), false);
  assert.equal(run(Array(30).fill([open(0.3), open(0.7)])), false);
  assert.equal(run(Array(30).fill([pinched(0.45), pinched(0.55)])), false, 'holding still is not pulling apart');
});

test('pull-apart: losing the hands past the grace period resets arming', () => {
  const u = createPullApartUnlock();
  let t = 0;
  for (let i = 0; i < 5; i++) u.observe([pinched(0.45), pinched(0.55)], (t += 33));
  assert.equal(u.state, 'armed');
  u.observe([], (t += 100)); assert.equal(u.state, 'armed', 'brief dropout tolerated');
  u.observe([], (t += 700)); assert.equal(u.state, 'idle');
});

test('hold unlock: needs a continuous open palm for the full duration', () => {
  const h = createHoldUnlock({ holdMs: 1000 });
  assert.equal(h.observe('open_palm', 0).unlocked, false);
  assert.equal(h.observe('open_palm', 600).progress, 0.6);
  assert.equal(h.observe('fist', 1000).unlocked, false);   // within grace: not yet reset…
  assert.equal(h.observe('fist', 1400).progress, 0);        // …then reset after grace
  h.observe('open_palm', 2000);
  assert.equal(h.observe('open_palm', 3000).unlocked, true);
});
