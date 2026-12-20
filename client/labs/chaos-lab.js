import { createPair, stepPair, rk4, dist, estimateLyapunov, predictabilityHorizon, splitTime, fixedPoints } from './chaos.js';

const $ = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const A_COL = [139, 123, 255], B_COL = [255, 200, 87];
const TRAIL = 1500;

const S = { pair: null, running: true, steps: 6, eps: 1e-9, same: false, params: { sigma: 10, rho: 28, beta: 2.7 }, ta: [], tb: [], ghost: [], az: -Math.PI / 4, sway: 0, swayT: 0, tilt: 0.28, drag: null, W: 300, H: 300 };
const cv = $('c-view'), g = cv.getContext('2d'), ch = $('c-chart'), gc = ch.getContext('2d');

const fmtE = v => v === 0 ? '0' : v < 1e-3 ? v.toExponential(0).replace('e-', 'e-') : v < 1 ? v.toPrecision(2) : v.toFixed(2);
const label = k => ({ 2: 'one hundredth', 3: 'one thousandth', 6: 'one millionth', 9: 'one billionth', 12: 'one trillionth' }[k] || '');
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function fit(canvas, ctx) {
  const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(r.width * d)); canvas.height = Math.max(1, Math.round(r.height * d));
  ctx.setTransform(d, 0, 0, d, 0, 0); return { w: r.width, h: r.height };
}

function buildGhost() { // a faint copy of the attractor so the shape is visible from t = 0
  const pts = []; let s = createPair({ epsilon: 0, params: S.params }).a;
  for (let i = 0; i < 9000; i++) { s = rk4(s, 0.005, S.params); if (i % 4 === 0) pts.push(s); }
  S.ghost = pts;
}

function restart() {
  const eps = S.same ? 0 : S.eps;
  S.pair = createPair({ epsilon: eps, params: S.params });
  S.ta = [S.pair.a]; S.tb = [S.pair.b]; buildGhost(); paintRo(); caption();
}

/* ---------- projection ---------- */
function proj(p) {
  const az = S.az + S.sway, x = p[0], y = p[1], z = p[2] - 25, ca = Math.cos(az), sa = Math.sin(az);
  const x1 = x * ca - y * sa, y1 = x * sa + y * ca, ct = Math.cos(S.tilt), st = Math.sin(S.tilt);
  const y2 = y1 * ct - z * st, z2 = y1 * st + z * ct, sc = Math.min(S.W, S.H) / 64;
  return [S.W / 2 + x1 * sc, S.H / 2 - z2 * sc, y2];
}
function line(pts, col, a0, a1, w) {
  const n = pts.length; if (n < 2) return;
  const bands = 6;
  for (let b = 0; b < bands; b++) {
    const i0 = Math.floor((b / bands) * (n - 1)), i1 = Math.floor(((b + 1) / bands) * (n - 1));
    g.strokeStyle = rgba(col, a0 + (a1 - a0) * ((b + 1) / bands)); g.lineWidth = w; g.beginPath();
    for (let i = i0; i <= i1; i++) { const q = proj(pts[i]); i === i0 ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); }
    g.stroke();
  }
}
function draw() {
  g.clearRect(0, 0, S.W, S.H);
  g.lineJoin = 'round'; g.lineCap = 'round';
  line(S.ghost, [150, 160, 200], 0.03, 0.12, 1);
  // fixed points
  g.fillStyle = 'rgba(255,255,255,.25)';
  for (const f of fixedPoints(S.params).slice(1)) { const q = proj(f); g.beginPath(); g.arc(q[0], q[1], 2.5, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'lighter';
  line(S.tb, B_COL, 0.05, 0.85, 2); line(S.ta, A_COL, 0.05, 0.85, 2);
  for (const [p, col] of [[S.pair.b, B_COL], [S.pair.a, A_COL]]) {
    const q = proj(p); g.save(); g.shadowColor = rgba(col, 1); g.shadowBlur = 16; g.fillStyle = rgba(col, 1);
    g.beginPath(); g.arc(q[0], q[1], 4.5, 0, 7); g.fill(); g.restore();
  }
  g.globalCompositeOperation = 'source-over';
}

/* ---------- chart + readouts ---------- */
function drawChart() {
  const f = fit(ch, gc), w = f.w, h = f.h, lo = -13, hi = 2, L = S.pair.log;
  gc.clearRect(0, 0, w, h); gc.font = '10px system-ui'; gc.textAlign = 'left';
  const yOf = d => h - 14 - ((Math.log10(Math.max(d, 1e-14)) - lo) / (hi - lo)) * (h - 22);
  for (const e of [-12, -9, -6, -3, 0]) { const y = yOf(10 ** e); gc.strokeStyle = 'rgba(255,255,255,.07)'; gc.beginPath(); gc.moveTo(30, y); gc.lineTo(w, y); gc.stroke(); gc.fillStyle = '#7e87a2'; gc.fillText('1e' + e, 2, y + 3); }
  gc.setLineDash([4, 4]); gc.strokeStyle = 'rgba(255,200,87,.5)'; gc.beginPath(); gc.moveTo(30, yOf(1)); gc.lineTo(w, yOf(1)); gc.stroke(); gc.setLineDash([]);
  gc.fillStyle = 'rgba(255,200,87,.8)'; gc.fillText('clearly different', w - 82, yOf(1) - 4);
  if (L.length < 2) return;
  const tmax = Math.max(40, S.pair.t), x = t => 30 + (t / tmax) * (w - 36);
  gc.strokeStyle = '#ff6aa8'; gc.lineWidth = 2; gc.beginPath();
  L.forEach(([t, d], i) => { i ? gc.lineTo(x(t), yOf(d)) : gc.moveTo(x(t), yOf(d)); }); gc.stroke();
}
function paintRo() {
  const p = S.pair, d = dist(p.a, p.b), lam = p.epsilon > 0 ? estimateLyapunov(p.log, p.epsilon) : null, sp = splitTime(p.log);
  const horizon = lam && lam > 0 ? predictabilityHorizon(p.epsilon, lam) : null;
  const rows = [
    ['Starting nudge', p.epsilon === 0 ? '0 (identical)' : p.epsilon.toExponential(0)],
    ['Gap now', fmtE(d)],
    ['Clearly different (gap ≥ 1) at', sp ? 't = ' + sp.toFixed(1) : 'not yet'],
    ['Growth rate λ (estimate)', lam ? lam.toFixed(2) + ' per unit' : (p.epsilon === 0 ? '—' : 'measuring…')],
    ['Rule of thumb ln(1/nudge)/λ', horizon ? 't ≈ ' + horizon.toFixed(1) : '—'],
  ];
  $('c-ro').innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
  $('c-time').textContent = 't = ' + p.t.toFixed(1);
}
function caption() {
  const p = S.pair, d = dist(p.a, p.b); let t;
  if (S.params.rho <= 1) t = 'Not chaotic with these settings: both paths settle at the same point. Raise ρ to 28 to bring the chaos back.';
  else if (p.epsilon === 0) t = 'Same start, same path. Chaos is not randomness: identical starting points give identical results, forever.';
  else if (d < 1e-3) t = `Two paths start ${p.epsilon.toExponential(0)} apart. You cannot see any difference yet.`;
  else if (d < 0.1) t = `The gap has grown to ${fmtE(d)}, which is ${Math.round(d / p.epsilon).toLocaleString()} times the starting nudge. Still too small to see.`;
  else if (d < 1) t = `The gap is now about ${fmtE(d)}. The two paths are starting to drift apart.`;
  else t = `The paths have split. A nudge of ${p.epsilon.toExponential(0)} became a gap of ${fmtE(d)}. This is the butterfly effect.`;
  if ($('c-cap').textContent !== t) $('c-cap').textContent = t;
}

/* ---------- loop ---------- */
let acc = 0;
function frame() {
  requestAnimationFrame(frame);
  if (document.hidden || $('lab-chaos').classList.contains('hidden') || !S.pair) return;
  if (S.running) {
    for (let k = 0; k < S.steps; k++) {
      stepPair(S.pair, 1); acc++;
      if (acc % 2 === 0) { S.ta.push(S.pair.a); S.tb.push(S.pair.b); if (S.ta.length > TRAIL) { S.ta.shift(); S.tb.shift(); } }
    }
    paintRo(); caption();
  }
  if (!reduceMotion && !S.drag) { S.swayT += 0.012; S.sway = 0.4 * Math.sin(S.swayT); }
  draw(); drawChart();
}
function size() { const f = fit(cv, g); S.W = f.w; S.H = f.h; }

/* ---------- wiring ---------- */
cv.addEventListener('pointerdown', e => { S.drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
cv.addEventListener('pointermove', e => { if (!S.drag) return; S.az += (e.clientX - S.drag.x) * 0.008; if (e.pointerType === 'mouse') S.tilt = Math.max(-1.4, Math.min(1.4, S.tilt + (e.clientY - S.drag.y) * 0.006)); S.drag = { x: e.clientX, y: e.clientY }; });
const end = () => { S.drag = null; cv.style.cursor = 'grab'; };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
$('c-play').onclick = () => { S.running = !S.running; $('c-play').textContent = S.running ? '❚❚ Pause' : '▶ Play'; };
$('c-restart').onclick = restart;
$('c-same').onclick = () => { S.same = !S.same; $('c-same').setAttribute('aria-pressed', String(S.same)); $('c-same').textContent = S.same ? 'Add the nudge back' : 'Same start (no nudge)'; restart(); };
$('c-eps').oninput = e => { const k = +e.target.value; S.eps = 10 ** -k; $('c-epsv').textContent = '1e-' + k; $('c-epsv').title = label(k); restart(); };
$('c-spd').oninput = e => { S.steps = +e.target.value; $('c-spdv').textContent = S.steps; };
for (const [id, key] of [['c-rho', 'rho'], ['c-sig', 'sigma'], ['c-bet', 'beta']]) {
  $(id).oninput = e => { S.params = { ...S.params, [key]: +e.target.value }; $(id + 'v').textContent = e.target.value; restart(); };
}
$('open-chaos').onclick = () => { location.hash = 'chaos'; route(); };
function route() {
  const on = location.hash === '#chaos';
  $('lab-chaos').classList.toggle('hidden', !on);
  if (on) requestAnimationFrame(() => { size(); if (!S.pair) restart(); });
}
addEventListener('hashchange', route); addEventListener('resize', () => { if (location.hash === '#chaos') size(); });
route(); requestAnimationFrame(frame);
window.__chaos = { S, restart };
