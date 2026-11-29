/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 * Compact ZEARN orb: a small window (opened by `companion.mjs orb`, or any browser) with the assistant's state,
 * wake-phrase voice, typed requests and on-screen approvals. Reuses the Ultron voice session and PC/phone clients.
 */
import { createVoiceSession, createSseTextParser } from './voice.js';
import { createPhoneClient } from './phone.js';
import { createHologram } from './hologram.js';
import { createPcClient, createPhoneRelayClient, createPhoneRouter } from './pc.js';

const API = 'https://zearn-backend.onrender.com';
let floatWin = null;                                   // the always-on-top window while floating
/** Elements move into the floating window, so look there first. */
const $ = (id) => floatWin?.document.getElementById(id) || document.getElementById(id);
const bodies = () => [document.body, floatWin?.document.body].filter(Boolean);
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* storage blocked */ } return null; };

export const greeting = (date = new Date()) => { const h = date.getHours(); return h < 12 ? 'Good morning!' : h < 18 ? 'Good afternoon!' : 'Good evening!'; };
/** Orb state shown to the person: approvals waiting beat everything except an error. */
export function orbState({ voice, approvals, working, error }) {
  if (error) return 'error';
  if (approvals > 0) return 'approval';
  if (working) return 'working';
  return voice === 'off' ? 'off' : voice;
}

/** Document Picture-in-Picture: Chrome and Edge 116+. It is the only way a web page gets a window that stays above other apps. */
export const floatSupported = (w = typeof window === 'undefined' ? undefined : window) => Boolean(w && 'documentPictureInPicture' in w);
export const FLOAT_SIZE = Object.freeze({ width: 380, height: 720 });
export const NO_FLOAT_HELP = 'This browser cannot float a window. Use Chrome or Edge (version 116 or newer). On any browser, Windows PowerToys "Always On Top" (Win+Ctrl+T) also keeps this window above others.';
/** The floating window starts empty, so the page's own styles are copied into it. */
export function copyStyles(fromDoc, toDoc) {
  for (const el of fromDoc.querySelectorAll('style')) toDoc.head.append(el.cloneNode(true));
  toDoc.documentElement.lang = fromDoc.documentElement.lang || 'en';
  const meta = toDoc.createElement('meta'); meta.name = 'viewport'; meta.content = 'width=device-width, initial-scale=1'; toDoc.head.append(meta);
}

function authHeaders() {
  const h = {};
  const t = store('z_token'), s = store('z_sid');
  if (t) h.Authorization = `Bearer ${t}`;
  if (/^g_[a-f0-9]{48}$/.test(s || '')) h['x-session-id'] = s;
  return h;
}

function init() {
  $('greet').textContent = greeting();
  /* Three looks, tap the figure to cycle: hologram (default), character, orb. */
  const STYLES = ['holo', 'char', 'orb'];
  let style = STYLES.includes(store('zearn_orb_style')) ? store('zearn_orb_style') : 'holo';
  const applyStyle = () => bodies().forEach((b) => { b.classList.toggle('holo', style === 'holo'); b.classList.toggle('char', style === 'char'); });
  applyStyle();
  $('avatar').addEventListener('click', () => { style = STYLES[(STYLES.indexOf(style) + 1) % STYLES.length]; applyStyle(); store('zearn_orb_style', style); });
  const holo = createHologram($('holo'), { getState: () => (floatWin?.document.body || document.body).dataset.s || 'idle', reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches });
  holo.start();

  let voiceState = 'off', approvals = 0, working = false, error = false;
  const paint = () => { const st = orbState({ voice: voiceState, approvals, working, error }); bodies().forEach((b) => { b.dataset.s = st; }); };
  const logEl = $('log');
  const addLog = (who, text) => {
    const row = document.createElement('div'); row.textContent = `${who === 'you' ? 'You' : 'ZEARN'}: ${String(text).slice(0, 300)}`;
    logEl.append(row); while (logEl.children.length > 8) logEl.firstChild.remove(); logEl.scrollTop = logEl.scrollHeight;
    $('status').textContent = String(text).slice(0, 120);
    error = who === 'zearn' && /^(?:Something went wrong|I cannot|Your PC could not)/.test(text); paint();
  };

  let convId = null, history = [];
  async function chatSend(message) {
    if (!convId) {
      const r = await fetch(`${API}/api/conversations`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ title: 'Orb' }), signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error(r.status === 401 ? 'open ZEARN and sign in or start a guest session first' : `server ${r.status}`);
      convId = (await r.json()).id;
    }
    const res = await fetch(`${API}/api/chat/${encodeURIComponent(convId)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ message, history: history.slice(-6) }), signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`server ${res.status}`);
    const parser = createSseTextParser(), dec = new TextDecoder(), reader = res.body.getReader(); let full = '';
    for (;;) { const { value, done } = await reader.read(); if (done) break; for (const t of parser.feed(dec.decode(value, { stream: true }))) full += t; }
    if (!full) throw new Error('empty reply');
    history.push({ role: 'user', content: message }, { role: 'model', content: full }); history = history.slice(-12);
    return full;
  }

  const pc = createPcClient({ base: API, getHeaders: authHeaders });
  const phone = createPhoneRouter({ relay: createPhoneRelayClient({ pc }), direct: createPhoneClient({ getToken: () => '' }), getMode: () => 'relay' });
  const shown = new Map();
  async function refreshApprovals() {
    let waiting = []; try { waiting = await pc.listAwaiting(); } catch { return; }
    const ids = new Set(waiting.map((t) => t.id));
    for (const [id, node] of shown) if (!ids.has(id)) { node.remove(); shown.delete(id); }
    for (const t of waiting) {
      if (shown.has(t.id)) continue;
      const box = document.createElement('div'); box.className = 'card';
      const head = document.createElement('div'); head.textContent = t.kind === 'command' ? `${t.device_name || 'PC'} wants to run:` : `${t.device_name || 'PC'} wants to do this on your phone:`;
      const cmd = document.createElement('pre'); cmd.textContent = t.kind === 'command' ? t.payload.command : (t.approval_summary || t.payload.action);
      const where = document.createElement('div'); where.className = 'note'; where.textContent = t.kind === 'command' ? `in ${t.payload.cwd || '(no folder)'}` : '';
      const chk = t.command_check || { notes: [] }; const warn = document.createElement('div'); warn.className = 'note'; warn.textContent = chk.blocked ? chk.reason : (chk.notes || []).map((n) => `Heads up: ${n}`).join(' ');
      const row = document.createElement('div'); row.className = 'row';
      const ok = document.createElement('button'); ok.className = 'b'; ok.type = 'button'; ok.textContent = 'Approve'; ok.disabled = Boolean(chk.blocked);
      const no = document.createElement('button'); no.className = 'b'; no.type = 'button'; no.textContent = 'Reject';
      ok.addEventListener('click', async () => { ok.disabled = no.disabled = true; const r = await pc.approve(t); if (r.status !== 200) warn.textContent = 'Could not approve (expired or changed).'; refreshApprovals(); });
      no.addEventListener('click', async () => { ok.disabled = no.disabled = true; await pc.reject(t.id); refreshApprovals(); });
      row.append(ok, no); box.append(head, cmd, where, warn, row); $('approvals').append(box); shown.set(t.id, box);
    }
    approvals = shown.size; paint();
  }
  setInterval(() => { if (!document.hidden || floatWin) refreshApprovals(); }, 4000);

  const session = createVoiceSession({
    recognition: {}, synth: speechSynthesis, makeUtterance: (t) => { const u = new SpeechSynthesisUtterance(t); u.rate = 1.02; return u; },
    send: chatSend, runBrain: async () => 'Engineering tasks run from the Ultron screen.', phone, pc,
    getDefaultFolder: () => store('zearn_pc_default_folder') || '', onPcOutput: (t) => { $('out').textContent = String(t).slice(0, 6000); $('out').hidden = false; },
    onPcApproval: () => setTimeout(refreshApprovals, 300), onLock: () => {}, onTranscript: addLog, onPhoneImage: () => {},
    onState: (s) => { voiceState = s; working = s === 'thinking'; $('mic-dot').textContent = s === 'off' ? 'mic off' : '● mic on'; paint(); },
  });

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, want = false;
  function micOn() {
    if (!SR) { $('status').textContent = 'Speech recognition needs Chrome or Edge. You can still type.'; return; }
    rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = navigator.language || 'en-US';
    rec.onresult = (ev) => { for (let i = ev.resultIndex; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) session.handleFinal(r[0].transcript); else session.handleInterim(r[0].transcript); } };
    rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { micOff(); $('status').textContent = 'Microphone permission was denied.'; } };
    rec.onend = () => { if (want) { try { rec.start(); } catch { /* already started */ } } };
    want = true; session.start(); try { rec.start(); } catch { /* ignore */ }
    $('mic').textContent = 'Mute'; $('mic').setAttribute('aria-pressed', 'true'); $('status').textContent = 'Listening. Say "Hey Zearn…"';
  }
  function micOff() { want = false; try { rec?.stop(); } catch { /* ignore */ } rec = null; session.stop(); $('mic').textContent = 'Listen'; $('mic').setAttribute('aria-pressed', 'false'); $('status').textContent = 'Mic is off.'; }
  $('mic').addEventListener('click', () => (want ? micOff() : micOn()));
  $('stop').addEventListener('click', () => { speechSynthesis.cancel(); });
  const sendTyped = () => { const v = $('ask').value.trim(); if (!v) return; $('ask').value = ''; if (!want) session.start(); session.handleFinal(/^(?:ultron|zearn|hey zearn)\b/i.test(v) ? v : `zearn ${v}`); };
  $('send').addEventListener('click', sendTyped); $('ask').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendTyped(); });
  addEventListener('pagehide', micOff);

  /* Float on top: move the whole orb UI into a Picture-in-Picture window. The voice session and mic stay in this page. */
  const mainEl = document.querySelector('main');
  const note = document.createElement('p'); note.className = 'note'; note.style.padding = '14px'; note.hidden = true;
  note.textContent = 'ZEARN is floating above your other windows. Keep this tab open (it can be minimised). Close the floating window to bring ZEARN back here.';
  document.body.append(note);
  const dockBack = () => { if (!floatWin) return; floatWin = null; document.body.insertBefore(mainEl, note); note.hidden = true; $('float').textContent = 'Float on top'; paint(); };
  async function floatToggle() {
    if (floatWin) { floatWin.close(); return; }
    if (!floatSupported()) { $('status').textContent = NO_FLOAT_HELP; return; }
    try {
      const w = await window.documentPictureInPicture.requestWindow({ ...FLOAT_SIZE });
      copyStyles(document, w.document); w.document.title = 'ZEARN';
      w.document.body.className = document.body.className; w.document.body.dataset.s = document.body.dataset.s || 'off';
      floatWin = w; w.document.body.append(mainEl); note.hidden = false; $('float').textContent = 'Dock back';
      w.addEventListener('pagehide', dockBack, { once: true });
      paint();
    } catch (e) { floatWin = null; $('status').textContent = `Could not float: ${String(e.message || e).slice(0, 100)}`; }
  }
  $('float').addEventListener('click', floatToggle);
  if (!floatSupported()) $('float').title = NO_FLOAT_HELP;
  refreshApprovals();
}

if (typeof document !== 'undefined' && document.getElementById('avatar')) init();
