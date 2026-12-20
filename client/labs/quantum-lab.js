import * as q from './quantum.js';

const $ = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STATES = [
  { name: 'Ground state (n = 0)', make: () => x => [q.oscillatorState(0)(x), 0], n: 0 },
  { name: 'Excited state n = 1', make: () => x => [q.oscillatorState(1)(x), 0], n: 1 },
  { name: 'Excited state n = 2', make: () => x => [q.oscillatorState(2)(x), 0], n: 2 },
  { name: 'Excited state n = 3', make: () => x => [q.oscillatorState(3)(x), 0], n: 3 },
  { name: 'Pushed aside, then released (moving ball)', make: () => q.coherentState(3), n: null },
  { name: 'Mix of n = 0 and n = 1', make: () => x => [(q.oscillatorState(0)(x) + q.oscillatorState(1)(x)) / Math.SQRT2, 0], n: null },
];
const S = { tab: 'tun', E: 1, V0: 2, a: 1.5, state: 4, show: 'phase', run: true, spd: 3, sim: null, tEnd: 0, packet: null };
const SHOWS = [['phase', 'colour = phase'], ['wave', 'wave (real, imaginary)'], ['prob', 'probability only']];
const pct = v => (100 * v).toFixed(1) + '%';

function fit(c) { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d'); c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d)); g.setTransform(d, 0, 0, d, 0, 0); return { g, w: r.width, h: r.height }; }

/* ---------- experiments ---------- */
function fire() {
  S.sim = null;
  if (S.tab === 'tun') {
    const k0 = Math.sqrt(2 * S.E), s = q.createSim({ V: q.barrier(S.V0, S.a) });
    q.setWave(s, q.gaussian(-12, k0, 1.5)); S.sim = s; S.packet = q.packetTransmission(s, S.V0, S.a); S.tEnd = 22 / k0 + 0.5; S.k0 = k0; // stop while both packets are still clear of the absorbing edges
  } else {
    const s = q.createSim({ V: q.oscillatorPotential, absorb: false }); q.setWave(s, STATES[S.state].make()); S.sim = s; S.tEnd = Infinity;
  }
  S.run = true; $('q-play').textContent = '❚❚ Pause';
}

/* ---------- drawing ---------- */
function drawView() {
  const { g, w, h } = fit($('q-view')), s = S.sim; if (!s) return;
  const tun = S.tab === 'tun', xr = tun ? 18 : 6, eMax = tun ? Math.max(3, Math.max(S.V0, S.E) * 1.4 + 0.8) : 6, amp = tun ? eMax * 1.2 : 3.2;
  const X = x => w / 2 + (x / xr) * (w / 2 - 6), Y = e => h - 22 - (e / eMax) * (h - 34);
  g.clearRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; g.fillStyle = '#7e87a2'; g.font = '10px system-ui'; g.textAlign = 'left';
  for (let e = 0; e <= eMax; e += eMax > 5 && tun ? 2 : 1) { g.beginPath(); g.moveTo(26, Y(e)); g.lineTo(w, Y(e)); g.stroke(); g.fillText(String(e), 4, Y(e) + 3); }
  g.save(); g.translate(0, 0);
  // potential
  g.beginPath(); g.moveTo(X(-xr), Y(0));
  for (let i = 0; i < s.N; i++) if (Math.abs(s.x[i]) <= xr) g.lineTo(X(s.x[i]), Y(Math.min(s.V[i], eMax)));
  g.lineTo(X(xr), Y(0)); g.closePath(); g.fillStyle = 'rgba(139,123,255,.22)'; g.fill(); g.strokeStyle = 'rgba(167,139,250,.9)'; g.lineWidth = 1.6; g.stroke(); g.restore();
  // levels / energy line
  if (tun) { g.setLineDash([5, 5]); g.strokeStyle = 'rgba(255,200,87,.7)'; g.beginPath(); g.moveTo(26, Y(S.E)); g.lineTo(w, Y(S.E)); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(255,200,87,.9)'; g.textAlign = 'right'; g.fillText('particle energy', w - 4, Y(S.E) - 4); }
  else { g.setLineDash([2, 5]); g.strokeStyle = 'rgba(255,200,87,.35)'; for (let n = 0; n < 6; n++) { g.beginPath(); g.moveTo(26, Y(n + .5)); g.lineTo(w, Y(n + .5)); g.stroke(); } g.setLineDash([]); g.fillStyle = 'rgba(255,200,87,.7)'; g.textAlign = 'right'; g.fillText('energy levels n + ½', w - 4, Y(0.5) - 4); }
  // wave, drawn on a baseline at the particle's energy
  const base = tun ? S.E : Math.min(Math.max(q.energy(s), 0.3), eMax - 1.5), y0 = Y(base);
  const idx = []; for (let i = 0; i < s.N; i++) if (Math.abs(s.x[i]) <= xr) idx.push(i);
  if (S.show === 'wave') {
    for (const [arr, col] of [[s.re, '#6e8cff'], [s.im, '#ff6aa8']]) {
      const sc = (tun ? 6 : 2.2) * (h - 34) / eMax * 0.9; g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath();
      idx.forEach((i, j) => { const px = X(s.x[i]), py = y0 - arr[i] * sc; j ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke();
    }
  }
  if (S.show !== 'prob' && S.show !== 'wave') {
    const bw = Math.max(1.2, (w / idx.length) * 1.6);
    for (const i of idx) {
      const d = q.density(s, i), hh = d * amp * (h - 34) / eMax; if (hh < 0.4) continue;
      const ph = (Math.atan2(s.im[i], s.re[i]) * 180) / Math.PI + 180; g.fillStyle = `hsl(${ph},85%,62%)`; g.fillRect(X(s.x[i]) - bw / 2, y0 - hh, bw, hh);
    }
  }
  g.beginPath(); idx.forEach((i, j) => { const px = X(s.x[i]), py = y0 - q.density(s, i) * amp * (h - 34) / eMax; j ? g.lineTo(px, py) : g.moveTo(px, py); });
  g.strokeStyle = S.show === 'wave' ? 'rgba(255,255,255,.25)' : '#fff'; g.lineWidth = S.show === 'prob' ? 2 : 1.3; g.stroke();
  if (S.show === 'prob') { g.lineTo(X(xr), y0); g.lineTo(X(-xr), y0); g.closePath(); g.fillStyle = 'rgba(255,200,87,.35)'; g.fill(); }
}

/* ---------- readouts ---------- */
function readouts() {
  const s = S.sim; if (!s) return; $('q-time').textContent = 't = ' + s.t.toFixed(1);
  if (S.tab === 'tun') {
    const a = S.a, left = q.probability(s, -30, -a / 2 - 0.5), inside = q.probability(s, -a / 2 - 0.5, a / 2 + 0.5), right = q.probability(s, a / 2 + 0.5, 30), done = s.t >= S.tEnd;
    const T0 = q.transmission(S.k0, S.V0, S.a);
    $('q-ro').innerHTML = [
      ['Bounced back (left side)', pct(left)], ['In or at the barrier', pct(inside)], ['Got through (right side)', pct(right)],
      ['Predicted for this packet', pct(S.packet)], ['Predicted for one exact energy', pct(T0)],
      ['A ball with this energy', S.E > S.V0 ? 'would pass' : 'would never pass'],
    ].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
    const classical = S.E > S.V0;
    $('q-cap').textContent = s.t < 6 && right < 0.003 && left < 0.5 ? `A quantum wave with energy ${S.E.toFixed(1)} moves towards a barrier of height ${S.V0.toFixed(1)}. ${classical ? 'A ball with this energy could climb over it.' : 'A ball with this energy could never get over it.'}`
      : done ? `${pct(right)} of the wave went through and ${pct(left)} bounced back. ${classical ? 'Even with enough energy to get over, some of it is reflected.' : 'A ball would have been reflected every time. The wave leaks through.'}`
      : `The wave meets the barrier. So far ${pct(right)} is on the far side.`;
    $('q-real').textContent = `The exact transmission formula for a rectangular barrier, averaged over this packet's spread of energies, says ${pct(S.packet)}. The simulation measures ${pct(right)}${done ? ' once the packet has passed' : ' so far'}. Tunnelling is how the Sun's hydrogen fuses and how flash memory and scanning tunnelling microscopes work.`;
    $('q-hint').textContent = 'Lower the energy or widen the barrier and the transmitted part shrinks, but never quite to zero. A single energy and a packet give different answers, because a packet is a mixture of energies.';
  } else {
    const st = STATES[S.state], E = q.energy(s), mx = q.meanX(s), sd = q.stdX(s) * q.stdK(s);
    $('q-ro').innerHTML = [['Average position ⟨x⟩', mx.toFixed(2)], ['Average energy ⟨E⟩', E.toFixed(3)], ['Allowed energies', '0.5, 1.5, 2.5, 3.5, …'], ['Uncertainty σx·σp', sd.toFixed(3) + ' (never below 0.5)'], ['Total probability', q.norm(s).toFixed(4)]].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
    $('q-cap').textContent = st.n !== null ? 'A stationary state: the probability does not change at all. Only the phase (the colour) turns, at a speed set by its energy.'
      : S.state === 4 ? 'A packet pushed aside swings back and forth like a ball on a spring, and its shape never changes. This is the closest a quantum particle gets to classical motion.'
        : 'Two energy levels added together: the probability sloshes from side to side, at a rate set by the gap between the levels.';
    $('q-real').textContent = 'The energies come out in steps of exactly 1 (0.5, 1.5, 2.5, …) and the lowest is 0.5, not 0: the particle can never be perfectly still. The solver reproduces both to 3 decimal places. Molecular vibrations and light in a cavity follow this same pattern.';
    $('q-hint').textContent = 'Try the stationary states, then the mix of n = 0 and 1: the mix is the only one that moves.';
  }
}

/* ---------- plumbing ---------- */
function setTab(t) {
  S.tab = t; $('q-t-tun').setAttribute('aria-selected', String(t === 'tun')); $('q-t-osc').setAttribute('aria-selected', String(t === 'osc'));
  $('q-c-tun').classList.toggle('hidden', t !== 'tun'); $('q-c-osc').classList.toggle('hidden', t !== 'osc');
  $('q-title').textContent = t === 'tun' ? 'TUNNELLING' : 'THE QUANTUM SPRING'; $('q-restart').textContent = t === 'tun' ? 'Fire again' : 'Restart';
  $('q-legend').innerHTML = '<span><i class="sw5"></i>Potential (what pushes on the particle)</span><span><i style="background:#ffc857"></i>Energy</span><span>Height = probability</span>';
  fire();
}
const sel = $('q-state'); STATES.forEach((st, i) => { const o = document.createElement('option'); o.value = i; o.textContent = st.name; sel.append(o); }); sel.value = S.state;
sel.onchange = () => { S.state = +sel.value; fire(); };
$('q-t-tun').onclick = () => setTab('tun'); $('q-t-osc').onclick = () => setTab('osc');
$('q-play').onclick = () => { S.run = !S.run; $('q-play').textContent = S.run ? '❚❚ Pause' : '▶ Play'; };
$('q-restart').onclick = fire;
$('q-show').onclick = () => { const i = (SHOWS.findIndex(s => s[0] === S.show) + 1) % SHOWS.length; S.show = SHOWS[i][0]; $('q-show').textContent = 'Show: ' + SHOWS[i][1]; };
let timer = 0; const refire = () => { clearTimeout(timer); timer = setTimeout(fire, 120); };
$('q-E').oninput = e => { S.E = +e.target.value; $('q-Ev').textContent = S.E.toFixed(1); refire(); };
$('q-V').oninput = e => { S.V0 = +e.target.value; $('q-Vv').textContent = S.V0.toFixed(1); refire(); };
$('q-a').oninput = e => { S.a = +e.target.value; $('q-av').textContent = S.a.toFixed(1); refire(); };
$('q-spd').oninput = e => { S.spd = +e.target.value; $('q-spdv').textContent = S.spd; };
$('open-quantum').onclick = () => { location.hash = 'quantum'; route(); };

function frame() {
  requestAnimationFrame(frame);
  if (document.hidden || $('lab-quantum').classList.contains('hidden') || !S.sim) return;
  if (S.run && S.sim.t < S.tEnd) q.step(S.sim, reduceMotion ? 1 : S.spd);
  drawView(); readouts();
}
function route() { const on = location.hash === '#quantum'; $('lab-quantum').classList.toggle('hidden', !on); if (on) requestAnimationFrame(() => setTab(S.tab)); }
addEventListener('hashchange', route); route(); requestAnimationFrame(frame);
window.__q = { S, fire, setTab };
