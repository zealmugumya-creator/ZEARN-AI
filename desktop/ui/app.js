// ZEARN floating companion UI. Talks to the existing ZEARN backend; there is no second brain here.
// Avatar states come from real activity only: waiting for a reply, speaking aloud, approvals waiting, errors.
import { createHologram } from './vendor/hologram.js';
import { createSseTextParser } from './vendor/voice.js';
import { createPcClient } from './vendor/pc.js';

const API = (() => { try { return localStorage.getItem('zearn_api') || 'https://zearn-backend.onrender.com'; } catch { return 'https://zearn-backend.onrender.com'; } })();
const $ = (id) => document.getElementById(id);
const tauri = window.__TAURI__ || {};
const invoke = tauri.core?.invoke ? (cmd, args) => tauri.core.invoke(cmd, args) : async () => {};
const appWindow = tauri.window?.getCurrentWindow ? tauri.window.getCurrentWindow() : null;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

// Session id (same format the web app uses) identifies this install; the signed-in token authenticates it.
function sessionId() {
  let s = store.get('z_sid');
  if (!/^g_[a-f0-9]{48}$/.test(s || '')) {
    s = 'g_' + Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');
    store.set('z_sid', s);
  }
  return s;
}
// The token is kept in memory and in Windows Credential Manager (via the app), never in localStorage.
let authToken = '';
const authHeaders = () => (authToken ? { 'x-session-id': sessionId(), Authorization: `Bearer ${authToken}` } : { 'x-session-id': sessionId() });

// ── state ────────────────────────────────────────────────────────────────
const SLEEP_AFTER_MS = 5 * 60 * 1000;
let state = 'idle', busy = false, speaking = false, approvals = 0, failed = false, lastActive = Date.now(), asleep = false;
const CHIP = { idle: 'Idle', listening: 'Listening', thinking: 'Thinking…', speaking: 'Speaking', approval: 'Approval waiting', error: 'Something went wrong', off: 'Sleeping' };
function paint() {
  state = asleep ? 'off' : failed ? 'error' : recognizing ? 'listening' : busy ? 'thinking' : speaking ? 'speaking' : approvals > 0 ? 'approval' : 'idle';
  document.body.dataset.s = state;
  $('chip').textContent = CHIP[state];
  const note = $('approvals-note');
  note.hidden = approvals === 0;
  if (approvals) note.textContent = `${approvals} request${approvals > 1 ? 's' : ''} waiting for your approval. Open Ultron (or the Devices page) to approve.`;
}
const holo = createHologram($('holo'), { getState: () => state, reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches });

// Rendering is paused whenever nobody can see it (orb mode, hidden, sleeping).
function syncRendering() {
  const show = !asleep && !document.hidden && document.body.dataset.mode !== 'orb';
  if (show && !holo.running) holo.start();
  if (!show && holo.running) { holo.stop(); holo.draw(0); }
}
function touch() { lastActive = Date.now(); if (asleep) { asleep = false; paint(); syncRendering(); } }
setInterval(() => { if (!asleep && Date.now() - lastActive > SLEEP_AFTER_MS && !busy && !speaking && !approvals) { asleep = true; paint(); syncRendering(); } }, 15000);
document.addEventListener('visibilitychange', syncRendering);

// ── window modes ─────────────────────────────────────────────────────────
// Keep the window inside the screen's work area so the expanded panel never covers the taskbar or leaves the screen.
function fitOnScreen() {
  const top = screen.availTop || 0, left = screen.availLeft || 0;
  const limitY = top + screen.availHeight, limitX = left + screen.availWidth;
  let x = window.screenX, y = window.screenY;
  if (y + window.outerHeight > limitY) y = limitY - window.outerHeight;
  if (x + window.outerWidth > limitX) x = limitX - window.outerWidth;
  x = Math.max(left, x); y = Math.max(top, y);
  if (Math.abs(x - window.screenX) > 1 || Math.abs(y - window.screenY) > 1) invoke('move_window', { x, y }).catch(() => {});
}
function setMode(mode, { native = true } = {}) {
  if (!['orb', 'avatar', 'expanded'].includes(mode)) return;
  document.body.dataset.mode = mode;
  store.set('zearn_mode', mode);
  if (native) invoke('set_mode', { mode }).then(() => setTimeout(fitOnScreen, 200)).catch(() => {});
  syncRendering();
  if (mode === 'expanded') { invoke('focus_window').catch(() => {}); setTimeout(() => $('ask').focus(), 50); }
}
tauri.event?.listen?.('zearn-mode', (e) => setMode(e.payload, { native: false }));

// Drag by the avatar itself; a click that does not move is a click.
const stage = $('stage');
let down = null;
stage.addEventListener('mousedown', (e) => { if (e.button === 0) down = { x: e.clientX, y: e.clientY, dragged: false }; });
window.addEventListener('mousemove', (e) => {
  if (!down || down.dragged) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) { down.dragged = true; appWindow?.startDragging?.().catch(() => {}); }
});
window.addEventListener('mouseup', () => { const d = down; down = null; if (d && !d.dragged) onClick(); });
function onClick() {
  touch();
  if (document.body.dataset.mode === 'orb') return setMode('avatar');
  invoke('focus_window').catch(() => {});
}
stage.addEventListener('dblclick', () => { touch(); setMode(document.body.dataset.mode === 'expanded' ? 'avatar' : 'expanded'); });
$('collapse').addEventListener('click', () => setMode('avatar'));
$('toorb').addEventListener('click', () => setMode('orb'));
$('aot').addEventListener('change', (e) => { store.set('zearn_aot', e.target.checked ? '1' : '0'); invoke('set_always_on_top', { on: e.target.checked }).catch(() => {}); });

// Start with Windows is opt-in: nothing is registered until the box is ticked.
const autostart = tauri.autostart;
if (autostart?.isEnabled) autostart.isEnabled().then((on) => { $('autostart').checked = Boolean(on); }).catch(() => {});
else $('autostart').disabled = true;
$('autostart').addEventListener('change', async (e) => {
  try { await (e.target.checked ? autostart.enable() : autostart.disable()); } catch { e.target.checked = !e.target.checked; addLog('zearn', 'Could not change the startup setting.'); }
});

// ── conversation (existing backend) ──────────────────────────────────────
const logEl = $('log');
function addLog(who, text) {
  const row = document.createElement('div'); row.className = who; row.textContent = `${who === 'you' ? 'You' : 'ZEARN'}: ${String(text).slice(0, 2000)}`;
  logEl.append(row); while (logEl.children.length > 30) logEl.firstChild.remove(); logEl.scrollTop = logEl.scrollHeight;
}
let convId = null, history = [];
async function chatSend(message) {
  if (!authToken) throw authError();
  if (!convId) {
    const r = await fetch(`${API}/api/conversations`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ title: 'Desktop companion' }), signal: AbortSignal.timeout(15000) });
    if (r.status === 401) throw authError();
    if (!r.ok) throw new Error(`server ${r.status}`);
    convId = (await r.json()).id;
  }
  const res = await fetch(`${API}/api/chat/${encodeURIComponent(convId)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ message, history: history.slice(-12) }) });
  if (res.status === 401) throw authError();
  if (!res.ok) throw new Error(`server ${res.status}`);
  const parser = createSseTextParser(), dec = new TextDecoder(), reader = res.body.getReader(); let full = '';
  for (;;) { const { value, done } = await reader.read(); if (done) break; for (const t of parser.feed(dec.decode(value, { stream: true }))) full += t; }
  if (!full) throw new Error('empty reply');
  history.push({ role: 'user', content: message }, { role: 'model', content: full }); history = history.slice(-12);
  return full;
}
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  // Code and long text stay on screen; only a short plain reply is read aloud.
  const plain = String(text).replace(/```[\s\S]*?```/g, ' code block ').replace(/[*_`#>]/g, '').trim();
  if (!plain || plain.length > 600) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(plain); u.rate = 1.02;
  u.onstart = () => { speaking = true; paint(); };
  u.onend = u.onerror = () => { speaking = false; paint(); };
  speechSynthesis.speak(u);
}
async function ask(message) {
  const text = String(message || '').trim(); if (!text || busy) return;
  touch(); failed = false; addLog('you', text); busy = true; paint();
  try { const reply = await chatSend(text); addLog('zearn', reply); busy = false; paint(); speak(reply); }
  catch (e) { if (e.needsLogin) { busy = false; await clearAuth(); paint(); return showSignin(true, 'Please sign in to continue.'); }
    busy = false; failed = true; addLog('zearn', `Something went wrong: ${e.message}`); paint(); setTimeout(() => { failed = false; paint(); }, 6000); }
}
$('send').addEventListener('click', () => { const v = $('ask').value; $('ask').value = ''; ask(v); });
$('ask').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('send').click(); } });
$('ultron').addEventListener('click', () => { touch(); invoke('open_ultron').catch((e) => addLog('zearn', `Could not open Ultron: ${e}`)); });
$('stop').addEventListener('click', () => { speechSynthesis?.cancel(); speaking = false; paint(); });

// ── sign-in (the server requires login; never bypassed) ──────────────────
function authError() { const e = new Error('Please sign in first.'); e.needsLogin = true; return e; }
function showSignin(on, msg) {
  $('signin').hidden = !on; $('signout').hidden = on; $('si-err').textContent = msg || '';
  if (on) { setMode('expanded'); setTimeout(() => $('si-user').focus(), 80); }
}
async function clearAuth() { authToken = ''; convId = null; history = []; try { await invoke('secret_clear'); } catch { /* ignore */ } }
async function restoreAuth() {
  try {
    const saved = await invoke('secret_get');
    if (!saved) return showSignin(true);
    const r = await fetch(`${API}/api/me`, { headers: { 'x-session-id': sessionId(), Authorization: `Bearer ${saved}` }, signal: AbortSignal.timeout(15000) });
    if (r.ok) { authToken = saved; showSignin(false); return; }
    if (r.status === 401) { await clearAuth(); return showSignin(true, 'Your session expired. Please sign in again.'); }
    showSignin(true, 'ZEARN could not check your session. Try again.');
  } catch { showSignin(true, 'Could not reach ZEARN. Check your connection.'); }
}
$('signin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('si-user').value.trim(), password = $('si-pass').value;
  if (!id || !password) return showSignin(true, 'Enter your details.');
  const body = { password };
  if (id.includes('@')) body.email = id; else if (/^\+?\d[\d\s-]{6,}$/.test(id)) body.phone = id; else body.username = id.toLowerCase().replace(/\s+/g, '.');
  $('si-go').disabled = true;
  try {
    const r = await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-session-id': sessionId() }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return showSignin(true, d.error || 'Sign-in failed.');
    if (d.requiresMFA) return showSignin(true, 'This account needs a second step that the companion does not support yet.');
    if (!d.token) return showSignin(true, 'Sign-in failed.');
    authToken = d.token; $('si-pass').value = '';
    try { await invoke('secret_set', { value: d.token }); } catch { addLog('zearn', 'Signed in, but the token could not be saved. You will sign in again next time.'); }
    showSignin(false); addLog('zearn', 'Signed in. How can I help?');
  } catch { showSignin(true, 'Could not reach ZEARN. Check your connection.'); }
  finally { $('si-go').disabled = false; }
});
$('signout').addEventListener('click', async () => {
  try { await fetch(`${API}/api/auth/logout`, { method: 'POST', headers: authHeaders() }); } catch { /* ignore */ }
  await clearAuth(); showSignin(true, 'Signed out.');
});

// ── voice: push-to-talk only ─────────────────────────────────────────────
// No wake word here. Browser speech recognition may not exist inside this window; if it does not, say so.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognizing = false, rec = null;
if (!SR) { $('mic-state').textContent = 'not available here'; $('mic').disabled = true; }
$('mic').addEventListener('click', () => {
  if (!SR) return;
  touch();
  if (recognizing) { try { rec?.stop(); } catch { /* ignore */ } return; }
  rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false; rec.continuous = false;
  rec.onstart = () => { recognizing = true; $('mic').setAttribute('aria-pressed', 'true'); $('mic-state').textContent = 'listening'; paint(); };
  rec.onresult = (ev) => { const t = ev.results?.[0]?.[0]?.transcript; if (t) ask(t); };
  rec.onerror = (ev) => { addLog('zearn', `Voice input problem: ${ev.error || 'unknown'}`); };
  rec.onend = () => { recognizing = false; $('mic').setAttribute('aria-pressed', 'false'); $('mic-state').textContent = 'mic off'; paint(); };
  try { rec.start(); } catch { recognizing = false; paint(); }
});

// ── approvals waiting (real backend state) ───────────────────────────────
const pc = createPcClient({ base: API, getHeaders: authHeaders });
async function pollApprovals() {
  if (document.hidden || asleep) return;
  try { approvals = (await pc.listAwaiting()).length; } catch { approvals = 0; }
  paint();
}
setInterval(pollApprovals, 8000);

// ── phone helper (runs hidden; approvals appear as Windows dialogs, never in this window) ──
const phoneBox = $('phonehelper'), phoneNote = $('phone-status');
let phoneTimer = null;
async function refreshPhone() {
  try {
    const st = await invoke('phone_status');
    if (!st) return;
    phoneNote.textContent = st.running ? `Running. ${st.tail?.length ? st.tail[st.tail.length - 1] : ''}` : (phoneBox.checked ? `Stopped. ${(st.tail || []).slice(-1)[0] || ''}` : '');
  } catch { /* not running inside the app */ }
}
async function setPhoneHelper(on) {
  store.set('zearn_phone_helper', on ? '1' : '0');
  try {
    if (on) { await invoke('phone_start'); phoneNote.textContent = 'Starting…'; }
    else { await invoke('phone_stop'); phoneNote.textContent = ''; }
  } catch (e) { phoneBox.checked = false; store.set('zearn_phone_helper', '0'); phoneNote.textContent = String(e); return; }
  clearInterval(phoneTimer); phoneTimer = on ? setInterval(refreshPhone, 5000) : null; setTimeout(refreshPhone, 1500);
}
phoneBox.addEventListener('change', (e) => setPhoneHelper(e.target.checked));
if (store.get('zearn_phone_helper') === '1') { phoneBox.checked = true; setPhoneHelper(true); }

// ── PC companion (the Devices page agent), also hidden. Commands are approved inside ZEARN, not here. ──
const pcBox = $('pcagent'), pcNote = $('pc-status'), pairForm = $('pair');
let pcTimer = null;
async function refreshPc() {
  try {
    const st = await invoke('companion_status');
    if (!st) return;
    const last = (st.tail || []).slice(-1)[0] || '';
    pcNote.textContent = st.running ? `Connected. ${last}` : (pcBox.checked ? last : '');
    pairForm.hidden = !(pcBox.checked && !st.running && (st.tail || []).some((l) => /not paired/i.test(l)));
    if (!pairForm.hidden) $('settings').open = true;
  } catch { /* not running inside the app */ }
}
async function setPc(on) {
  store.set('zearn_pc_agent', on ? '1' : '0');
  try {
    if (on) { await invoke('companion_start'); pcNote.textContent = 'Starting…'; }
    else { await invoke('companion_stop'); pcNote.textContent = ''; pairForm.hidden = true; }
  } catch (e) { pcBox.checked = false; store.set('zearn_pc_agent', '0'); pcNote.textContent = String(e); return; }
  clearInterval(pcTimer); pcTimer = on ? setInterval(refreshPc, 5000) : null; setTimeout(refreshPc, 1500);
}
pcBox.addEventListener('change', (e) => setPc(e.target.checked));
pairForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const code = $('pair-code').value.trim(); if (!code) return;
  $('pair-go').disabled = true;
  try { pcNote.textContent = (await invoke('companion_pair', { code })) || 'Paired.'; $('pair-code').value = ''; pairForm.hidden = true; await setPc(true); }
  catch (err) { pcNote.textContent = String(err); }
  finally { $('pair-go').disabled = false; }
});
if (store.get('zearn_pc_agent') === '1') { pcBox.checked = true; setPc(true); }

// ── automatic updates ────────────────────────────────────────────────────
// Signed updates only (the public key is baked into the app). Checks shortly after start and every 6 hours,
// and never installs while a reply, speech or voice input is in progress. Windows restarts the app by itself.
async function checkForUpdate() {
  if (busy || speaking || recognizing) return;
  try {
    const found = await invoke('check_update', { install: false });
    if (found.status !== 'available') return;
    addLog('zearn', `Updating ZEARN to ${found.version}. I'll restart in a moment.`);
    await invoke('check_update', { install: true });
  } catch (e) { /* offline or feed unavailable: try again at the next interval, never interrupt the user */ }
}
setTimeout(checkForUpdate, 20000);
setInterval(checkForUpdate, 6 * 60 * 60 * 1000);

// ── start ────────────────────────────────────────────────────────────────
$('aot').checked = store.get('zearn_aot') !== '0';
invoke('set_always_on_top', { on: $('aot').checked }).catch(() => {});
setMode(['orb', 'avatar', 'expanded'].includes(store.get('zearn_mode')) ? store.get('zearn_mode') : 'avatar');
paint(); syncRendering();
restoreAuth();
addLog('zearn', 'Hi. Double-click the avatar to open the conversation, or drag it anywhere.');
