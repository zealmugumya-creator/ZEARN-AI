/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 *
 * Phone commands for the ZEARN HUD. Pure parsing + a small client for the phone helper that runs on the owner's
 * own PC (server/scripts/phone-helper.mjs). The helper, not this file, enforces what is allowed; this file only
 * turns speech/typing into helper requests and reports results honestly.
 */

export const APPS = Object.freeze({
  whatsapp: 'com.whatsapp', chrome: 'com.android.chrome', messages: 'com.google.android.apps.messaging',
  camera: 'com.sec.android.app.camera', youtube: 'com.google.android.youtube', gmail: 'com.google.android.gm',
  maps: 'com.google.android.apps.maps', settings: 'com.android.settings', photos: 'com.google.android.apps.photos',
  gallery: 'com.sec.android.gallery3d', clock: 'com.sec.android.app.clockpackage', calculator: 'com.sec.android.app.popupcalculator',
});
const DANGEROUS = new Set(['send_sms', 'call', 'install', 'uninstall', 'shell', 'reboot', 'factory_reset']);
export const isDangerousAction = (a) => DANGEROUS.has(a);

/** Uganda-friendly: 0782 806 631 → +256782806631; +256… kept; anything else → null. */
export function normalizeNumber(raw) {
  const d = String(raw ?? '').replace(/[\s()-]/g, '');
  if (/^\+\d{8,15}$/.test(d)) return d;
  if (/^0\d{9}$/.test(d)) return `+256${d.slice(1)}`;
  if (/^256\d{9}$/.test(d)) return `+${d}`;
  return null;
}
const NUM = '(\\+?[\\d][\\d\\s-]{6,})';
const cleanBody = (s) => String(s).replace(/['’"`]/g, '').replace(/\s+/g, ' ').trim();

/** → { action, params, label } | { error } | null (not a phone command). Input has the wake word already removed. */
export function parsePhoneCommand(input) {
  const original = String(input ?? '').trim().replace(/[.!?]+$/g, '');
  const mentionsPhone = /\bphone\b/i.test(original);
  const t = original.replace(/\b(?:on |from |of )?(?:my |the )?phone\b/ig, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  let m;
  if ((m = new RegExp(`^(?:send (?:a |an )?(?:text|sms|message)(?: message)? to|text|sms|message)\\s+${NUM}\\s*(?:saying|that says|say|with the message|:|,)\\s*(.+)$`, 'i').exec(t))) {
    const number = normalizeNumber(m[1]);
    if (!number) return { error: 'I could not read that phone number.' };
    const text = cleanBody(m[2]);
    if (!text) return { error: 'What should the message say?' };
    return { action: 'send_sms', params: { number, text }, label: `text ${number}` };
  }
  if ((m = new RegExp(`^(?:call|ring)\\s+${NUM}$`, 'i').exec(t))) {
    const number = normalizeNumber(m[1]);
    return number ? { action: 'call', params: { number }, label: `call ${number}` } : { error: 'I could not read that phone number.' };
  }
  if ((m = new RegExp(`^dial\\s+${NUM}$`, 'i').exec(t))) {
    const number = normalizeNumber(m[1]);
    return number ? { action: 'dial', params: { number }, label: `open dialer for ${number}` } : { error: 'I could not read that phone number.' };
  }
  if (!mentionsPhone && !/^(?:take a )?screenshot$/.test(t) && !/^battery(?: level)?$/.test(t)) return null;
  if (/^(?:(?:what(?:'s| is) )?(?:the )?)?battery(?: level| percentage| left)?$|^how much battery(?: is left)?$|^(?:check )?battery$/.test(t)) return { action: 'battery', params: {}, label: 'battery' };
  if (/^(?:take a |show (?:me )?)?(?:the )?(?:screenshot|screen)$/.test(t)) return { action: 'screenshot', params: {}, label: 'screenshot' };
  if (/^(?:what(?:'s| is) )?(?:the )?(?:foreground|current|open) app$|^which app is open$/.test(t)) return { action: 'foreground', params: {}, label: 'current app' };
  if ((m = /^(?:go |press |tap )?(home|back)(?: button| key)?$/.exec(t))) return { action: 'key', params: { key: m[1].toUpperCase() }, label: `press ${m[1]}` };
  if ((m = /^open (?:the )?(?:app )?([a-z0-9. ]+?)(?: app)?$/.exec(t))) {
    const name = m[1].trim();
    const pkg = APPS[name] || (/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(name) ? name : null);
    return pkg ? { action: 'open_app', params: { package: pkg }, label: `open ${name}` } : { error: `I don't know the app "${name}" yet. Say its package name, like com.whatsapp.` };
  }
  if (/^(?:read |check )?(?:my )?notifications$/.test(t)) return { action: 'notifications', params: {}, label: 'notifications' };
  return null;
}

export function summarisePhoneResult(action, r = {}) {
  switch (action) {
    case 'battery': return `Battery is at ${r.level}%${r.charging ? ' and charging' : ''}.`;
    case 'foreground': return r.package ? `The app in front is ${r.package}.` : 'I could not tell which app is in front.';
    case 'screenshot': return 'Screenshot taken. It is on screen.';
    case 'notifications': return `You have ${r.count} notifications${r.packages?.length ? ` from ${r.packages.join(', ')}` : ''}.`;
    case 'send_sms': return 'The message is filled in on your phone. Check it, then press Send on the phone yourself.';
    case 'call': return 'Calling now.';
    case 'dial': case 'open_app': case 'key': case 'tap': case 'type_text': case 'swipe': return 'Done.';
    case 'reboot': return 'The phone is rebooting.';
    default: return 'Done.';
  }
}

export function createPhoneClient({ baseUrl = 'http://127.0.0.1:8765', getToken, fetchFn = (...a) => fetch(...a), timeoutMs = 90000 } = {}) {

  // Tell "helper not running / browser blocked it" apart from "helper reached but refused this site".
  async function explainUnreachable(err) {
    const site = (typeof location !== 'undefined' && location.origin) || 'this site';
    let reached = false;
    try { await fetchFn(`${baseUrl}/status`, { mode: 'no-cors', signal: AbortSignal.timeout(4000) }); reached = true; } catch { reached = false; }
    const base = 'I cannot reach the phone helper. ';
    if (reached) {
      return `${base}The helper is running, but it refused this page (${site}). Re-run the installer with --origin ${site} (or add it to ZEARN_PHONE_ORIGINS) and restart the helper.`;
    }
    const aborted = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return `${base}${aborted ? 'The helper did not answer in time. ' : ''}The browser could not connect to ${baseUrl}. Either the helper window is not open and "listening", or Chrome blocked local-network access: click the lock icon next to the address, open Site settings, and set "Local network access" (or "Insecure content") to Allow, then press Connect again.`;
  }
  async function call(path, body) {
    const token = getToken?.();
    if (!token) throw new Error('Phone helper is not connected. Enter its token in the PHONE panel.');
    let res;
    try {
      res = await fetchFn(`${baseUrl}${path}`, {
        method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) { throw new Error(await explainUnreachable(err)); }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) throw new Error('The phone helper rejected the token. Enter the newest one.');
    if (res.status === 202) return data;
    if (!res.ok) throw new Error(data.error || `phone helper error ${res.status}`);
    return data;
  }
  return {
    status: () => call('/status'),
    run: (action, params) => call('/action', { action, params }),
    approve: (id) => call('/approve', { id }),
    deny: (id) => call('/deny', { id }),
  };
}
