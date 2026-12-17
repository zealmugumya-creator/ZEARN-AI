// Loads the shared Ultron HUD inside the companion. The login is read from Windows Credential Manager
// (via the app) and kept in memory only; it is never written to localStorage.
const invoke = window.__TAURI__?.core?.invoke ? (c, a) => window.__TAURI__.core.invoke(c, a) : async () => '';
let token = '';
try { token = (await invoke('secret_get')) || ''; } catch { token = ''; }
const sid = (() => { try { return localStorage.getItem('z_sid') || ''; } catch { return ''; } })();
globalThis.__zearnAuth = () => {
  const h = {};
  if (token) h.Authorization = `Bearer ${token}`;
  if (/^g_[a-f0-9]{48}$/.test(sid)) h['x-session-id'] = sid;
  return h;
};
if (!token) {
  const hint = document.getElementById('hint');
  if (hint) hint.textContent = 'You are not signed in. Close this window, sign in on the companion, then open Ultron again.';
}
await import('./vendor/hud.js');
