import * as bh from './bh.js';

const $ = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const S = { tab: 'rays', preset: 1, b: 3.4, fan: false, dist: 20, zoom: 3.5, src: true, mode: 'stars', rSlide: 500, tick: 0, w: 300, h: 300 };
const FAN = [0.8, 1.4, 2.0, 2.4, 2.8, 3.1, 3.5, 4.0, 4.6, 5.4, 6.5, 7.8];
const cache = new Map();

const mass = () => bh.PRESETS[S.preset].mass;
const rsKm = () => bh.schwarzschildRadiusKm(mass());
function fmtKm(km) {
  if (km < 1e5) return Math.round(km).toLocaleString() + ' km';
  if (km < 7.5e7) return (km / 1e6).toFixed(1) + ' million km';
  const au = km / 1.496e8; return (au < 100 ? au.toFixed(1) : Math.round(au).toLocaleString()) + ' AU';
}
const fmtAng = rad => { const d = rad * 180 / Math.PI; return d >= 0.1 ? d.toFixed(2) + '°' : (rad / bh.ARCSEC).toFixed(2) + '″'; };
function fit(canvas) {
  const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), ctx = canvas.getContext('2d');
  canvas.width = Math.max(1, Math.round(r.width * d)); canvas.height = Math.max(1, Math.round(r.height * d));
  ctx.setTransform(d, 0, 0, d, 0, 0); return { ctx, w: r.width, h: r.height };
}
const table = rows => { $('bh-ro').innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join(''); };
const ray = b => { const k = Math.round(Math.abs(b) * 100) * Math.sign(b); if (!cache.has(k)) cache.set(k, bh.traceRay(k / 100, { R0: 60, dpsi: 0.004 })); return cache.get(k); };

/* ---------- 1. light bending ---------- */
function drawRays() {
  const { ctx: g, w, h } = fit($('bh-rays')), sc = w / 18, cx = w / 2, cy = h / 2;
  const X = x => cx + x * sc, Y = y => cy - y * sc;
  g.clearRect(0, 0, w, h);
  const path = (pts, col, lw, glow) => {
    g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; if (glow) { g.shadowColor = col; g.shadowBlur = glow; }
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); g.restore();
  };
  // capture limit
  g.setLineDash([3, 5]); g.strokeStyle = 'rgba(255,200,87,.35)'; g.lineWidth = 1;
  for (const s of [1, -1]) { g.beginPath(); g.moveTo(0, Y(s * bh.B_CRIT)); g.lineTo(X(-1.8), Y(s * bh.B_CRIT)); g.stroke(); }
  g.setLineDash([]); g.fillStyle = 'rgba(255,200,87,.8)'; g.font = '10px system-ui'; g.textAlign = 'left'; g.fillText('capture limit  b = 2.6 rs', 6, Y(bh.B_CRIT) - 5);
  if (S.fan) for (const sgn of [1, -1]) for (const b of FAN) { const r = ray(sgn * b); path(r.pts, r.captured ? 'rgba(255,106,168,.32)' : 'rgba(110,140,255,.38)', 1.2); }
  // the same ray without gravity
  g.setLineDash([4, 5]); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, Y(S.b)); g.lineTo(w, Y(S.b)); g.stroke(); g.setLineDash([]);
  const r = ray(S.b);
  path(r.pts, r.captured ? '#ff6aa8' : '#ffc857', 2.6, 12);
  // black hole, photon sphere, last stable orbit
  for (const [rad, label, a] of [[3, 'last stable orbit', .22], [1.5, 'photon sphere', .45]]) {
    g.setLineDash([3, 4]); g.strokeStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(cx, cy, rad * sc, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = `rgba(255,255,255,${a + .25})`; g.font = '9.5px system-ui'; g.textAlign = 'center'; g.fillText(label, cx, cy + rad * sc + 11);
  }
  g.save(); g.shadowColor = 'rgba(255,170,60,.8)'; g.shadowBlur = 18; g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, sc, 0, 7); g.fill(); g.restore();
  g.strokeStyle = 'rgba(255,190,90,.7)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, sc, 0, 7); g.stroke();
  g.fillStyle = '#c9cfe3'; g.font = '9.5px system-ui'; g.textAlign = 'center'; g.fillText('horizon', cx, cy + 3);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.textAlign = 'right'; g.fillText('light comes from the left', w - 8, h - 8);

  const km = S.b * rsKm();
  let cap, rows = [['Ray height b', `${S.b.toFixed(2)} rs · ${fmtKm(km)}`], ['Capture limit', '2.60 rs · ' + fmtKm(bh.B_CRIT * rsKm())]];
  if (r.captured) {
    rows.push(['Result', 'swallowed']);
    cap = `This ray is swallowed. It passes inside the capture limit (b below 2.6 rs), so it spirals down to the event horizon and never comes out.`;
  } else {
    const d = bh.deflection(S.b), wk = bh.weakDeflection(S.b);
    rows.push(['Bent by (exact)', fmtAng(d)], ['Weak-field formula 2rs/b', fmtAng(wk)], ['Exact ÷ formula', (d / wk).toFixed(2) + '×']);
    cap = S.b < bh.B_CRIT * 1.08
      ? `Just outside the capture limit: the ray swings round the photon sphere and is bent by ${fmtAng(d)}, more than a quarter turn.`
      : d > 0.5 ? `The ray escapes, bent by ${fmtAng(d)}. The simple formula says ${fmtAng(wk)}; close to the hole the true bend is much bigger.`
        : `The ray escapes, bent by only ${fmtAng(d)}. Far from the hole the simple formula (${fmtAng(wk)}) is almost exact.`;
  }
  table(rows); $('bh-cap').textContent = cap;
  $('bh-real').textContent = 'Starlight grazing the Sun was measured bending 1.75 arcseconds in the 1919 eclipse. These same equations give ' + (bh.deflection(695700 / bh.RS_KM_PER_SOLAR_MASS) / bh.ARCSEC).toFixed(2) + ' arcseconds for the Sun.';
  $('bh-hint').textContent = 'Slide b to move the ray. The dashed white line is where it would go without gravity.';
}

/* ---------- 2. lensed sky ---------- */
let tbl = { r: null, t: null };
const hsh = (a, b, c) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const CELL = 0.045;
function starfield(vx, vy, vz) {
  const lat = Math.asin(Math.max(-1, Math.min(1, vz))), lon = Math.atan2(vy, vx);
  let r = 5, gr = 7, bl = 14;
  const nz = vx * 0.28 + vy * 0.1 + vz * 0.95, band = Math.exp(-(nz * nz) / 0.05) * 0.5;
  r += 38 * band; gr += 30 * band; bl += 62 * band;
  const row = Math.floor((lat + Math.PI / 2) / CELL), latC = (row + 0.5) * CELL - Math.PI / 2, nCols = Math.max(1, Math.floor((2 * Math.PI * Math.cos(latC)) / CELL));
  const col = Math.floor(((lon + Math.PI) / (2 * Math.PI)) * nCols);
  if (hsh(row, col, 1) < 0.4) {
    const la = (row + 0.2 + 0.6 * hsh(row, col, 2)) * CELL - Math.PI / 2, lo = ((col + 0.2 + 0.6 * hsh(row, col, 3)) / nCols) * 2 * Math.PI - Math.PI;
    const dl = lat - la, dn = Math.cos(lat) * (lon - lo), d2 = dl * dl + dn * dn, br = (0.35 + 0.65 * hsh(row, col, 4)) * Math.exp(-d2 / (2 * 0.0065 * 0.0065)), t = hsh(row, col, 5);
    r += 255 * br * (0.8 + 0.2 * t); gr += 255 * br * (0.82 + 0.1 * t); bl += 255 * br * (1 - 0.25 * t);
  }
  if (S.src) { const e = Math.exp(-(1 - vz) / (0.5 * 0.012 * 0.012)); r += 120 * e; gr += 230 * e; bl += 255 * e; }
  return [r, gr, bl];
}
const PAL = [[40, 70, 140], [100, 55, 140], [30, 120, 120], [140, 80, 50], [70, 110, 60], [130, 45, 90]];
function gridfield(beta, vx, vy) {
  const deg = Math.abs(beta) * 180 / Math.PI, idx = Math.floor(deg / 15), frac = (deg % 15) / 15;
  let c = PAL[idx % 6].map(v => v * 0.55);
  const ph = ((Math.atan2(vy, vx) * 180 / Math.PI) + 360) % 30;
  if (frac < 0.05 || frac > 0.95) c = [235, 240, 255]; else if (ph < 1.1 || ph > 28.9) c = c.map(v => v + 70);
  return c;
}
function drawSky() {
  const rObs = S.dist, cv = $('bh-sky'), cssW = cv.getBoundingClientRect().width || 320;
  if (tbl.r !== rObs) tbl = { r: rObs, t: bh.makeSweepTable(rObs) };
  const n = Math.round(Math.max(220, Math.min(380, cssW * Math.min(2, devicePixelRatio || 1))));
  cv.width = n; cv.height = n; const g = cv.getContext('2d'), img = g.createImageData(n, n), d = img.data;
  const sh = bh.shadowAngle(rObs), psiMax = Math.min(1.0, sh * S.zoom), half = n / 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (x + 0.5 - half) / half, dy = (y + 0.5 - half) / half, rho = Math.hypot(dx, dy), i = (y * n + x) * 4;
    const psi = rho * psiMax, sw = tbl.t.sweep(bh.impactFromAngle(psi, rObs)); let c;
    if (sw === null) c = [0, 0, 0];
    else { const beta = Math.PI - sw, sb = Math.sin(beta), phi = Math.atan2(dy, dx), vx = sb * Math.cos(phi), vy = sb * Math.sin(phi); c = S.mode === 'grid' ? gridfield(beta, vx, vy) : starfield(vx, vy, Math.cos(beta)); }
    d[i] = Math.min(255, c[0]); d[i + 1] = Math.min(255, c[1]); d[i + 2] = Math.min(255, c[2]); d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const ring = bh.einsteinRing(rObs), circle = (psi, col, label, up) => {
    const rad = (psi / psiMax) * half; if (rad > half * 1.4) return;
    g.setLineDash([4, 5]); g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.arc(half, half, rad, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = col; g.font = `${Math.round(n / 34)}px system-ui`; g.textAlign = 'center'; const yy = half + (up ? -rad - 5 : rad + n / 30); if (yy > 12 && yy < n - 4) g.fillText(label, half, yy);
  };
  circle(sh, 'rgba(255,200,87,.8)', 'shadow edge', false);
  if (ring) circle(ring.psi, 'rgba(120,230,255,.8)', 'Einstein ring', true);
  const km = rObs * rsKm(), rows = [
    ['Your distance', `${rObs} rs · ${fmtKm(km)}`],
    ['Shadow radius (angle)', fmtAng(sh)],
    ['Einstein ring (angle)', ring ? fmtAng(ring.psi) : '—'],
    ['Zoom', S.zoom.toFixed(1) + '× the shadow'],
  ];
  table(rows);
  $('bh-cap').textContent = 'The black disc is the shadow: rays that fall in. Around it, the sky is bent and repeated. The star straight behind the hole is stretched into the ring.';
  const p = bh.PRESETS[S.preset];
  $('bh-real').textContent = p.distanceKm
    ? `Seen from Earth (${p.distanceText}), the shadow of ${p.name.split(' · ')[0]} is ${bh.shadowDiameterMicroarcsec(p.mass, p.distanceKm).toFixed(1)} microarcseconds across by these equations. The Event Horizon Telescope measured a ring about ${p.id === 'sgra' ? '52' : '42'} microarcseconds across.`
    : `A black hole of 10 Suns has an event horizon ${fmtKm(2 * rsKm())} across, but there is none close enough to image its shadow.`;
  $('bh-hint').textContent = 'Move closer to see a bigger shadow and more repeats of the sky. "Show: grid" shows how the sky is stretched.';
}

/* ---------- 3. time ---------- */
const rOfSlide = v => 1.002 + 19 * Math.pow(v / 1000, 2.2);
function drawTime() {
  const { ctx: g, w, h } = fit($('bh-time')), r = rOfSlide(S.rSlide), rate = bh.timeRate(r), t = S.tick;
  g.clearRect(0, 0, w, h);
  const R = Math.min(w * 0.19, h * 0.2), cy = h * 0.27;
  const clock = (cx, title, speed, col, sub) => {
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * Math.PI; g.beginPath(); g.moveTo(cx + Math.sin(a) * R * 0.88, cy - Math.cos(a) * R * 0.88); g.lineTo(cx + Math.sin(a) * R * 0.97, cy - Math.cos(a) * R * 0.97); g.stroke(); }
    const a = ((t * speed) / 12) * 2 * Math.PI; g.save(); g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 8; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * R * 0.78, cy - Math.cos(a) * R * 0.78); g.stroke(); g.restore();
    g.fillStyle = '#e8ebf7'; g.font = 'bold 12px system-ui'; g.textAlign = 'center'; g.fillText(title, cx, cy + R + 18); g.fillStyle = '#98a0b5'; g.font = '11px system-ui'; g.fillText(sub, cx, cy + R + 33);
  };
  clock(w * 0.27, 'Far away', 1, '#6e8cff', 'normal speed');
  clock(w * 0.73, `At r = ${r.toFixed(2)} rs`, rate, '#ffc857', (rate * 100).toFixed(1) + '% speed');
  const x0 = 40, x1 = w - 12, y0 = h * 0.6, y1 = h - 38, rMax = 12;
  const X = rr => x0 + ((rr - 1) / (rMax - 1)) * (x1 - x0), Y = v => y1 - v * (y1 - y0);
  g.strokeStyle = 'rgba(255,255,255,.08)'; g.fillStyle = '#7e87a2'; g.font = '10px system-ui'; g.textAlign = 'right';
  for (const v of [0, 0.5, 1]) { g.beginPath(); g.moveTo(x0, Y(v)); g.lineTo(x1, Y(v)); g.stroke(); g.fillText(Math.round(v * 100) + '%', x0 - 4, Y(v) + 3); }
  g.textAlign = 'left'; g.fillText('horizon', x0, y1 + 13); g.fillText('photon sphere', X(1.5) + 3, y1 + 26); g.fillText('last stable orbit', X(3) + 3, y1 + 13);
  g.textAlign = 'center'; g.fillText('10 rs', X(10), y1 + 13);
  g.setLineDash([3, 4]); for (const rr of [1.5, 3]) { g.beginPath(); g.moveTo(X(rr), y0); g.lineTo(X(rr), y1); g.stroke(); } g.setLineDash([]);
  g.strokeStyle = '#ff6aa8'; g.lineWidth = 2; g.beginPath();
  for (let i = 0; i <= 200; i++) { const rr = 1 + ((rMax - 1) * i) / 200, v = bh.timeRate(rr); i ? g.lineTo(X(rr), Y(v)) : g.moveTo(X(rr), Y(v)); } g.stroke();
  const mr = Math.min(r, rMax); g.save(); g.fillStyle = '#ffc857'; g.shadowColor = '#ffc857'; g.shadowBlur = 12; g.beginPath(); g.arc(X(mr), Y(rate), 5, 0, 7); g.fill(); g.restore();
  const z = bh.redshift(r);
  table([['Distance from centre', `${r.toFixed(2)} rs · ${fmtKm(r * rsKm())}`], ['Clock speed', (rate * 100).toFixed(2) + '% of a far-away clock'], ['1 hour here is', (1 / rate).toFixed(2) + ' hours far away'], ['Light leaving is stretched', (1 + z).toFixed(2) + '× (redshift z = ' + z.toFixed(2) + ')']]);
  $('bh-cap').textContent = rate > 0.97 ? 'Far from the hole, clocks run almost normally.' : rate > 0.5 ? `Gravity slows the clock here to ${(rate * 100).toFixed(0)}% of normal.` : rate > 0.1 ? `Deep in the well: one hour here is ${(1 / rate).toFixed(1)} hours for someone far away.` : `Almost at the horizon: the clock is nearly frozen, ${(1 / rate).toFixed(0)} hours pass far away for each hour here.`;
  $('bh-real').textContent = `GPS satellites orbit where gravity is weaker, so their clocks gain ${bh.clockDifferencePerDay(5.9722e24, 6.371e6, 2.6571e7).toFixed(1)} microseconds a day on clocks on the ground. GPS has to correct for this to stay accurate. Measured and predicted agree.`;
  $('bh-hint').textContent = 'The yellow clock is held at rest at the distance you choose. A falling clock feels no such slow-down.';
}

/* ---------- plumbing ---------- */
function render() {
  const rs = rsKm(); $('bh-rs').textContent = 'rs = ' + fmtKm(rs);
  if (S.tab === 'rays') drawRays(); else if (S.tab === 'sky') drawSky(); else drawTime();
}
function setTab(t) {
  S.tab = t;
  for (const [id, k] of [['bh-t-rays', 'rays'], ['bh-t-sky', 'sky'], ['bh-t-time', 'time']]) $(id).setAttribute('aria-selected', String(k === t));
  $('bh-rays').classList.toggle('hidden', t !== 'rays'); $('bh-sky').classList.toggle('hidden', t !== 'sky'); $('bh-time').classList.toggle('hidden', t !== 'time');
  $('bh-c-rays').classList.toggle('hidden', t !== 'rays'); $('bh-c-sky').classList.toggle('hidden', t !== 'sky'); $('bh-c-time').classList.toggle('hidden', t !== 'time');
  $('bh-title').textContent = { rays: 'LIGHT BENDING', sky: 'THE LENSED SKY', time: 'TIME NEAR A BLACK HOLE' }[t];
  requestAnimationFrame(render);
}
let pending = false; const later = () => { if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; render(); }); } };

const sel = $('bh-mass'); bh.PRESETS.forEach((p, i) => { const o = document.createElement('option'); o.value = i; o.textContent = p.name; sel.append(o); }); sel.value = S.preset;
sel.onchange = () => { S.preset = +sel.value; later(); };
$('bh-t-rays').onclick = () => setTab('rays'); $('bh-t-sky').onclick = () => setTab('sky'); $('bh-t-time').onclick = () => setTab('time');
$('bh-b').oninput = e => { S.b = +e.target.value; $('bh-bv').textContent = S.b.toFixed(2); later(); };
$('bh-fan').onclick = () => { S.fan = !S.fan; $('bh-fan').setAttribute('aria-pressed', String(S.fan)); $('bh-fan').textContent = S.fan ? 'Hide the many rays' : 'Show many rays'; later(); };
$('bh-dist').oninput = e => { S.dist = +e.target.value; $('bh-distv').textContent = S.dist; later(); };
$('bh-zoom').oninput = e => { S.zoom = +e.target.value; $('bh-zoomv').textContent = S.zoom.toFixed(1) + '×'; later(); };
$('bh-mode').onclick = () => { S.mode = S.mode === 'stars' ? 'grid' : 'stars'; $('bh-mode').textContent = 'Show: ' + S.mode; later(); };
$('bh-src').onclick = () => { S.src = !S.src; $('bh-src').setAttribute('aria-pressed', String(S.src)); $('bh-src').textContent = 'Star behind: ' + (S.src ? 'on' : 'off'); later(); };
$('bh-r').oninput = e => { S.rSlide = +e.target.value; $('bh-rv').textContent = rOfSlide(S.rSlide).toFixed(2); };
const setR = r => { S.rSlide = Math.round(1000 * Math.pow((r - 1.002) / 19, 1 / 2.2)); $('bh-r').value = S.rSlide; $('bh-rv').textContent = rOfSlide(S.rSlide).toFixed(2); };
$('bh-r15').onclick = () => setR(1.5); $('bh-r3').onclick = () => setR(3); $('bh-r101').onclick = () => setR(1.01);
$('bh-rv').textContent = rOfSlide(S.rSlide).toFixed(2);
$('open-bh').onclick = () => { location.hash = 'blackhole'; route(); };

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || $('lab-bh').classList.contains('hidden') || S.tab !== 'time') return;
  S.tick += (reduceMotion ? 0 : Math.min(0.05, (now - last) / 1000)); last = now; drawTime();
}
function route() {
  const on = location.hash === '#blackhole'; $('lab-bh').classList.toggle('hidden', !on);
  if (on) requestAnimationFrame(render);
}
addEventListener('hashchange', route); addEventListener('resize', () => { if (location.hash === '#blackhole') later(); });
route(); requestAnimationFrame(frame);
window.__bh = { S, render, setTab };
