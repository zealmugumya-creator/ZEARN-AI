// Copies the shared orb modules from client/ultron into desktop/ui/vendor so the desktop shell and the
// web orb share ONE implementation of the hologram, SSE parsing and PC client. `--check` fails if stale.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILES = ['hologram.js', 'voice.js', 'pc.js', 'phone.js'];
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
