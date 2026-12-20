import { createNet, forward, trainStep, loss, gradients, correctCount, predictions, XOR_X, XOR_Y, LESSON_SEED } from './nn.js';

const $ = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = { bg: '#10131c', blue: [110, 140, 255], pink: [255, 106, 168], amber: [255, 200, 87], node: [60, 68, 92] };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const pct = p => (p * 100).toFixed(1) + '%';

/* ---------- state ---------- */
const S = {
  mode: 'learn', step: 0, net: null, input: [1, 0], lr: 1, hidden: 2, seed: LESSON_SEED,
  training: false, target: null, perFrame: 12, hist: [], pulses: [], lastAmbient: 0, auto: null, speak: false,
  show: { hidden: true, edges: 'all', weights: false, values: false, grad: false, bulbTarget: false, focusEdge: null, chips: true },
  firstUpdate: null,
};

/* ---------- lesson ---------- */
const LESSON = [
  { cap: () => 'A neural network turns inputs into a prediction.', lines: [2], show: { hidden: true, edges: 'all' }, ambient: true },
  { cap: () => 'Two switches control one light. Try them.', lines: [2, 3], show: { hidden: false, edges: 'none', bulbTarget: true } },
  { cap: () => 'The light should be ON when exactly one switch is on. This is called XOR, the exclusive OR problem.', lines: [3], show: { hidden: false, edges: 'none', bulbTarget: true } },
  { cap: () => 'To learn it, the network needs two neurons in the hidden layer.', lines: [5, 6], show: { hidden: true, edges: 'none' } },
  { cap: () => { const w = S.net.W[0][0]; return `Each connection has a number called a weight. This one is ${w.toFixed(2)}.`; }, lines: [5], show: { hidden: true, edges: 'all', weights: true, focusEdge: ['in', 0, 0] } },
  { cap: () => 'We pass our inputs into the hidden layer. Each hidden neuron adds up what it receives.', lines: [10], show: { hidden: true, edges: 'all', weights: true, values: true }, emit: true, input: [1, 0] },
  { cap: () => 'Then the hidden layer feeds the output. It predicts ' + pct(forward(S.net, S.input).p) + ' ON. The target is ON, so it is wrong.', lines: [11], show: { hidden: true, edges: 'all', weights: true, values: true }, emit: true, input: [1, 0] },
  { cap: () => 'How wrong? That is the loss. For every weight we ask: if I nudge it, does the loss go up or down?', lines: [12, 13], show: { hidden: true, edges: 'all', weights: false, values: true, grad: true }, input: [1, 0] },
  { cap: () => S.firstUpdate ? `First update: the weights move a little. The prediction goes from ${pct(S.firstUpdate.before)} to ${pct(S.firstUpdate.after)}.` : 'First update.', lines: [14, 15], show: { hidden: true, edges: 'all', weights: true, values: true }, emit: true, input: [1, 0] },
  { cap: () => `Now repeat that ${S.target || 5000} times. Step ${S.net.step}, loss ${loss(S.net).toFixed(3)}.`, lines: [9, 10, 11, 12, 13, 14, 15], show: { hidden: true, edges: 'all', weights: false, values: false }, train: 5000, ambient: true },
  { cap: () => correctCount(S.net) === 4 ? 'All four switch combinations are right. We simply gave the network examples and let it adjust itself.' : 'Training finished.', lines: [16], show: { hidden: true, edges: 'all', weights: false, values: true }, ambient: true },
];

function codeLines() {
  const lr = S.lr === 1 ? '' : S.lr + '*';
  return [
    'import numpy as np',
    'X=np.array([[0,0],[0,1],[1,0],[1,1]])',
    'y=np.array([[0],[1],[1],[0]])',
    'rng=np.random.default_rng(32)',
    `W=rng.normal(size=(2,${S.net ? S.net.H : S.hidden}))`,
    `V=rng.normal(size=(${S.net ? S.net.H : S.hidden},1))`,
    'b=c=0.',
    'def sig(x): return 1/(1+np.exp(-x))',
    'for _ in range(5000):',
    '    h=sig(X@W+b)',
    '    p=sig(h@V+c)',
    '    d=(p-y)/4',
    '    g=(d@V.T)*h*(1-h)',
    `    V,c=V-${lr}h.T@d, c-${lr}d.sum()`,
    `    W,b=W-${lr}X.T@g, b-${lr}g.sum(0)`,
    'print(sig(sig(X@W+b)@V+c).round(3))',
  ];
}
function paintCode(hl = []) {
  const el = $('code'); el.textContent = '';
  codeLines().forEach((t, i) => {
    const d = document.createElement('div'); d.className = 'ln' + (hl.includes(i + 1) ? ' hl' : '');
    const n = document.createElement('i'); n.textContent = i + 1;
    const c = document.createElement('code'); c.textContent = t;
    d.append(n, c); el.append(d);
  });
}

/* ---------- geometry ---------- */
const cv = $('net'), g = cv.getContext('2d');
let W = 300, Hh = 260, dpr = 1;
function fit(canvas, ctx, hFallback) {
  const r = canvas.getBoundingClientRect();
  const d = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(r.width * d)); canvas.height = Math.max(1, Math.round((r.height || hFallback) * d));
  ctx.setTransform(d, 0, 0, d, 0, 0);
  return { w: r.width, h: r.height || hFallback, d };
}
function layout() {
  const H = S.net.H, top = 42, bot = Hh - 26, mid = (top + bot) / 2;
  const col = (n, x) => Array.from({ length: n }, (_, i) => ({ x, y: n === 1 ? mid : top + (bot - top) * (i / (n - 1)) * (n <= 2 ? 0.62 : 1) + (n <= 2 ? (bot - top) * 0.19 : 0) }));
  return { inp: col(2, W * 0.1), hid: col(H, W * 0.42), out: col(1, W * 0.7)[0], bulb: { x: W * 0.9, y: mid }, r: Math.max(8, Math.min(W, Hh) * 0.04) };
}
function edgeEndpoints(L, kind, i, j) { return kind === 'in' ? [L.inp[i], L.hid[j]] : [L.hid[i], L.out]; }

/* ---------- pulses ---------- */
function emitForward(strength = 1) {
  const L = layout(), now = performance.now(), { h } = forward(S.net, S.input);
  S.input.forEach((v, i) => { if (v > 0) S.net.H && Array.from({ length: S.net.H }, (_, j) => S.pulses.push({ kind: 'in', i, j, t0: now, dur: 700, s: strength * v, w: S.net.W[i][j] })); });
  h.forEach((a, j) => S.pulses.push({ kind: 'out', i: j, j: 0, t0: now + 650, dur: 700, s: strength * a, w: S.net.V[j] }));
}
function ambient(now) {
  if (reduceMotion || now - S.lastAmbient < 380) return;
  S.lastAmbient = now;
  const x = XOR_X[Math.floor(Math.random() * 4)], old = S.input;
  S.input = x; emitForward(0.55); S.input = old;
}

/* ---------- draw ---------- */
function draw(now) {
  g.clearRect(0, 0, W, Hh);
  if (!S.net) return;
  const L = layout(), net = S.net, { h, p } = forward(net, S.input), sh = S.show;
  g.font = '11px system-ui,sans-serif'; g.textAlign = 'center'; g.fillStyle = '#7e87a2';
  g.fillText('Input', L.inp[0].x, 16); if (sh.hidden) g.fillText('Hidden', L.hid[0].x, 16); if (sh.hidden) g.fillText('Output', L.out.x, 16);
  const gr = sh.grad ? gradients(net) : null;
  const edge = (kind, i, j, w, dw) => {
    const [a, b] = edgeEndpoints(L, kind, i, j), c = w >= 0 ? C.blue : C.pink;
    const focus = sh.focusEdge, isFocus = focus && focus[0] === kind && focus[1] === i && focus[2] === j;
    const dim = focus && !isFocus ? 0.18 : 1;
    g.strokeStyle = rgba(c, (0.22 + 0.7 * Math.min(1, Math.abs(w) / 3)) * dim); g.lineWidth = (1 + Math.min(4, Math.abs(w) * 1.1)) * (isFocus ? 1.4 : 1);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    const tl = kind === 'in' ? (i === 0 ? 0.3 : 0.72) : 0.5, mx = a.x + (b.x - a.x) * tl, my = a.y + (b.y - a.y) * tl;
    if (sh.weights && (!focus || isFocus)) { g.fillStyle = '#e8ebf7'; g.fillText(w.toFixed(2), mx, my - 5); }
    if (dw !== undefined) { g.fillStyle = rgba(C.pink, 1); g.fillText((-S.lr * dw >= 0 ? '+' : '−') + Math.abs(S.lr * dw).toFixed(2), mx, my + 12); }
  };
  if (sh.edges !== 'none' && sh.hidden) {
    for (let j = 0; j < net.H; j++) for (let i = 0; i < 2; i++) edge('in', i, j, net.W[i][j], gr ? gr.gW[i][j] : undefined);
    for (let j = 0; j < net.H; j++) edge('out', j, 0, net.V[j], gr ? gr.gV[j] : undefined);
  }
  // pulses
  S.pulses = S.pulses.filter(q => now < q.t0 + q.dur);
  for (const q of S.pulses) {
    const t = (now - q.t0) / q.dur; if (t < 0) continue;
    const [a, b] = edgeEndpoints(L, q.kind, q.i, q.j), c = q.w >= 0 ? C.blue : C.pink;
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, a0 = Math.max(0.15, Math.min(1, q.s));
    g.save(); g.shadowColor = rgba(c, 1); g.shadowBlur = 12; g.fillStyle = rgba(mix(c, [255, 255, 255], 0.5), a0);
    g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); g.restore();
  }
  const node = (pt, act, label, glowCol = C.blue) => {
    const col = mix(C.node, [255, 255, 255], Math.min(1, Math.max(0, act)));
    g.save(); g.shadowColor = rgba(glowCol, act); g.shadowBlur = 16 * act; g.fillStyle = rgba(col, 1);
    g.beginPath(); g.arc(pt.x, pt.y, L.r, 0, 7); g.fill(); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.beginPath(); g.arc(pt.x, pt.y, L.r, 0, 7); g.stroke();
    if (label) { g.fillStyle = '#c9cfe3'; g.fillText(label, pt.x, pt.y - L.r - 5); }
  };
  L.inp.forEach((pt, i) => node(pt, S.input[i], sh.values || true ? String(S.input[i]) : ''));
  if (sh.hidden) {
    L.hid.forEach((pt, j) => node(pt, S.show.edges === 'none' ? 0.15 : h[j], sh.values ? h[j].toFixed(2) : (L.hid.length <= 3 ? 'h' + (j + 1) : '')));
    node(L.out, sh.edges === 'none' ? 0.15 : p, '', C.pink);
    if (sh.values || sh.edges !== 'none') { g.fillStyle = rgba(C.pink, 1); g.font = 'bold 12px system-ui'; g.fillText(sh.edges === 'none' ? '?' : pct(p), L.out.x, L.out.y + L.r + 16); g.font = '11px system-ui'; }
  } else {
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.setLineDash([4, 5]); g.strokeRect(W * 0.3, 30, W * 0.28, Hh - 60); g.setLineDash([]);
    g.fillStyle = '#7e87a2'; g.fillText('?', W * 0.44, Hh / 2 + 6);
  }
  // bulb
  const xi = S.input[0] ^ S.input[1], lit = sh.bulbTarget ? xi : p;
  const bx = L.bulb.x, by = L.bulb.y, br = Math.max(14, Math.min(W, Hh) * 0.075);
  g.save(); g.shadowColor = rgba(C.amber, lit); g.shadowBlur = 34 * lit;
  g.fillStyle = rgba(mix([48, 52, 70], C.amber, lit), 1); g.beginPath(); g.arc(bx, by - 6, br, 0, 7); g.fill(); g.restore();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(bx, by - 6, br, 0, 7); g.stroke();
  g.fillStyle = '#6b7390'; g.fillRect(bx - br * 0.45, by - 6 + br - 1, br * 0.9, br * 0.55);
  if (lit > 0.4) { g.strokeStyle = rgba(C.amber, lit * 0.8); g.lineWidth = 1.5; for (let k = 0; k < 7; k++) { const an = -Math.PI + (k / 6) * Math.PI; g.beginPath(); g.moveTo(bx + Math.cos(an) * (br + 6), by - 6 + Math.sin(an) * (br + 6)); g.lineTo(bx + Math.cos(an) * (br + 13), by - 6 + Math.sin(an) * (br + 13)); g.stroke(); } }
  g.fillStyle = lit >= 0.5 ? rgba(C.amber, 1) : '#c9cfe3'; g.font = 'bold 11px system-ui'; g.fillText(lit >= 0.5 ? 'ON' : 'OFF', bx, by + br + 22);
  g.fillStyle = '#7e87a2'; g.font = '10px system-ui'; g.fillText(sh.bulbTarget ? 'Target' : 'Light', bx, 16);
  if (!sh.hidden || sh.edges === 'none') {
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(L.inp[0].x + L.r, L.inp[0].y); g.lineTo(W * 0.3, Hh / 2 - 12); g.moveTo(L.inp[1].x + L.r, L.inp[1].y); g.lineTo(W * 0.3, Hh / 2 + 12);
    g.moveTo(W * 0.58, Hh / 2); g.lineTo(bx - br - 4, by); g.stroke();
  }
}

/* ---------- ui sync ---------- */
function paintCompare() {
  const el = $('cmp');
  if (!S.show.hidden || S.show.edges === 'none') { el.textContent = ''; return; }
  const p = forward(S.net, S.input).p, t = S.input[0] ^ S.input[1], pr = p >= 0.5 ? 1 : 0;
  el.innerHTML = `Predicted <b class="${pr ? 'on' : 'off'}">${pr ? 'ON' : 'OFF'} · ${pr}</b> ${pr === t ? '=' : '≠'} Target <b class="${t ? 'on' : 'off'}">${t ? 'ON' : 'OFF'} · ${t}</b>`;
}
function paintChips() {
  const box = $('chips'); box.textContent = '';
  if (!S.show.chips) return;
  const pr = predictions(S.net), judged = S.show.hidden && S.show.edges !== 'none' && (S.net.step > 0 || S.mode === 'free');
  XOR_X.forEach((x, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip';
    b.setAttribute('aria-pressed', String(x[0] === S.input[0] && x[1] === S.input[1]));
    const shownOn = S.show.bulbTarget ? XOR_Y[i] === 1 : pr[i] >= 0.5;
    const dot = document.createElement('span'); dot.className = 'dot' + (shownOn && (judged || S.show.bulbTarget) ? ' on' : '');
    const t = document.createElement('span'); t.textContent = x.join('');
    b.append(t, dot);
    if (judged) { const m = document.createElement('span'); const ok = (pr[i] >= 0.5 ? 1 : 0) === XOR_Y[i]; m.className = 'mark ' + (ok ? 'ok' : 'bad'); m.textContent = ok ? '✓' : '✗'; b.append(m); }
    b.setAttribute('aria-label', `Inputs ${x.join(' and ')}, target ${XOR_Y[i] ? 'on' : 'off'}`);
    b.onclick = () => setInput(x); box.append(b);
  });
}
function setInput(x) {
  S.input = [...x];
  $('swA').setAttribute('aria-checked', String(!!x[0])); $('swB').setAttribute('aria-checked', String(!!x[1]));
  S.pulses.length = 0; if (S.show.hidden && S.show.edges !== 'none') emitForward();
  paintChips(); paintCompare();
}
function paintLoss() {
  const c = $('loss'), x = c.getContext('2d'), f = fit(c, x, 84), w = f.w, h = f.h;
  x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 1;
  for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(0, (h * k) / 4); x.lineTo(w, (h * k) / 4); x.stroke(); }
  const cur = S.net ? loss(S.net) : 0; $('lossv').textContent = S.net ? `step ${S.net.step} · ${cur.toFixed(3)}` : '';
  if (S.hist.length < 2) return;
  const maxS = Math.max(S.target || 0, S.hist[S.hist.length - 1][0], 50), maxL = Math.max(0.8, S.hist[0][1]);
  x.strokeStyle = rgba(C.pink, 1); x.lineWidth = 2; x.beginPath();
  S.hist.forEach(([s, l], i) => { const px = (s / maxS) * (w - 6) + 3, py = h - 4 - (Math.min(l, maxL) / maxL) * (h - 10); i ? x.lineTo(px, py) : x.moveTo(px, py); });
  x.stroke();
}
function setCaption() {
  const st = S.mode === 'learn' ? LESSON[S.step] : null;
  const text = st ? st.cap() : (S.net.step === 0 ? 'Press Train and watch the loss fall.' : `${correctCount(S.net)} of 4 combinations right · loss ${loss(S.net).toFixed(3)}`);
  if ($('cap').textContent !== text) { $('cap').textContent = text; }
  return text;
}

/* ---------- lesson control ---------- */
function prepare(i) {
  S.training = false; S.hist = []; S.pulses.length = 0; S.firstUpdate = null; S.target = null;
  S.lr = 1; S.net = createNet({ hidden: 2, seed: LESSON_SEED });
  const st = LESSON[i]; S.show = { hidden: true, edges: 'all', weights: false, values: false, grad: false, bulbTarget: false, focusEdge: null, chips: true, ...st.show };
  if (st.input) setInputQuiet(st.input);
  if (i >= 8) { const before = forward(S.net, [1, 0]).p; S.hist.push([0, loss(S.net)]); trainStep(S.net, 1); S.firstUpdate = { before, after: forward(S.net, [1, 0]).p }; S.hist.push([1, loss(S.net)]); }
  if (i === 9) { S.target = st.train; S.training = true; S.perFrame = reduceMotion ? 5000 : 30; }
  if (i >= 10) { S.target = 5000; recordTo(5000); }
  $('stepno').textContent = `${i + 1} / ${LESSON.length}`; $('prog').style.width = ((i + 1) / LESSON.length) * 100 + '%';
  paintCode(st.lines); paintChips(); paintCompare(); paintLoss();
  if (st.emit) emitForward();
  $('prev').disabled = i === 0; $('next').disabled = i === LESSON.length - 1;
  const t = setCaption(); if (S.speak) speak(t);
}
function setInputQuiet(x) { S.input = [...x]; $('swA').setAttribute('aria-checked', String(!!x[0])); $('swB').setAttribute('aria-checked', String(!!x[1])); }
function recordTo(n) { while (S.net.step < n) { trainStep(S.net, S.lr); if (S.net.step % 25 === 0) S.hist.push([S.net.step, loss(S.net)]); } }
function go(i) { S.step = Math.max(0, Math.min(LESSON.length - 1, i)); prepare(S.step); }

/* ---------- speech (browser built-in, free) ---------- */
function speak(t) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = 0.95; speechSynthesis.speak(u); } catch {} }

/* ---------- free play ---------- */
function freshFree() {
  S.training = false; S.hist = []; S.pulses.length = 0; S.target = null;
  S.net = createNet({ hidden: S.hidden, seed: S.seed }); S.hist.push([0, loss(S.net)]);
  S.show = { hidden: true, edges: 'all', weights: true, values: true, grad: false, bulbTarget: false, focusEdge: null, chips: true };
  $('train').textContent = '▶ Train'; paintCode([]); paintChips(); paintCompare(); paintLoss(); setCaption(); hint();
}
function hint() {
  $('freehint').textContent = S.net.H === 1 ? 'With 1 hidden neuron XOR is impossible: the best it can do is 3 of 4. Add a neuron.' : S.net.H === 2 ? 'With 2 hidden neurons about half of the random starts get stuck at 3 of 4. If it does, press New random start.' : 'More hidden neurons make it much easier to solve.';
}
function setMode(m) {
  S.mode = m; clearInterval(S.auto); S.auto = null; $('auto').textContent = '▶ Auto-play';
  $('tab-learn').setAttribute('aria-selected', String(m === 'learn')); $('tab-free').setAttribute('aria-selected', String(m === 'free'));
  $('lessonctl').classList.toggle('hidden', m !== 'learn'); $('freectl').classList.toggle('hidden', m !== 'free');
  $('progwrap').classList.toggle('hidden', m !== 'learn'); $('stepno').textContent = m === 'learn' ? `${S.step + 1} / ${LESSON.length}` : 'Free play';
  if (m === 'learn') prepare(S.step); else { setInputQuiet([1, 0]); freshFree(); }
}

/* ---------- loop ---------- */
let lastCaption = '';
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || $('lab').classList.contains('hidden')) return;
  if (S.training) {
    const n = S.mode === 'free' ? S.perFrame : S.perFrame;
    for (let k = 0; k < n && S.training; k++) {
      trainStep(S.net, S.lr);
      if (S.net.step % (S.mode === 'free' ? 5 : 25) === 0) S.hist.push([S.net.step, loss(S.net)]);
      if (S.target && S.net.step >= S.target) { S.training = false; if (S.mode === 'learn') { S.step < LESSON.length - 1 && setTimeout(() => S.mode === 'learn' && S.step === 9 && go(10), 900); } }
    }
    if (S.hist.length > 4000) S.hist = S.hist.filter((_, i) => i % 2 === 0);
    paintCompare(); paintChips(); paintLoss();
    if (S.mode === 'free' && !S.training) $('train').textContent = '▶ Train';
  }
  const st = S.mode === 'learn' ? LESSON[S.step] : null;
  if ((st && st.ambient) || (S.mode === 'free' && S.training)) ambient(now);
  const t = setCaption(); lastCaption = t;
  draw(now);
}

/* ---------- wiring ---------- */
function resize() { const f = fit(cv, g, 260); W = f.w; Hh = f.h; paintLoss(); }
$('open-neural').onclick = () => { location.hash = 'neural'; route(); };
$('back').onclick = () => { location.hash = ''; route(); };
$('next').onclick = () => go(S.step + 1);
$('prev').onclick = () => go(S.step - 1);
$('auto').onclick = () => {
  if (S.auto) { clearInterval(S.auto); S.auto = null; $('auto').textContent = '▶ Auto-play'; return; }
  $('auto').textContent = '❚❚ Pause';
  if (S.step === LESSON.length - 1) go(0);
  S.auto = setInterval(() => { if (S.training) return; if (S.step >= LESSON.length - 1) { clearInterval(S.auto); S.auto = null; $('auto').textContent = '▶ Auto-play'; return; } go(S.step + 1); }, 4200);
};
$('speak').onclick = () => { S.speak = !S.speak; $('speak').setAttribute('aria-pressed', String(S.speak)); if (S.speak) speak(setCaption()); else try { speechSynthesis.cancel(); } catch {} };
$('swA').onclick = () => setInput([S.input[0] ? 0 : 1, S.input[1]]);
$('swB').onclick = () => setInput([S.input[0], S.input[1] ? 0 : 1]);
$('tab-learn').onclick = () => setMode('learn'); $('tab-free').onclick = () => setMode('free');
$('train').onclick = () => { S.training = !S.training; $('train').textContent = S.training ? '❚❚ Pause' : '▶ Train'; };
$('stepbtn').onclick = () => { S.training = false; $('train').textContent = '▶ Train'; trainStep(S.net, S.lr); S.hist.push([S.net.step, loss(S.net)]); emitForward(); paintCompare(); paintChips(); paintLoss(); };
$('reset').onclick = () => freshFree();
$('seed').onclick = () => { S.seed = Math.floor(Math.random() * 1e6) + 1; freshFree(); };
$('hid').oninput = e => { S.hidden = +e.target.value; $('hidv').textContent = S.hidden; freshFree(); };
$('lr').oninput = e => { S.lr = +e.target.value; $('lrv').textContent = S.lr; paintCode([]); };
$('spd').oninput = e => { S.perFrame = +e.target.value; $('spdv').textContent = S.perFrame; };
addEventListener('resize', resize);
addEventListener('keydown', e => { if (S.mode !== 'learn' || $('lab').classList.contains('hidden')) return; if (e.key === 'ArrowRight') go(S.step + 1); if (e.key === 'ArrowLeft') go(S.step - 1); });

function route() {
  const lab = location.hash === '#neural', any = lab || location.hash === '#chaos' || location.hash === '#blackhole' || location.hash === '#quantum' || location.hash === '#doubleslit';
  $('hub').classList.toggle('hidden', any); $('lab').classList.toggle('hidden', !lab); $('back').classList.toggle('hidden', !any);
  if (lab) { requestAnimationFrame(() => { resize(); S.step = 0; setMode('learn'); }); } else { clearInterval(S.auto); S.auto = null; S.training = false; try { speechSynthesis.cancel(); } catch {} }
}
addEventListener('hashchange', route);
S.net = createNet({ hidden: 2, seed: LESSON_SEED });
route(); requestAnimationFrame(frame);
window.__labs = { S, go, setMode }; // for tests
