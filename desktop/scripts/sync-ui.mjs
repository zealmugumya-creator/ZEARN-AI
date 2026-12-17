// Copies the shared orb modules from client/ultron into desktop/ui/vendor so the desktop shell and the
// web orb share ONE implementation of the hologram, SSE parsing and PC client. `--check` fails if stale.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILES = ['hologram.js', 'voice.js', 'pc.js', 'phone.js', 'hud.js', 'look.js', 'unlock.js'];
const check = process.argv.includes('--check');
// Windows checkouts may convert line endings; compare content, not newline style.
const norm = (t) => t.replace(/\r\n/g, '\n');
let stale = 0;
for (const f of FILES) {
  const src = readFileSync(path.join(root, 'client', 'ultron', f), 'utf8');
  const dst = path.join(root, 'desktop', 'ui', 'vendor', f);
  const same = existsSync(dst) && norm(readFileSync(dst, 'utf8')) === norm(src);
  if (same) continue;
  if (check) { console.error(`stale: desktop/ui/vendor/${f}`); stale++; continue; }
  mkdirSync(path.dirname(dst), { recursive: true });
  writeFileSync(dst, src);
  console.log(`synced ${f}`);
}

// hud.js imports ../vision-gesture.js, which resolves to desktop/ui/vision-gesture.js here.
// ultron.html is GENERATED from client/ultron.html so the desktop and web Ultron screens cannot drift:
// same markup, but the script is the desktop loader and the web-only "GO TO" links are replaced.
const copies = [
  [path.join(root, 'client', 'vision-gesture.js'), path.join(root, 'desktop', 'ui', 'vision-gesture.js'), (t) => t],
  [path.join(root, 'client', 'ultron.html'), path.join(root, 'desktop', 'ui', 'ultron.html'), (t) => {
    let out = t.replace('<script type="module" src="./ultron/hud.js"></script>', '<script type="module" src="./ultron-desktop.js"></script>');
    out = out.replace(/<section class="panel"><h2>GO TO<\/h2>[\s\S]*?<\/section>/, '<section class="panel"><h2>COMPANION</h2>\n      <div class="row" style="justify-content:flex-start"><button id="relock" type="button">LOCK</button></div>\n      <div style="color:var(--dim);margin-top:6px;font-size:12px">This is Ultron running inside the ZEARN Companion. Close this window to go back to the small avatar.</div>\n    </section>');
    if (!out.includes('ultron-desktop.js') || out.includes('>GO TO<')) throw new Error('ultron.html transform failed: client/ultron.html changed shape');
    return out;
  }],
];
for (const [from, dst, fn] of copies) {
  const src = fn(readFileSync(from, 'utf8'));
  if (existsSync(dst) && norm(readFileSync(dst, 'utf8')) === norm(src)) continue;
  if (check) { console.error(`stale: ${path.relative(root, dst)}`); stale++; continue; }
  writeFileSync(dst, src);
  console.log(`synced ${path.relative(root, dst)}`);
}

// The phone helper (dependency-free Node code) is bundled with the app and run hidden in the background,
// so there is one implementation: server/phone + server/scripts/phone-helper.mjs. Needs Node on the PC.
const HELPERS = path.join(root, 'desktop', 'src-tauri', 'resources', 'helpers');
const jsIn = (dir) => readdirSync(path.join(root, 'server', dir)).filter((f) => f.endsWith('.js')).map((f) => [`server/${dir}/${f}`, `${dir}/${f}`]);
const helperFiles = [
  ['server/scripts/phone-helper.mjs', 'scripts/phone-helper.mjs'],
  ['server/scripts/companion.mjs', 'scripts/companion.mjs'],
  ...jsIn('phone'),
  ...jsIn('companion'),
  ['server/devices/commandPolicy.js', 'devices/commandPolicy.js'],
  ['server/devices/devicePolicy.js', 'devices/devicePolicy.js'],
];
const pkg = JSON.stringify({ type: 'module', private: true }, null, 2) + '\n';
for (const [from, to] of [...helperFiles.map(([a, b]) => [path.join(root, a), b]), [null, 'package.json']]) {
  const src = from ? readFileSync(from, 'utf8') : pkg;
  const dst = path.join(HELPERS, to);
  if (existsSync(dst) && norm(readFileSync(dst, 'utf8')) === norm(src)) continue;
  if (check) { console.error(`stale: desktop/src-tauri/resources/helpers/${to}`); stale++; continue; }
  mkdirSync(path.dirname(dst), { recursive: true });
  writeFileSync(dst, src);
  console.log(`synced helpers/${to}`);
}
process.exit(stale ? 1 : 0);
