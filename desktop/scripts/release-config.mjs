// Builds the extra Tauri config used ONLY for release builds (the ones people install and that update themselves).
// The updater PUBLIC key lives in desktop/updater-pubkey.txt. The matching private key exists only as the
// GitHub secret TAURI_SIGNING_PRIVATE_KEY, so only builds made by this repo's workflow can ever be installed.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const FEED = 'https://github.com/zealmugumya-creator/ZEARN-AI/releases/latest/download/latest.json';

export function buildReleaseConfig(version, pubkey) {
  if (!/^\d+\.\d+\.\d+$/.test(String(version))) throw new Error(`bad version: ${version}`);
  const key = String(pubkey || '').trim();
  if (!key) throw new Error('updater public key missing (desktop/updater-pubkey.txt)');
  return {
    version,
    bundle: { createUpdaterArtifacts: true },
    plugins: { updater: { pubkey: key, endpoints: [FEED], windows: { installMode: 'passive' } } },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const version = process.argv[2];
  const keyFile = path.join(here, '..', 'updater-pubkey.txt');
  if (!existsSync(keyFile)) { console.error('No desktop/updater-pubkey.txt yet, so no self-updating release can be built.'); process.exit(2); }
  const cfg = buildReleaseConfig(version, readFileSync(keyFile, 'utf8'));
  writeFileSync(path.join(here, '..', 'release.conf.json'), JSON.stringify(cfg, null, 2));
  console.log(`release.conf.json written for ${version}`);
}
