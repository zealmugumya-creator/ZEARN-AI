/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Hands-free voice for the ZEARN HUD. Pure parsing + a session loop whose browser dependencies (speech
 * recognition, speech synthesis, network) are injected, so everything here is unit-tested in Node.
 *
 * Safety rules baked in:
 *  - Wake word required (with a short follow-up window), so room chatter and TTS echo don't trigger anything.
 *  - Spoken coding tasks never start a brain run directly: they are proposed, shown on screen, and only run
 *    after an explicit "confirm" (voice or button) within a time limit. Misheard speech cannot execute work.
 *  - Code and long text are not read aloud; they stay on screen.
 */

import { parsePhoneCommand, summarisePhoneResult, isDangerousAction } from './phone.js';
import { parsePcCommand, summarisePcResult } from './pc.js';

export const WAKE_WORDS = Object.freeze(['ultron', 'zearn', 'zern', 'zearn', 'zurn']);
const FILLER = /^(?:hey|hi|ok|okay|yo)[\s,]+/i;

/** → { addressed, text } where text has the wake word stripped. */
export function stripWakeWord(raw, wake = WAKE_WORDS) {
  let t = String(raw ?? '').trim().replace(/\s+/g, ' ').replace(FILLER, '');
  const re = new RegExp(`^(?:${wake.join('|')})\\b[\\s,:.!?-]*`, 'i');
  if (re.test(t)) return { addressed: true, text: t.replace(re, '').trim() };
  return { addressed: false, text: String(raw ?? '').trim() };
}

const SELF_CODE = /^(?:write (?:some )?(?:unit )?tests?|write a test|run (?:the |all )?(?:unit )?(?:tests?|build))\b/i;
const BRAIN_VERBS = /^(?:build|create|make|develop|generate|fix|debug|refactor|implement|add)\b/i;
const CODE_NOUNS = /\b(app|application|website|site|page|component|api|endpoint|function|class|module|script|bug|error|tests?|build|project|repo|code|feature|server|database|form|cart)\b/i;

/** Classify a command (wake word already stripped). */
/** "What do you see", "look at this", "what am I holding": a question about the live camera. Needs "this/that/me/it" so "look at the tests" stays a PC request. */
const LOOK = /^(?:what (?:do|can) you see|what(?:'s| is) (?:in front of me|this|that|here|in (?:the|this) (?:picture|frame|image|room|camera))|(?:take a )?look(?: at (?:this|that|me|it))?|describe (?:what you see|this|that|the (?:scene|room|picture|frame))|what am i (?:holding|wearing|doing|showing you)|read (?:this|that)|who(?:'s| is) (?:this|here)|is anyone (?:there|here|behind me))$/;

export function classifyIntent(text, { defaultFolder = '' } = {}) {
  const t = String(text ?? '').trim().toLowerCase().replace(/[.!?,]+$/g, '');
  if (!t) return { intent: 'empty' };
  if (/^(?:stop|be quiet|quiet|shut up|silence|enough|cancel that)$/.test(t)) return { intent: 'stop' };
  if (/^(?:lock|lock (?:the )?(?:system|screen|hud)|go to sleep|sleep)$/.test(t)) return { intent: 'lock' };
  if (/^(?:confirm|yes confirm|yes,? (?:do it|run it|go ahead)|go ahead|proceed|do it)$/.test(t)) return { intent: 'confirm' };
  if (/^(?:deny|no|nope|never ?mind|don'?t|abort|cancel)$/.test(t)) return { intent: 'deny' };
  const phone = parsePhoneCommand(String(text));
  if (phone) return { intent: 'phone', phone };
  const pc = parsePcCommand(String(text), { defaultFolder });
  if (pc) return { intent: 'pc', pc };
  if (LOOK.test(t)) return { intent: 'look', question: String(text).trim().replace(/[.!?,]+$/g, '') };
  if (SELF_CODE.test(t) || (BRAIN_VERBS.test(t) && CODE_NOUNS.test(t.replace(BRAIN_VERBS, '')))) return { intent: 'brain', task: String(text).trim() };
  return { intent: 'chat' };
}

/** Make a model reply speakable: drop code, links, markdown; keep it short and end on a sentence. */
export function cleanForSpeech(markdown, { maxChars = 600 } = {}) {
  let t = String(markdown ?? '');
  const hadCode = /```/.test(t);
  t = t.replace(/```[\s\S]*?```/g, ' ').replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, 'a link')
    .replace(/^#{1,6}\s*/gm, '').replace(/[*_~>|]+/g, '').replace(/^\s*[-+]\s+/gm, '').replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ').trim();
  if (t.length > maxChars) {
    const cut = t.slice(0, maxChars), end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
    t = (end > maxChars * 0.4 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '')) + ' The rest is on screen.';
  }
  if (hadCode) t = `${t} I've put the code on screen.`.trim();
  return t;
}

/**
 * Turn the live /api/brain/runs event stream into one honest sentence. Only the closing `summary` event counts
 * ({ status, claim, failureReason, checksVerified }); a run is "completed" only if the server says so AND at
 * least one check was verified. No summary → we do not claim anything.
 */
export function summariseBrainOutcome(events) {
  const sum = [...(events || [])].reverse().find(e => e && e.type === 'summary' && e.summary)?.summary;
  const err = [...(events || [])].reverse().find(e => e && e.type === 'error');
  if (!sum) return err ? `The run hit an error: ${String(err.reason || '').slice(0, 140)}` : 'The run ended without a result, so I cannot say it worked.';
  const verified = Number(sum.checksVerified) || 0;
  if (sum.status === 'completed' && verified > 0) return `Completed. ${sum.claim || `${verified} check(s) passed.`}`;
  if (sum.status === 'completed') return 'The run finished but no check was verified, so I will not call it a success.';
  const why = String(sum.failureReason || sum.claim || '').slice(0, 160);
  return `The run ${sum.status || 'ended'}${why ? `: ${why}` : '.'}`;
}

/** Incremental SSE parser for the chat stream: feed(chunk) → array of text deltas. Ignores comments/[DONE]/junk. */
export function createSseTextParser() {
  let buf = '';
  return {
    feed(chunk) {
      buf += chunk;
      const parts = buf.split('\n\n'); buf = parts.pop() ?? '';
      const out = [];
      for (const part of parts) for (const line of part.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const raw = line.slice(5).trim();
        if (!raw || raw === '[DONE]') continue;
        try { const p = JSON.parse(raw); if (typeof p.text === 'string') out.push(p.text); } catch { /* ignore */ }
      }
      return out;
    },
  };
}

/** Pending brain task that must be confirmed within ttlMs. */
export function createConfirmGate({ ttlMs = 20000 } = {}) {
  let pending = null;
  return {
    propose(task, now = Date.now()) { pending = { task, expires: now + ttlMs }; return pending; },
    get pending() { return pending; },
    confirm(now = Date.now()) { const p = pending; pending = null; return p && now <= p.expires ? p.task : null; },
    cancel() { const had = !!pending; pending = null; return had; },
    expireIfStale(now = Date.now()) { if (pending && now > pending.expires) { pending = null; return true; } return false; },
  };
}

export function createVoiceSession({
  recognition, synth, makeUtterance, send, runBrain, look: lookFn = null, phone: phoneClient = null, pc: pcClient = null, getDefaultFolder = () => '', onPcOutput = () => {}, onPcApproval = () => {}, onPhoneImage = () => {}, onLock = () => {}, onTranscript = () => {}, onState = () => {},
  onPending = () => {}, now = () => Date.now(), followUpMs = 8000, maxCommandChars = 1000,
}) {
  const gate = createConfirmGate();
  let phonePending = null;                                  // { id, description, expires } waiting for a spoken/button confirm
  let state = 'off', awakeUntil = 0, busy = false;
  const setState = s => { if (s !== state) { state = s; onState(s); } };
  const say = (text, { show = true } = {}) => {
    if (show) onTranscript('zearn', text);
    const spoken = cleanForSpeech(text);
    if (!spoken) return;
    const u = makeUtterance(spoken);
    u.onend = () => { if (state === 'speaking') setState('listening'); };
    u.onerror = u.onend;
    setState('speaking'); synth.speak(u);
  };

  async function handleFinal(raw) {
    if (state === 'off' || busy) return;
    const t = now();
    if (gate.expireIfStale(t)) { onPending(null); }
    if (phonePending && t > phonePending.expires) { phonePending = null; onPending(null); }
    const { addressed, text } = stripWakeWord(raw);
    const inFollowUp = t < awakeUntil;
    if (!addressed && !inFollowUp) return;               // not for us
    const command = text.slice(0, maxCommandChars);
    awakeUntil = t + followUpMs;
    const { intent, task, phone, pc, question } = classifyIntent(command, { defaultFolder: getDefaultFolder() });
    if (intent === 'empty') { say('Yes?'); return; }
    onTranscript('you', command);
    if (intent === 'stop') { synth.cancel(); setState('listening'); return; }
    if (intent === 'lock') { synth.cancel(); onLock(); return; }
    if (intent === 'deny') {
      if (phonePending) { const id = phonePending.id; phonePending = null; onPending(null); await phoneClient?.deny(id).catch(() => {}); say('Cancelled.'); return; }
      if (gate.cancel()) { onPending(null); say('Cancelled.'); } return;
    }
    if (intent === 'phone') { await handlePhone(phone, t); return; }
    if (intent === 'pc') { await handlePc(pc); return; }
    if (intent === 'look') { await handleLook(question); return; }
    if (intent === 'confirm' && phonePending) {
      const item = phonePending; phonePending = null; onPending(null);
      await guarded(async () => { const r = await phoneClient.approve(item.id); say(summarisePhoneResult(item.action, r.result)); showImage(item.action, r.result); });
      return;
    }
    if (intent === 'confirm') {
      const approved = gate.confirm(t); onPending(null);
      if (!approved) { say('There is nothing waiting for confirmation, or it timed out.'); return; }
      await guarded(async () => { say(`Running: ${approved}`); say(await runBrain(approved)); });
      return;
    }
    if (intent === 'brain') {
      gate.propose(task, t); onPending(task);
      say(`I can run that as an engineering task: ${task}. Say confirm, or press the button, within 20 seconds.`);
      return;
    }
    await guarded(async () => say(await send(command)));
  }
  /**
   * PC tasks. Read-only ones run and report. A command is only REQUESTED: it waits for an on-screen Approve
   * button (never speech), and the result is spoken whenever the PC reports it.
   */
  async function handlePc(cmd) {
    if (cmd.error) { say(cmd.error); return; }
    if (!pcClient) { say('PC control is not available here. Open the Devices page to pair your PC.'); return; }
    await guarded(async () => {
      const device = await pcClient.pickDevice();
      if (!device.online && cmd.action !== 'status') say(`${device.name} looks offline. I will queue it, and it runs when the PC comes back.`);
      const kind = cmd.action === 'status' ? 'ping' : cmd.action === 'inspect' ? 'project.inspect' : 'command';
      const payload = cmd.action === 'inspect' ? { path: cmd.path } : cmd.action === 'command' ? { command: cmd.command, cwd: cmd.path } : undefined;
      const made = await pcClient.request(device, kind, payload);
      const finish = async (limit) => {
        const res = await pcClient.watch(made.task.id, { timeoutMs: limit });
        if (cmd.action !== 'status' && res.output) onPcOutput(res.output);
        say(summarisePcResult(cmd.action, res));
      };
      if (made.approvalRequired) {
        onPcApproval();
        say(`I asked ${device.name} to ${cmd.label}. It will not run until you press Approve in the PC panel.`);
        pcClient.watch(made.task.id, { timeoutMs: 10 * 60 * 1000 }).then((res) => {
          if (res.output) onPcOutput(res.output);
          say(summarisePcResult(cmd.action, res));
        }).catch(() => {});
        return;
      }
      await finish(cmd.action === 'status' ? 20000 : 60000);
    });
  }
  /** A question about the live camera. Sends one still image, only because the person asked. */
  async function handleLook(question) {
    if (!lookFn) { say('The camera is not available here. Open the Ultron screen and turn the camera on.'); return; }
    await guarded(async () => say(await lookFn({ question })));
  }
  const showImage = (action, result) => { if (action === 'screenshot' && result?.base64) onPhoneImage(result.base64); };
  async function handlePhone(cmd, t) {
    if (cmd.error) { say(cmd.error); return; }
    if (!phoneClient) { say('Phone control is not connected. Start the helper on your PC and enter its token in the phone panel.'); return; }
    await guarded(async () => {
      if (isDangerousAction(cmd.action)) say(`Check your PC console. It will show the exact action to ${cmd.label}, and you type the code there to allow it.`);
      const r = await phoneClient.run(cmd.action, cmd.params);
      if (r.needsApproval) {
        phonePending = { id: r.id, action: cmd.action, description: r.description, expires: t + (r.expiresInMs || 60000) };
        onPending(`PHONE: ${r.description}`);
        say(`I can do this on your phone: ${r.description}. Say confirm within a minute, or press the button.`);
        return;
      }
      say(summarisePhoneResult(cmd.action, r.result)); showImage(cmd.action, r.result);
    });
  }
  async function guarded(fn) {
    busy = true; setState('thinking');
    try { await fn(); } catch (e) { say(`Something went wrong: ${String(e.message || e).slice(0, 120)}`); }
    finally { busy = false; if (state === 'thinking') setState('listening'); }
  }

  return {
    get state() { return state; },
    get pendingTask() { return gate.pending?.task ?? phonePending?.description ?? null; },
    start() { setState('listening'); },
    stop() { synth.cancel(); gate.cancel(); phonePending = null; onPending(null); setState('off'); },
    handleFinal,
    /** Interim speech while ZEARN is talking: only an addressed "stop" interrupts (avoids echo self-interrupts). */
    handleInterim(raw) {
      if (state !== 'speaking') return;
      const { addressed, text } = stripWakeWord(raw);
      if ((addressed && classifyIntent(text).intent === 'stop') || /^(?:stop|quiet)$/i.test(String(raw).trim())) { synth.cancel(); setState('listening'); }
    },
    async confirmPending() { return handleFinal(`zearn confirm`); },
  };
}
