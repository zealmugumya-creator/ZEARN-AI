/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Holographic 3D human figure for the ZEARN orb: a real 3D point cloud (sampled from a body model),
 * rotated and perspective-projected on a plain 2D canvas. No libraries, no downloads, works in the floating window.
 */
export const STATE_COLORS = Object.freeze({
  off: [120, 135, 160], idle: [64, 200, 255], listening: [90, 225, 255], speaking: [140, 235, 255],
  thinking: [110, 160, 255], working: [62, 220, 140], approval: [245, 184, 75], error: [255, 107, 107],
});
export const colorFor = (state) => STATE_COLORS[state] || STATE_COLORS.idle;

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const lerp = (a, b, t) => a + (b - a) * t;

/** Torso outline: [height, half-width, half-depth]. */
const TORSO = [[1.42, .15, .08], [1.36, .19, .09], [1.27, .18, .105], [1.12, .13, .08], [1.0, .145, .09], [0.9, .17, .10]];
const profile = (y) => {
  for (let i = 0; i < TORSO.length - 1; i++) {
    const [y0, w0, d0] = TORSO[i], [y1, w1, d1] = TORSO[i + 1];
    if (y <= y0 && y >= y1) { const t = (y0 - y) / (y0 - y1); return [lerp(w0, w1, t), lerp(d0, d1, t)]; }
  }
  return [.15, .09];
};

/** Build the figure: array of {x,y,z,part}. Height is about 1.8 units, feet at y = 0, centred on x/z. */
export function buildFigure({ seed = 7, density = 1 } = {}) {
  const r = rng(seed), pts = [];
  const add = (x, y, z, part) => pts.push({ x, y, z, part });
  const ellipsoid = (cx, cy, cz, rx, ry, rz, n, part) => {
    for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); add(cx + rx * s * Math.cos(a), cy + ry * u, cz + rz * s * Math.sin(a), part); }
  };
  const capsule = (p, q, r0, r1, n, part) => {
    for (let i = 0; i < n; i++) {
      const t = r(), a = r() * Math.PI * 2, rad = lerp(r0, r1, t);
      const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], len = Math.hypot(dx, dy, dz) || 1;
      // any perpendicular pair to the limb axis
      const ax = [dx / len, dy / len, dz / len], h = Math.abs(ax[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
      const u = [ax[1] * h[2] - ax[2] * h[1], ax[2] * h[0] - ax[0] * h[2], ax[0] * h[1] - ax[1] * h[0]], ul = Math.hypot(...u) || 1;
      const v = [ax[1] * u[2] / ul - ax[2] * u[1] / ul, ax[2] * u[0] / ul - ax[0] * u[2] / ul, ax[0] * u[1] / ul - ax[1] * u[0] / ul];
      const c = Math.cos(a) * rad, s = Math.sin(a) * rad;
      add(p[0] + dx * t + (u[0] / ul) * c + v[0] * s, p[1] + dy * t + (u[1] / ul) * c + v[1] * s, p[2] + dz * t + (u[2] / ul) * c + v[2] * s, part);
    }
  };
  const k = (n) => Math.round(n * density);
  ellipsoid(0, 1.65, .01, .095, .12, .105, k(260), 'head');
  capsule([0, 1.53, 0], [0, 1.42, 0], .042, .05, k(40), 'neck');
  for (let i = 0; i < k(620); i++) { const y = lerp(1.42, .9, r()), [w, d] = profile(y), a = r() * Math.PI * 2; add(w * Math.cos(a), y, d * Math.sin(a) * 1.0 + (Math.sin(a) > 0 && y > 1.2 && y < 1.34 ? .015 : 0), 'torso'); }
  for (const s of [-1, 1]) {
    const arm = s < 0 ? 'armL' : 'armR';
    capsule([s * .2, 1.385, 0], [s * .27, 1.13, 0], .05, .037, k(110), arm);
    capsule([s * .27, 1.13, 0], [s * .3, .89, .03], .037, .028, k(90), arm);
    ellipsoid(s * .305, .84, .035, .03, .06, .02, k(30), arm);
    capsule([s * .085, .93, 0], [s * .095, .49, .01], .085, .058, k(190), 'leg');
    capsule([s * .095, .49, .01], [s * .09, .09, 0], .058, .037, k(150), 'leg');
    ellipsoid(s * .09, .035, .06, .035, .03, .09, k(40), 'leg');
  }
  return pts;
}

/** Rotate about Y, then perspective-project into a w x h canvas. Returns {sx, sy, depth, scale}. */
export function project(p, { yaw = 0, w = 300, h = 480, camZ = 3.4, height = 1.8, margin = 0.1 } = {}) {
  const c = Math.cos(yaw), s = Math.sin(yaw), x = p.x * c + p.z * s, z = -p.x * s + p.z * c, f = camZ / (camZ - z);
  const px = (h * (1 - margin * 2)) / height;
  return { sx: w / 2 + x * f * px, sy: h * (1 - margin) - p.y * f * px, depth: z, scale: f };
}

/** Animate the figure on a canvas. Works when the canvas moves into another window (Picture-in-Picture). */
export function createHologram(canvas, { getState = () => 'idle', reducedMotion = false, now = () => performance.now() } = {}) {
  const figure = buildFigure({ density: 2.4 });
  let token = 0, last = 0, running = false, watchdog = 0;
  const ownerWin = () => canvas.ownerDocument?.defaultView || window;

  function draw(t) {
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const w = canvas.width, h = canvas.height, state = getState(), [cr, cg, cb] = colorFor(state);
    const sec = t / 1000, calm = reducedMotion ? 0 : 1;
    ctx.clearRect(0, 0, w, h);
    const yaw = Math.sin(sec * .45) * .7 * calm + (state === 'thinking' ? sec * 1.2 * calm : 0);
    const breathe = 1 + Math.sin(sec * 1.6) * .008 * calm, swing = Math.sin(sec * .9) * .07 * calm;
    const sweep = ((sec * (state === 'thinking' || state === 'working' ? .9 : .35)) % 1.4) * 1.5 - .05;
    const talk = state === 'speaking' ? Math.sin(sec * 14) * .006 : 0;
    // platform rings
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const rr = (.3 + i * .16) * h * .34, pulse = .5 + .5 * Math.sin(sec * 1.4 - i);
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${.25 + .35 * pulse * (1 - i * .25)})`;
      ctx.beginPath(); ctx.ellipse(w / 2, h * .9, rr, rr * .22, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.setLineDash([6, 10]); ctx.lineDashOffset = -sec * 18 * calm; ctx.strokeStyle = `rgba(${cr},${cg},${cb},.6)`;
    ctx.beginPath(); ctx.ellipse(w / 2, h * .9, h * .26, h * .26 * .22, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    // body points, far to near so near points sit on top
    const proj = figure.map((p) => {
      let { x, y, z } = p;
      if (p.part === 'armL' || p.part === 'armR') { const a = (p.part === 'armL' ? 1 : -1) * swing, dy = y - 1.385, cs = Math.cos(a), sn = Math.sin(a); y = 1.385 + dy * cs - z * sn; z = dy * sn + z * cs; }
      if (p.part === 'torso') { x *= breathe; z *= breathe; }
      if (p.part === 'head') y += talk;
      return { q: project({ x, y, z }, { yaw, w, h }), y };
    }).sort((a, b) => a.q.depth - b.q.depth);
    ctx.globalCompositeOperation = 'lighter';
    for (const { q, y } of proj) {
      const near = (q.depth + .35) / .7, band = Math.max(0, 1 - Math.abs(y - sweep) * 14);
      const a = Math.min(1, .16 + .42 * near + band * .5);
      const mix = band * .55, r = Math.round(lerp(cr, 255, mix)), g = Math.round(lerp(cg, 255, mix)), b = Math.round(lerp(cb, 255, mix));
      ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
      const s = (.9 + near * .8 + band * .6) * (w / 380) * 1.6;
      ctx.fillRect(q.sx - s / 2, q.sy - s / 2, s, s);
    }
    ctx.globalCompositeOperation = 'source-over';
    // soft glow behind the body
    const g = ctx.createRadialGradient(w / 2, h * .5, 10, w / 2, h * .5, h * .5);
    g.addColorStop(0, `rgba(${cr},${cg},${cb},.10)`); g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
  }

  function schedule() {
    const my = ++token, win = ownerWin();
    win.requestAnimationFrame(() => { if (my !== token || !running) return; last = now(); draw(last); schedule(); });
  }
  function start() {
    if (running) return; running = true; schedule();
    // if the window that owns the canvas changes or goes quiet, restart the loop in the current owner
    watchdog = setInterval(() => { if (running && now() - last > 600) schedule(); }, 400);
  }
  function stop() { running = false; token++; clearInterval(watchdog); }
  draw(0);
  return { start, stop, draw, get running() { return running; } };
}
