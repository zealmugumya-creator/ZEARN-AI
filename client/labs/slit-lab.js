import * as q from './quantum2d.js';

const $ = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const K0 = 5, SW = 1.2, STEPS = 520;
const MODES = [['both', 'both open', d => [[-d / 2, SW], [d / 2, SW]]], ['top', 'only the top open', d => [[d / 2, SW]]], ['bottom', 'only the bottom open', d => [[-d / 2, SW]]]];
const S = { d: 4, mode: 0, sim: null, run: true, hits: [], pending: 0 };
const pct = v => (100 * v).toFixed(0) + '%';
let off = null, img = null;

function fit(c) { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d'); c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d)); g.setTransform(d, 0, 0, d, 0, 0); return { g, w: r.width, h: r.height }; }

function fire() {
  const s = q.createSim2D({ slits: MODES[S.mode][2](S.d) }); q.setWave2D(s, { k0: K0, sy: 6 }); S.sim = s; S.hits = []; S.pending = 0; S.run = true; $('ds-play').textContent = '❚❚ Pause';
  off = document.createElement('canvas'); off.width = s.Nx; off.height = s.Ny; img = off.getContext('2d').createImageData(s.Nx, s.Ny);
}
const done = () => S.sim && S.sim.t >= STEPS * S.sim.dt - 1e-9;

function drawView() {
  const { g, w, h } = fit($('ds-view')), s = S.sim; if (!s) return;
  let mx = 1e-9; for (let p = 0; p < s.re.length; p++) { const v = q.density2D(s, p); if (v > mx) mx = v; }
  const sc = 1 / Math.max(mx, 0.02), d = img.data;
  for (let i = 0; i < s.Nx; i++) for (let j = 0; j < s.Ny; j++) {
    const p = i * s.Ny + j, v = Math.min(1, Math.sqrt(q.density2D(s, p) * sc)), o = (j * s.Nx + i) * 4; // sqrt so faint parts show
    if (s.mask[p] === 0) { d[o] = 90; d[o + 1] = 84; d[o + 2] = 130; d[o + 3] = 255; continue; }
    d[o] = 20 + 235 * v; d[o + 1] = 14 + 160 * v * v + 60 * v; d[o + 2] = 40 + 120 * v * (1 - v) + 60 * v; d[o + 3] = 255;
  }
  off.getContext('2d').putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, w, h);
  const X = x => ((x + s.Lx / 2) / s.Lx) * w, Y = y => ((y + s.Ly / 2) / s.Ly) * h;
  g.strokeStyle = 'rgba(255,200,87,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(s.screenX), 0); g.lineTo(X(s.screenX), h); g.stroke();
  g.fillStyle = 'rgba(255,200,87,.95)'; g.font = '11px system-ui'; g.textAlign = 'right'; g.fillText('screen', X(s.screenX) - 4, 12);
  // screen pattern as a bar chart standing on the screen line
  const m = Math.max(...s.screen, 1e-12); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.moveTo(X(s.screenX), 0);
  for (let j = 0; j < s.Ny; j++) g.lineTo(X(s.screenX) + (s.screen[j] / m) * (w - X(s.screenX) - 4), Y(s.y[j])); g.lineTo(X(s.screenX), h); g.closePath(); g.globalAlpha = .55; g.fill(); g.globalAlpha = 1;
}

function drawDots() {
  const { g, w, h } = fit($('ds-dots')), s = S.sim; if (!s) return;
  g.fillStyle = '#0b0d14'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.12)'; g.strokeRect(0.5, 0.5, w - 1, h - 1);
  g.fillStyle = 'rgba(255,200,87,.85)'; for (const [y, r] of S.hits) g.fillRect(((y + s.Ly / 2) / s.Ly) * w - 0.75, 16 + r * (h - 22), 1.8, 1.8);
  g.fillStyle = '#7e87a2'; g.font = '10px system-ui'; g.textAlign = 'left'; g.fillText(S.hits.length ? `${S.hits.length} electrons on the screen` : 'Electron detector (fire some electrons)', 6, 12);
}

function readouts() {
  const s = S.sim; if (!s) return; $('ds-time').textContent = 't = ' + s.t.toFixed(1);
  const L = s.screenX - s.wallX, want = q.firstFringe(K0, L, S.d), far = q.fringeSpacing(K0, L, S.d), two = MODES[S.mode][0] === 'both';
  const pk = q.screenPeaks(s, 0.3).filter(v => v > 3 && v < 12), got = pk.length ? pk[0] : null;
  const rows = [['Wavelength λ = 2π/k', (2 * Math.PI / K0).toFixed(2)], ['Slit gap d', S.d.toFixed(1)], ['Wall to screen L', L.toFixed(0)]];
  if (two) { rows.push(['First fringe predicted (path difference)', want.toFixed(2)], ['Far-field rule λL/d', far.toFixed(2)], ['First fringe measured', done() && got !== null ? got.toFixed(2) : (done() ? 'none found' : 'still arriving…')]); }
  else rows.push(['Fringes expected', 'none: one slit gives a single hump']);
  rows.push(['Probability left after the wall', pct(q.norm2D(s))]);
  $('ds-ro').innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
  $('ds-cap').textContent = s.t < 2 ? 'One quantum wave travels towards a wall with ' + (two ? 'two slits' : 'one slit') + '.'
    : !done() ? 'The wave spreads out of each slit, and the spreading waves overlap. Where crests meet crests the screen is bright; where crests meet troughs it is dark.'
      : two ? 'Stripes. The wave went through both slits and the two halves interfere. Close one slit and the stripes vanish.' : 'With one slit there is nothing to interfere with, so the screen shows one smooth hump.';
  $('ds-real').textContent = two ? `Interference of single electrons through two slits was measured in 1989 and in many experiments since, and also for atoms and large molecules. Here the stripe spacing from the equations${done() && got !== null ? ` (${got.toFixed(1)})` : ''} follows the path-difference prediction (${want.toFixed(1)}); wider gaps give tighter stripes.` : 'Switch back to both slits to see the stripes return.';
  $('ds-hint').textContent = 'Try changing the gap: a wider gap gives tighter stripes. Then fire single electrons: each one lands in one place, but together they paint the same pattern.';
}

function fireElectrons(n) {
  const s = S.sim; if (!s) return;
  if (!done()) { S.run = true; S.pending += n; return; } // wait until the pattern exists
  for (const y of q.sampleHits(s, n)) S.hits.push([y, Math.random()]); if (S.hits.length > 20000) S.hits.length = 20000;
}

$('ds-play').onclick = () => { S.run = !S.run; $('ds-play').textContent = S.run ? '❚❚ Pause' : '▶ Play'; };
$('ds-restart').onclick = fire;
$('ds-slits').onclick = () => { S.mode = (S.mode + 1) % MODES.length; $('ds-slits').textContent = 'Slits: ' + MODES[S.mode][1]; fire(); };
let timer = 0; $('ds-d').oninput = e => { S.d = +e.target.value; $('ds-dv').textContent = S.d.toFixed(1); clearTimeout(timer); timer = setTimeout(fire, 120); };
$('ds-e1').onclick = () => fireElectrons(50); $('ds-e2').onclick = () => fireElectrons(1000);
$('open-doubleslit').onclick = () => { location.hash = 'doubleslit'; route(); };

function frame() {
  requestAnimationFrame(frame);
  if (document.hidden || $('lab-doubleslit').classList.contains('hidden') || !S.sim) return;
  if (S.run && !done()) q.step2D(S.sim, reduceMotion ? 6 : 4);
  if (done() && S.pending) { const n = S.pending; S.pending = 0; fireElectrons(n); }
  drawView(); drawDots(); readouts();
}
function route() { const on = location.hash === '#doubleslit'; $('lab-doubleslit').classList.toggle('hidden', !on); if (on) requestAnimationFrame(fire); }
addEventListener('hashchange', route); route(); requestAnimationFrame(frame);
window.__ds = { S, fire, fireElectrons };
