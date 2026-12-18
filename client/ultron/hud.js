/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * ZEARN command HUD: animated core, lock/unlock, gesture input, live brain status.
 */
import { createGestureController, HAND_CONNECTIONS } from '../vision-gesture.js';
import { createPullApartUnlock, createHoldUnlock } from './unlock.js';
import { createPhoneClient } from './phone.js';
import { createPcClient, createPhoneRelayClient, createPhoneRouter } from './pc.js';
import { createVoiceSession, createSseTextParser, summariseBrainOutcome, cleanForSpeech } from './voice.js';
import { createLookClient, captureFrame, LOOK_MODES, GESTURES, GESTURE_ACTIONS, sanitizeGestureMap, actionFor } from './look.js';

const API = 'https://zearn-backend.onrender.com';
const $ = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('core'), ctx = canvas.getContext('2d');
const lerp = (a, b, t) => a + (b - a) * t;
const BLUE = [47, 168, 255], ORANGE = [255, 138, 42];
const mix = t => BLUE.map((c, i) => Math.round(lerp(c, ORANGE[i], t)));

let unlocked = false, openT = 0, lockProgress = 0, last = performance.now();
const pull = createPullApartUnlock(), hold = createHoldUnlock();

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * d; canvas.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', resize); resize();

const particles = Array.from({ length: 70 }, () => ({ a: Math.random() * 6.283, r: 0.35 + Math.random() * 0.9, s: 0.0002 + Math.random() * 0.0006, z: Math.random() }));

function draw(now) {
  const dt = Math.min(64, now - last); last = now;
  openT = unlocked ? Math.min(1, openT + dt / 1400) : Math.max(0, openT - dt / 600);
  const [r, g, b] = mix(openT), col = a => `rgba(${r},${g},${b},${a})`;
  const w = innerWidth, h = innerHeight, cx = w / 2;
  const lockedR = Math.min(w, h) * 0.2, openR = Math.min(64, Math.max(40, Math.min(w, h) * 0.1));
  const cy = lerp(h * 0.42, 128, openT), R = lerp(lockedR, openR, openT); // settles above the panels
  ctx.clearRect(0, 0, w, h);
  const t = reduceMotion ? 0 : now / 1000;

  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.6);
  glow.addColorStop(0, col(0.28 + 0.2 * openT)); glow.addColorStop(1, col(0));
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);

  for (const p of particles) {
    p.a += p.s * dt * (reduceMotion ? 0 : 1);
    const rr = R * (1.1 + p.r), x = cx + Math.cos(p.a) * rr, y = cy + Math.sin(p.a) * rr * 0.9;
    ctx.fillStyle = col(0.15 + 0.5 * p.z); ctx.fillRect(x, y, 1.5 + p.z, 1.5 + p.z);
  }
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {                 // rotating segmented rings
    const rad = R * (0.55 + i * 0.28), dir = i % 2 ? -1 : 1, segs = 3 + i;
    ctx.strokeStyle = col(0.9 - i * 0.15); ctx.lineWidth = i === 1 ? 3 : 1.5;
    for (let s = 0; s < segs; s++) {
      const a0 = t * 0.5 * dir * (1 + i * 0.3) + (s / segs) * 6.283;
      ctx.beginPath(); ctx.arc(cx, cy, rad, a0, a0 + 6.283 / segs * 0.62); ctx.stroke();
    }
  }
  ctx.strokeStyle = col(0.5); ctx.lineWidth = 1;   // tick ring
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * 6.283 + t * 0.1, inner = R * 1.55, outer = inner + (k % 6 === 0 ? 10 : 5);
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner); ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer); ctx.stroke();
  }
  const pulse = 1 + (reduceMotion ? 0 : Math.sin(t * 2.2) * 0.06);   // core
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.5 * pulse);
  core.addColorStop(0, `rgba(255,255,255,${0.5 + 0.4 * openT})`); core.addColorStop(0.5, col(0.8)); core.addColorStop(1, col(0));
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(cx, cy, R * 0.5 * pulse, 0, 6.283); ctx.fill();

  if (!unlocked && lockProgress > 0) {            // unlock progress arc
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.75, -1.5708, -1.5708 + 6.283 * lockProgress); ctx.stroke();
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

function setUnlocked(v) {
  unlocked = v; document.body.classList.toggle('unlocked', v);
  $('state').textContent = v ? 'SYSTEM UNLOCKED' : 'SYSTEM LOCKED';
  if (v) { loadStatus(); } else { voiceOff(); pull.reset(); hold.reset(); lockProgress = 0; }
}

/* ── fallback: press and hold ── */
let holdTimer = 0, holdStart = 0;
const holdBtn = $('hold');
function holdTick() {
  const p = Math.min(1, (performance.now() - holdStart) / 1500);
  lockProgress = p; $('holdbar').style.width = `${p * 100}%`;
  if (p >= 1) { endHold(); setUnlocked(true); } else holdTimer = requestAnimationFrame(holdTick);
}
function startHold(e) { e.preventDefault(); holdStart = performance.now(); cancelAnimationFrame(holdTimer); holdTimer = requestAnimationFrame(holdTick); }
function endHold() { cancelAnimationFrame(holdTimer); lockProgress = 0; $('holdbar').style.width = '0'; }
holdBtn.addEventListener('pointerdown', startHold);
for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) holdBtn.addEventListener(ev, endHold);
holdBtn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) startHold(e); });
holdBtn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') endHold(); });

/* ── camera + gestures (on-device) ── */
const video = $('video'), handsCanvas = $('hands');
let stream = null;
const controller = createGestureController({
  onStatus: s => { $('hint').textContent = s.message; },
  onGesture: g => handleGesture(g.gesture),
  onResult: r => {
    drawHands(r.hands);
    if (unlocked) return;                       // once unlocked, tracking continues for gesture actions (see handleGesture)
    const now = performance.now();
    const a = pull.observe(r.hands, now), b = hold.observe(r.gesture, now);
    lockProgress = Math.max(a.state === 'armed' ? 0.15 + 0.85 * a.progress : 0, b.progress);
    if (a.unlocked || b.unlocked) setUnlocked(true);
  },
});
function drawHands(hands) {
  const c = handsCanvas, g = c.getContext('2d');
  c.width = c.clientWidth; c.height = c.clientHeight; g.clearRect(0, 0, c.width, c.height);
  g.strokeStyle = '#2fa8ff'; g.fillStyle = '#fff'; g.lineWidth = 2;
  for (const hand of hands || []) {
    for (const [i, j] of HAND_CONNECTIONS) { g.beginPath(); g.moveTo(hand[i].x * c.width, hand[i].y * c.height); g.lineTo(hand[j].x * c.width, hand[j].y * c.height); g.stroke(); }
    for (const p of hand) g.fillRect(p.x * c.width - 1.5, p.y * c.height - 1.5, 3, 3);
  }
}
function setCamLabels() {
  const on = !!stream;
  $('cam').textContent = on ? 'CAMERA OFF' : 'ENABLE CAMERA';
  if ($('camtoggle')) { $('camtoggle').textContent = on ? 'CAMERA OFF' : 'CAMERA ON'; $('camtoggle').setAttribute('aria-pressed', String(on)); }
  if ($('camstate')) $('camstate').textContent = on ? 'live: hand tracking runs on this device, nothing is recorded' : 'off';
}
function stopCamera() { stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; $('pip').classList.remove('on'); setCamLabels(); }
async function startCamera() {
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera needs HTTPS and a supported browser (Chrome or Edge).');
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    video.srcObject = stream; await video.play();
    $('pip').classList.add('on'); setCamLabels();
    await new Promise(r => (video.readyState >= 2 && video.videoWidth ? r() : video.addEventListener('loadeddata', r, { once: true })));
    await controller.start(video, handsCanvas);
    $('hint').textContent = unlocked ? 'Camera live. Gestures are active.' : 'Tracking. Pinch with both hands then pull apart, or hold an open palm.';
  } catch (e) {
    controller.stop(); stopCamera();
    $('hint').textContent = `Camera unavailable: ${e.message} Use the hold button to unlock.`;
  }
}
async function toggleCamera() {
  if (stream) { controller.stop(); stopCamera(); $('hint').textContent = 'Camera off.'; return; }
  await startCamera();
}
$('cam').addEventListener('click', toggleCamera);
$('camtoggle').addEventListener('click', toggleCamera);
/* If the person already allowed the camera for this site, start it at once so gestures work immediately. */
try { navigator.permissions?.query({ name: 'camera' }).then(p => { if (p.state === 'granted' && !stream) startCamera(); }).catch(() => {}); } catch { /* unsupported */ }

/* ── Vision inside Ultron: LOOK sends ONE still image, only when asked. Gestures only trigger the harmless actions in look.js. ── */
const look = createLookClient({ base: API, getHeaders: () => authHeaders() });
const CONSENT_KEY = 'zearn_look_consent', GMAP_KEY = 'zearn_gesture_map', GON_KEY = 'zearn_gestures_on';
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };
let gestureMap = (() => { try { return sanitizeGestureMap(JSON.parse(lsGet(GMAP_KEY) || '{}')); } catch { return sanitizeGestureMap({}); } })();
const modeSel = $('lookmode');
for (const [v, label] of LOOK_MODES) { const o = document.createElement('option'); o.value = v; o.textContent = label; modeSel.append(o); }
$('lookconsent').checked = lsGet(CONSENT_KEY) === '1';
$('lookconsent').addEventListener('change', () => lsSet(CONSENT_KEY, $('lookconsent').checked ? '1' : '0'));
$('gestureson').checked = lsGet(GON_KEY) !== '0';
$('gestureson').addEventListener('change', () => lsSet(GON_KEY, $('gestureson').checked ? '1' : '0'));
const GESTURE_NAMES = { thumbs_up: 'Thumbs up', open_palm: 'Open palm', fist: 'Fist', peace: 'Peace sign', pointing: 'Pointing up' };
const ACTION_NAMES = { none: 'Nothing', look: 'Look (what do you see)', stop_speaking: 'Stop talking', lock: 'Lock the HUD', toggle_voice: 'Mic on/off' };
for (const g of GESTURES) {
  const row = document.createElement('label'); row.style.cssText = 'display:flex;gap:6px;align-items:center;font-size:12px';
  const name = document.createElement('span'); name.textContent = GESTURE_NAMES[g]; name.style.minWidth = '80px';
  const sel = document.createElement('select'); sel.setAttribute('aria-label', `Action for ${GESTURE_NAMES[g]}`); sel.style.cssText = 'background:#000;color:inherit;border:1px solid var(--a);padding:4px';
  for (const a of GESTURE_ACTIONS) { const o = document.createElement('option'); o.value = a; o.textContent = ACTION_NAMES[a]; sel.append(o); }
  sel.value = gestureMap[g];
  sel.addEventListener('change', () => { gestureMap = sanitizeGestureMap({ ...gestureMap, [g]: sel.value }); lsSet(GMAP_KEY, JSON.stringify(gestureMap)); });
  row.append(name, sel); $('gesturemap').append(row);
}
let lookBusy = false;
/** Returns the answer text. Throws a plain-language Error when it cannot look. */
async function lookNow(question, { speak = false } = {}) {
  if (lookBusy) throw new Error('Still looking at the last picture.');
  if (!stream) throw new Error('The camera is off. Press CAMERA ON first.');
  if (!$('lookconsent').checked) throw new Error('Tick "I agree to send one picture to ZEARN when I ask" in the Vision panel first.');
  const image = captureFrame(video);
  if (!image) throw new Error('No camera picture yet. Wait a moment for the preview.');
  lookBusy = true; $('lookstate').textContent = 'looking…';
  try {
    const { answer } = await look.ask({ image, question: question || $('lookq').value.trim() || 'What do you see?', mode: modeSel.value });
    $('lookout').textContent = answer; $('lookout').hidden = false; $('lookstate').textContent = 'done';
    if (speak) { try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(cleanForSpeech(answer))); } catch { /* no speech */ } }
    return answer;
  } catch (e) { $('lookstate').textContent = e.message; throw e; }
  finally { lookBusy = false; }
}
const showLookError = e => { $('lookstate').textContent = e.message; };
$('look').addEventListener('click', () => { lookNow(undefined, { speak: wantListening }).catch(showLookError); });
$('lookq').addEventListener('keydown', e => { if (e.key === 'Enter') $('look').click(); });
let lastGesture = { name: '', at: 0 };
function handleGesture(gesture) {
  if (!unlocked || !$('gestureson').checked) return;      // while locked, gestures only unlock
  const act = actionFor(gesture, gestureMap);
  if (act === 'none') return;
  const nowMs = performance.now();                        // holding a gesture must not repeat the action every second
  if (gesture === lastGesture.name && nowMs - lastGesture.at < 5000) return;
  lastGesture = { name: gesture, at: nowMs };
  $('gesturestate').textContent = `saw ${GESTURE_NAMES[gesture] || gesture}: ${ACTION_NAMES[act]}`;
  if (act === 'look') lookNow('What do you see?', { speak: true }).catch(showLookError);
  else if (act === 'stop_speaking') { try { speechSynthesis.cancel(); } catch { /* ignore */ } }
  else if (act === 'lock') setUnlocked(false);
  else if (act === 'toggle_voice') (wantListening ? voiceOff() : voiceOn());
}
$('relock').addEventListener('click', () => setUnlocked(false));
addEventListener('pagehide', () => { controller.stop(); stopCamera(); });

/* ── live status (read-only; shares the Workspace login if present) ── */
function authHeaders() {
  const h = {};
  // The desktop companion keeps the login in memory / Windows Credential Manager and hands it over here.
  try { const injected = globalThis.__zearnAuth?.(); if (injected) return { ...injected }; } catch { /* ignore */ }
  try {
    const t = localStorage.getItem('z_token'), s = localStorage.getItem('z_sid');
    if (t) h.Authorization = `Bearer ${t}`;
    if (/^g_[a-f0-9]{48}$/.test(s || '')) h['x-session-id'] = s;
  } catch { /* storage unavailable */ }
  return h;
}
async function getJson(path) {
  const res = await fetch(`${API}${path}`, { headers: authHeaders(), signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(res.status === 401 ? 'open the Workspace and sign in or start a guest session first' : `HTTP ${res.status}`);
  return res.json();
}
async function loadStatus() {
  try {
    const s = await getJson('/api/brain/status');
    $('brain').textContent = `${s.enabled ? 'ENABLED' : 'DISABLED (opt-in)'}\nsandbox: ${s.sandboxConfigured ? 'configured' : 'not configured'}\nrouter model: ${s.routerLoaded ? 'loaded' : 'none (explicit fallback)'}\nactive runs: ${s.activeRuns}/${s.maxConcurrent}`;
  } catch (e) { $('brain').textContent = `unavailable — ${e.message}`; }
  try {
    const r = await getJson('/api/brain/self');
    const p = r.selfPrediction;
    $('self').textContent = `${r.summary}\n\nself-forecast: ${p.verdict}\n\n${r.consciousness}`;
  } catch (e) { $('self').textContent = `unavailable — ${e.message}`; }
}

/* ── voice (Web Speech API, on-device recognition where the browser supports it) ── */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, wantListening = false, history = [], convId = null;
const logEl = $('log');
function addLog(who, text) {
  const row = document.createElement('div');                      // textContent only: model output is never parsed as HTML
  row.textContent = `${who === 'you' ? 'You' : 'ZEARN'}: ${String(text).slice(0, 400)}`;
  logEl.appendChild(row); while (logEl.children.length > 40) logEl.firstChild.remove(); logEl.scrollTop = logEl.scrollHeight;
}
async function ensureConversation() {
  if (convId) return convId;
  const res = await fetch(`${API}/api/conversations`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ title: 'Voice session' }), signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(res.status === 401 ? 'open the Workspace and sign in or start a guest session first' : `server ${res.status}`);
  convId = (await res.json()).id; return convId;
}
async function chatSend(message) {
  const id = await ensureConversation();
  const res = await fetch(`${API}/api/chat/${encodeURIComponent(id)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ message, history: history.slice(-6) }), signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`server ${res.status}`);
  const parser = createSseTextParser(), dec = new TextDecoder(), reader = res.body.getReader();
  let full = '';
  for (;;) { const { value, done } = await reader.read(); if (done) break; for (const t of parser.feed(dec.decode(value, { stream: true }))) full += t; }
  if (!full) throw new Error('empty reply');
  history.push({ role: 'user', content: message }, { role: 'model', content: full }); history = history.slice(-12);
  return full;
}
async function brainRun(task) {                       // honest summary built only from the run's closing summary event
  const res = await fetch(`${API}/api/brain/runs`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ goal: task }), signal: AbortSignal.timeout(16 * 60 * 1000) });
  if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error(b.error || `server ${res.status}`); }
  const dec = new TextDecoder(), reader = res.body.getReader(), events = [];
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    const parts = buf.split('\n\n'); buf = parts.pop() || '';
    for (const part of parts) {
      if (!part.startsWith('data:')) continue;                      // ': hb' heartbeats are ignored
      try { const e = JSON.parse(part.slice(5)); events.push(e); if (e.type && e.type !== 'summary') addLog('zearn', `[${e.type}${e.phase ? ` ${e.phase}` : ''}]`); } catch { /* ignore */ }
    }
  }
  return summariseBrainOutcome(events);
}
const TOKEN_KEY = 'zearn_phone_helper_token';
const readToken = () => { try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
const pc = createPcClient({ base: API, getHeaders: authHeaders });
const MODE_KEY = 'zearn_phone_mode';
const getMode = () => { try { return localStorage.getItem(MODE_KEY) === 'direct' ? 'direct' : 'relay'; } catch { return 'relay'; } };
const phone = createPhoneRouter({ relay: createPhoneRelayClient({ pc }), direct: createPhoneClient({ getToken: readToken }), getMode });
try { $('pmode').value = getMode(); } catch { /* ignore */ }
$('pmode').addEventListener('change', () => { try { localStorage.setItem(MODE_KEY, $('pmode').value); } catch { /* ignore */ } $('pstate').textContent = 'mode changed; press Connect to check it.'; });
function showPhoneImage(b64) {                                  // built from a data URL we constructed, never from server HTML
  const img = $('phoneshot'); img.src = `data:image/png;base64,${String(b64).replace(/[^A-Za-z0-9+/=]/g, '')}`; img.hidden = false;
}
async function phoneConnect() {
  const v = $('ptoken').value.trim();
  if (v) { try { sessionStorage.setItem(TOKEN_KEY, v); } catch { /* storage blocked: token kept for this call only */ } $('ptoken').value = ''; }
  try { const s = await phone.status(); $('pstate').textContent = `connected to ${s.serial}${getMode() === 'relay' ? '. Screenshots, SMS, calls and installs still need the direct helper.' : ''}`; }
  catch (e) { $('pstate').textContent = e.message; }
}
$('pconnect').addEventListener('click', phoneConnect);
if (readToken() || getMode() === 'relay') phoneConnect();
const FOLDER_KEY = 'zearn_pc_default_folder';
try { $('pcfolder').value = localStorage.getItem(FOLDER_KEY) || ''; } catch { /* storage blocked */ }
$('pcfolder').addEventListener('change', () => { try { localStorage.setItem(FOLDER_KEY, $('pcfolder').value.trim()); } catch { /* ignore */ } });
function showPcOutput(text) { const o = $('pcout'); o.textContent = String(text).slice(0, 8000); o.hidden = false; }
const shownApprovals = new Map();
async function refreshPcApprovals() {
  if (!unlocked) return;
  let waiting = [];
  try { waiting = await pc.listAwaiting(); } catch { return; }
  const ids = new Set(waiting.map(t => t.id));
  for (const [id, node] of shownApprovals) if (!ids.has(id)) { node.remove(); shownApprovals.delete(id); }
  for (const t of waiting) {
    if (shownApprovals.has(t.id)) continue;
    const box = document.createElement('div'); box.style.cssText = 'border:1px solid var(--a);padding:8px;margin-top:6px';
    const head = document.createElement('div'); head.textContent = `${t.device_name || 'PC'} wants to run:`;
    const cmd = document.createElement('pre'); cmd.textContent = t.kind === 'project.run' ? (t.approval_summary || 'Run a ZEARN project on this PC') : t.payload.command; cmd.style.margin = '4px 0';
    const where = document.createElement('div'); where.textContent = t.kind === 'project.run' ? `project ${String(t.payload.project_id).slice(0, 40)}, mode ${t.payload.mode || 'test'}` : `in ${t.payload.cwd || '(no folder)'}`; where.style.color = 'var(--dim)';
    const warn = document.createElement('div'); const chk = t.command_check || { notes: [] };
    warn.textContent = chk.blocked ? chk.reason : (chk.notes || []).map(n => `Heads up: ${n}`).join(' '); warn.style.color = 'var(--b, orange)';
    const row = document.createElement('div'); row.className = 'row'; row.style.cssText = 'justify-content:flex-start;margin-top:6px';
    const ok = document.createElement('button'); ok.type = 'button'; ok.textContent = 'APPROVE'; ok.disabled = !!chk.blocked;
    const no = document.createElement('button'); no.type = 'button'; no.textContent = 'REJECT';
    ok.addEventListener('click', async () => { ok.disabled = no.disabled = true; const r = await pc.approve(t); if (r.status !== 200) { warn.textContent = 'Could not approve (it may have expired or been changed).'; refreshPcApprovals(); } });
    no.addEventListener('click', async () => { ok.disabled = no.disabled = true; await pc.reject(t.id); refreshPcApprovals(); });
    row.append(ok, no); box.append(head, cmd, where, warn, row); $('pcapprovals').append(box); shownApprovals.set(t.id, box);
  }
}
setInterval(() => { if (!document.hidden) refreshPcApprovals(); }, 4000);
const session = createVoiceSession({
  phone, onPhoneImage: showPhoneImage, pc, getDefaultFolder: () => $('pcfolder').value.trim(), onPcOutput: showPcOutput, onPcApproval: () => setTimeout(refreshPcApprovals, 300),
  recognition: {}, synth: speechSynthesis, makeUtterance: t => { const u = new SpeechSynthesisUtterance(t); u.rate = 1.02; return u; },
  send: chatSend, runBrain: brainRun, look: ({ question }) => lookNow(question), onLock: () => setUnlocked(false), onTranscript: addLog,
  onState: s => { $('vstate').textContent = s === 'off' ? 'off' : s === 'listening' ? 'listening — say "Ultron …"' : s; },
  onPending: task => { $('pending').hidden = !task; $('pendingtext').textContent = task ? `Run as engineering task: ${task}` : ''; },
});
function voiceOn() {
  if (!SR) { $('vstate').textContent = 'speech recognition is not supported in this browser (use Chrome or Edge)'; return; }
  rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = navigator.language || 'en-US';
  rec.onresult = ev => {
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i], text = r[0].transcript;
      if (r.isFinal) session.handleFinal(text); else session.handleInterim(text);
    }
  };
  rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { voiceOff(); $('vstate').textContent = 'microphone permission was denied'; } };
  rec.onend = () => { if (wantListening) { try { rec.start(); } catch { /* already started */ } } };   // browsers end sessions on silence
  wantListening = true; session.start(); try { rec.start(); } catch { /* ignore */ }
  $('mic').textContent = 'STOP LISTENING'; $('mic').setAttribute('aria-pressed', 'true');
}
function voiceOff() {
  wantListening = false; try { rec?.stop(); } catch { /* ignore */ } rec = null; session.stop();
  $('mic').textContent = 'START LISTENING'; $('mic').setAttribute('aria-pressed', 'false');
}
$('mic').addEventListener('click', () => (wantListening ? voiceOff() : voiceOn()));
function askTyped() {                                           // typed commands use the same path as spoken ones
  const v = $('ask').value.trim(); if (!v) return; $('ask').value = '';
  if (!wantListening) session.start();
  session.handleFinal(/^(?:ultron|zearn)\b/i.test(v) ? v : `zearn ${v}`);
}
$('asksend').addEventListener('click', askTyped);
$('ask').addEventListener('keydown', e => { if (e.key === 'Enter') askTyped(); });
$('pconfirm').addEventListener('click', () => session.confirmPending());
$('pcancel').addEventListener('click', () => session.handleFinal('zearn no'));
addEventListener('pagehide', voiceOff);
