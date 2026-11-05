/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildFigure, project, colorFor, STATE_COLORS } from '../../client/ultron/hologram.js';

test('the hologram body is a deterministic, human-sized 3D point cloud', () => {
  const a = buildFigure(), b = buildFigure();
  assert.deepEqual(a.slice(0, 20), b.slice(0, 20));
  assert.ok(a.length > 1500 && a.length < 5000, `points: ${a.length}`);
  const ys = a.map((p) => p.y), xs = a.map((p) => p.x), zs = a.map((p) => p.z);
  assert.ok(Math.min(...ys) > -0.05 && Math.max(...ys) > 1.7 && Math.max(...ys) < 1.85, 'about 1.8 units tall, feet on the floor');
  assert.ok(Math.max(...xs) - Math.min(...xs) > 0.5 && Math.max(...xs) - Math.min(...xs) < 0.9, 'shoulder-to-hand span is human');
  assert.ok(Math.max(...zs) - Math.min(...zs) > 0.15, 'has real depth, not a flat shape');
  for (const part of ['head', 'neck', 'torso', 'armL', 'armR', 'leg']) assert.ok(a.some((p) => p.part === part), part);
  assert.ok(a.every((p) => Number.isFinite(p.x + p.y + p.z)));
});

test('projection keeps the figure inside the canvas at every turn angle', () => {
  const fig = buildFigure();
  for (const yaw of [0, 0.7, -0.7, 1.6, 3.1]) {
    for (const p of fig) { const q = project(p, { yaw, w: 380, h: 600 }); assert.ok(q.sx > 0 && q.sx < 380 && q.sy > 0 && q.sy < 600, `yaw ${yaw}`); }
  }
});

test('colours follow the orb states and fall back safely', () => {
  for (const s of ['off', 'idle', 'listening', 'speaking', 'thinking', 'working', 'approval', 'error']) assert.equal(colorFor(s).length, 3, s);
  assert.deepEqual(colorFor('nonsense'), STATE_COLORS.idle);
  assert.notDeepEqual(colorFor('approval'), colorFor('idle'));
});

test('orb page offers hologram, character and orb looks and loads nothing from the network', async () => {
  const js = await readFile(new URL('../../client/ultron/orb.js', import.meta.url), 'utf8');
  const holo = await readFile(new URL('../../client/ultron/hologram.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../../client/orb.html', import.meta.url), 'utf8');
  assert.match(js, /STYLES = \['holo', 'char', 'orb'\]/);
  assert.match(html, /id="holo"/);
  assert.doesNotMatch(holo, /https?:\/\/|import\(|fetch\(/);
});
