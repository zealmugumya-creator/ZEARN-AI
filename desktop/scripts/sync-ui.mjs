// Copies the shared orb modules from client/ultron into desktop/ui/vendor so the desktop shell and the
// web orb share ONE implementation of the hologram, SSE parsing and PC client. `--check` fails if stale.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILES = ['hologram.js', 'voice.js', 'pc.js', 'phone.js'];
const check = process.argv.includes('--check');
let stale = 0;
for (const f of FILES) {
  const src = readFileSync(path.join(root, 'client', 'ultron', f), 'utf8');
  const dst = path.join(root, 'desktop', 'ui', 'vendor', f);
  const same = existsSync(dst) && readFileSync(dst, 'utf8') === src;
  if (same) continue;
  if (check) { console.error(`stale: desktop/ui/vendor/${f}`); stale++; continue; }
  mkdirSync(path.dirname(dst), { recursive: true });
  writeFileSync(dst, src);
  console.log(`synced ${f}`);
}
process.exit(stale ? 1 : 0);
