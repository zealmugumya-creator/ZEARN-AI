import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const conf = JSON.parse(readFileSync(path.join(root, 'desktop/src-tauri/tauri.conf.json'), 'utf8'));
const caps = JSON.parse(readFileSync(path.join(root, 'desktop/src-tauri/capabilities/default.json'), 'utf8'));
const win = conf.app.windows[0];

test('the window is a frameless, transparent, always-on-top overlay that does not steal focus', () => {
  assert.equal(win.decorations, false);
  assert.equal(win.transparent, true);
  assert.equal(win.alwaysOnTop, true);
  assert.equal(win.focus, false);
  assert.equal(win.resizable, false);
});

test('CSP only allows the ZEARN backend, with no inline or remote scripts', () => {
  const csp = conf.app.security.csp;
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.match(csp, /connect-src https:\/\/zearn-backend\.onrender\.com/);
  assert.ok(!/unsafe-eval|script-src[^;]*unsafe-inline|\*/.test(csp), csp);
});

test('permissions are minimal: dragging and the opt-in autostart switch only', () => {
  const extra = caps.permissions.filter(p => p !== 'core:default');
  assert.deepEqual(extra.sort(), ['autostart:allow-disable', 'autostart:allow-enable', 'autostart:allow-is-enabled', 'core:window:allow-start-dragging'].sort());
});

test('the shared orb modules in desktop/ui/vendor match client/ultron', () => {
  execFileSync(process.execPath, [path.join(root, 'desktop/scripts/sync-ui.mjs'), '--check'], { stdio: 'pipe' });
});

test('window position is the only remembered state and autostart is never enabled by default', () => {
  const rs = readFileSync(path.join(root, 'desktop/src-tauri/src/main.rs'), 'utf8');
  assert.match(rs, /with_state_flags\(StateFlags::POSITION\)/);
  assert.ok(!/\.enable\(\)/.test(rs), 'autostart must only be switched on by the user from the UI');
  const js = readFileSync(path.join(root, 'desktop/ui/app.js'), 'utf8');
  assert.match(js, /Start with Windows is opt-in/);
  assert.ok(!/autostart\.enable\(\)\s*;?\s*$/m.test(js.split('$(\'autostart\').addEventListener')[0]), 'no enable() before the user ticks the box');
});

test('no wake-word claim: voice is push-to-talk only', () => {
  const js = readFileSync(path.join(root, 'desktop/ui/app.js'), 'utf8');
  assert.match(js, /push-to-talk only/);
  assert.ok(!/continuous\s*=\s*true/.test(js), 'no always-on recognition');
});

test('self-update: only signed releases, key is public-only, feed is this repo, nothing installs without a key', async () => {
  const { buildReleaseConfig, FEED } = await import(pathToFileURL(path.join(root, 'desktop/scripts/release-config.mjs')).href);
  const cfg = buildReleaseConfig('0.2.7', 'PUBKEYTEXT');
  assert.equal(cfg.bundle.createUpdaterArtifacts, true);
  assert.equal(cfg.plugins.updater.pubkey, 'PUBKEYTEXT');
  assert.deepEqual(cfg.plugins.updater.endpoints, [FEED]);
  assert.match(FEED, /^https:\/\/github\.com\/zealmugumya-creator\/ZEARN-AI\/releases\/latest\/download\/latest\.json$/);
  assert.throws(() => buildReleaseConfig('0.2.7', ''), /public key missing/);
  assert.throws(() => buildReleaseConfig('latest', 'k'), /bad version/);
  // the shipped config must not carry an updater section without a key, and the private key is never in the repo
  assert.equal(conf.plugins?.updater, undefined);
  const wf = readFileSync(path.join(root, '.github/workflows/desktop-windows.yml'), 'utf8');
  assert.match(wf, /secrets\.TAURI_SIGNING_PRIVATE_KEY/);
  const rs = readFileSync(path.join(root, 'desktop/src-tauri/src/main.rs'), 'utf8');
  assert.match(rs, /contains_key\("updater"\)/);
});

test('sign-in: token goes to the Windows credential store, never localStorage, and login is never bypassed', () => {
  const js = readFileSync(path.join(root, 'desktop/ui/app.js'), 'utf8');
  const rs = readFileSync(path.join(root, 'desktop/src-tauri/src/main.rs'), 'utf8');
  assert.match(rs, /fn secret_get/); assert.match(rs, /fn secret_set/); assert.match(rs, /fn secret_clear/);
  assert.match(js, /invoke\('secret_set'/);
  assert.ok(!/store\.set\(\s*['"](z_token|token)/.test(js), 'token must not be written to localStorage');
  assert.ok(!/password.*(store|localStorage)\.set/i.test(js), 'password must never be stored');
  assert.match(js, /Authorization: `Bearer \$\{authToken\}`/);
  assert.match(js, /\/api\/auth\/login/);
  assert.match(js, /res\.status === 401\) throw authError/);
});

test('phone helper runs hidden; approvals are native dialogs, never scriptable web UI', () => {
  const rs = readFileSync(path.join(root, 'desktop/src-tauri/src/main.rs'), 'utf8');
  const js = readFileSync(path.join(root, 'desktop/ui/app.js'), 'utf8');
  assert.match(rs, /creation_flags\(0x0800_0000\)/);                      // no console window
  assert.match(rs, /ZEARN_PHONE_CONFIRM", "stdio"/);
  assert.match(rs, /MessageDialogButtons::OkCancelCustom/);               // native Approve/Refuse
  assert.match(rs, /Command::new\("node"\)/);                             // fixed program, no user-supplied command
  assert.ok(!/fn phone_(approve|answer|confirm)/.test(rs), 'no command may let the web UI answer an approval');
  assert.ok(!/phone_(approve|answer|confirm)/.test(js));
  assert.match(rs, /stop_all\(&app\)/); assert.match(rs, /stop_all\(app\)/);   // stopped on exit and before an update installs
  const confirmJs = readFileSync(path.join(root, 'server/phone/stdioConfirm.js'), 'utf8');
  assert.match(confirmJs, /approved === true/);
  const wf = readFileSync(path.join(root, '.github/workflows/desktop-windows.yml'), 'utf8');
  assert.match(wf, /server\/phone\/\*\*/);
});

test('bundled helper files match server/phone (one implementation)', () => {
  execFileSync(process.execPath, [path.join(root, 'desktop/scripts/sync-ui.mjs'), '--check'], { stdio: 'pipe' });
  assert.equal(conf.bundle.resources['resources/helpers/'], 'helpers/');
});

test('web "Floating companion" opens the native app via zearn://, with install and browser fallbacks', () => {
  const page = readFileSync(path.join(root, 'client/index.html'), 'utf8');
  assert.match(page, /onclick="closeMoreMenu\(\);openNativeCompanion\(\)"[^>]*>[^<]*<span[^>]*>[^<]*<\/span>Floating companion/);
  assert.match(page, /window\.location\.href = 'zearn:\/\/open'/);
  assert.match(page, /releases\/latest/);
  assert.equal(readFileSync(path.join(root, 'server/index.html'), 'utf8'), page);
  assert.deepEqual(conf.plugins['deep-link'].desktop.schemes, ['zearn']);
  const rs = readFileSync(path.join(root, 'desktop/src-tauri/src/main.rs'), 'utf8');
  assert.ok(rs.indexOf('tauri_plugin_single_instance::init') < rs.indexOf('tauri_plugin_window_state::Builder'), 'single-instance must be registered first');
});

test('PC companion runs hidden with a fixed program, a validated pairing code and a fixed server address', () => {
  const rs = readFileSync(path.join(root, 'desktop/src-tauri/src/main.rs'), 'utf8');
  assert.match(rs, /fn companion_pair/);
  assert.match(rs, /is_ascii_alphanumeric\(\) \|\| c == '-'/);
  assert.match(rs, /const BACKEND: &str = "https:\/\/zearn-backend\.onrender\.com"/);
  assert.equal((rs.match(/Command::new\(/g) || []).length, 1, 'only one fixed process launcher');
  const wf = readFileSync(path.join(root, '.github/workflows/desktop-windows.yml'), 'utf8');
  assert.match(wf, /helpers\/scripts\/companion\.mjs/);
});

test('Ultron runs inside the companion: own window, same shared code, token never in localStorage', () => {
  const rs = readFileSync(path.join(root, 'desktop/src-tauri/src/main.rs'), 'utf8');
  assert.match(rs, /async fn open_ultron/);
  assert.match(rs, /generate_handler!\[open_ultron,/);
  assert.match(rs, /WebviewUrl::App\("ultron\.html"/);
  assert.deepEqual(caps.windows, ['main', 'ultron']);
  const html = readFileSync(path.join(root, 'desktop/ui/ultron.html'), 'utf8');
  assert.match(html, /src="\.\/ultron-desktop\.js"/);
  assert.ok(!/>GO TO</.test(html) && !/href="index\.html"/.test(html), 'web-only links must not ship in the app');
  const boot = readFileSync(path.join(root, 'desktop/ui/ultron-desktop.js'), 'utf8');
  assert.match(boot, /secret_get/);
  assert.ok(!/localStorage\.setItem/.test(boot), 'the login must stay in memory');
  const hud = readFileSync(path.join(root, 'client/ultron/hud.js'), 'utf8');
  assert.match(hud, /__zearnAuth/);
  const ui = readFileSync(path.join(root, 'desktop/ui/app.js'), 'utf8');
  assert.match(ui, /invoke\('open_ultron'\)/);
});

test('the Ultron window opens only from a deliberate click, never by itself', () => {
  const ui = readFileSync(path.join(root, 'desktop/ui/app.js'), 'utf8');
  const calls = ui.match(/open_ultron/g) || [];
  assert.equal(calls.length, 1);
  assert.match(ui, /\$\('ultron'\)\.addEventListener\('click'/);
});

test('the companion can run a ZEARN project locally, and the app offers it with an on-screen approval', () => {
  const ui = readFileSync(path.join(root, 'client/index.html'), 'utf8');
  assert.match(ui, /kind:'project\.run'/);
  assert.match(ui, /Run on my PC \(free\)/);
  assert.match(ui, /approval_required/);
  const pc = readFileSync(path.join(root, 'client/ultron/pc.js'), 'utf8');
  assert.match(pc, /t\.kind === 'project\.run'/);
  const bundled = readFileSync(path.join(root, 'desktop/src-tauri/resources/helpers/companion/projectRunner.js'), 'utf8');
  assert.match(bundled, /--ignore-scripts/);
});
