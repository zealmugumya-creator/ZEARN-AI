/**
 * ZEARN AI — Build Script (fix.cjs)
 * Copies all HTML/JS client files from server/ (source of truth) → client/ (Cloudflare Pages)
 * Also stamps a unique build version into sw.js to force cache bust on every deploy
 * Run: node fix.cjs  (from the server/ directory)
 */
const fs   = require('fs');
const path = require('path');

// ── Stamp unique build version into sw.js ────────────────────
// This forces every user's browser to download the new SW and
// immediately take over — killing stale cached pages permanently.
const BUILD = Date.now().toString(36); // e.g. "lzxy4q8"
const swSrc = path.join(__dirname, 'sw.js');
if (fs.existsSync(swSrc)) {
  let swText = fs.readFileSync(swSrc, 'utf8');
  swText = swText.replace('__BUILD__', BUILD);
  // Write stamped version directly to client/ (not server/ — keep __BUILD__ in server/ as template)
  const swDst = path.join(__dirname, '../client/sw.js');
  fs.mkdirSync(path.dirname(swDst), { recursive: true });
  fs.writeFileSync(swDst, swText);
  console.log(`✅ sw.js stamped with build ${BUILD} → client/sw.js`);
}

const files = [
  ['index.html',          '../client/index.html'],
  ['notebook.html',       '../client/notebook.html'],
  ['vision-panel.html',   '../client/vision-panel.html'],
  ['zearn-monitor.html',  '../client/zearn-monitor.html'],
  ['command-center.html', '../client/command-center.html'],
  ['mcp-panel.html',      '../client/mcp-panel.html'],
  ['admin.html',          '../client/admin.html'],
  ['network.html',        '../client/network.html'],
  ['zearn-living.html',   '../client/zearn-living.html'],
  ['zearn-home.html',     '../client/zearn-home.html'],
  ['zearn-console.html',  '../client/zearn-console.html'],
  ['manifest.json',       '../client/manifest.json'],
  // sw.js already written above with build stamp — skip here
];

let ok = 1; // already counted sw.js
files.forEach(([src, dst]) => {
  const sp = path.join(__dirname, src);
  const dp = path.join(__dirname, dst);
  if (fs.existsSync(sp)) {
    fs.mkdirSync(path.dirname(dp), { recursive: true });
    // Warn loudly when this copy would shrink a client page by more than 5% (a stale server copy
    // would replace newer content). Behaviour is unchanged; `npm run pages:check` gives the full report.
    if (fs.existsSync(dp)) {
      const before = fs.statSync(dp).size, after = fs.statSync(sp).size;
      if (before > 0 && (before - after) / before > 0.05) {
        console.log(`⚠  OVERWRITING A LARGER PAGE: ${dst} is ${before} bytes, ${src} is ${after}. Check the server copy is the newer one.`);
      }
    }
    fs.copyFileSync(sp, dp);
    console.log('✅', src, '->', dst, `(${fs.statSync(sp).size} bytes)`);
    ok++;
  } else {
    console.log('⚠  NOT FOUND:', sp);
  }
});

// Copy _headers and _redirects
['_headers', '_redirects'].forEach(f => {
  const sp = path.join(__dirname, '..', f);
  if (fs.existsSync(sp)) {
    const dp = path.join(__dirname, '../client', f);
    fs.copyFileSync(sp, dp);
    console.log('✅', f, '→ client/');
    ok++;
  }
});

// Sync PWA icons (server/icons is source of truth) → client/icons so the
// installable app always ships its icon set. Without these the manifest's
// 192/512 icons 404 and browsers refuse to show the Install prompt.
const iconSrc = path.join(__dirname, 'icons');
if (fs.existsSync(iconSrc)) {
  const iconDst = path.join(__dirname, '../client/icons');
  fs.mkdirSync(iconDst, { recursive: true });
  let icons = 0;
  for (const f of fs.readdirSync(iconSrc)) {
    if (f.endsWith('.png')) { fs.copyFileSync(path.join(iconSrc, f), path.join(iconDst, f)); icons++; }
  }
  console.log(`✅ ${icons} PWA icons → client/icons/`);
  ok += icons;
}

console.log(`\n✅ ${ok} files written to client/`);

// ── Quick verification ────────────────────────────────────────
const checks = {
  'index.html':          'openPage',
  'vision-panel.html':   'connectWebcam',
  'notebook.html':       'renderSources',
  'zearn-monitor.html':  'loadStats',
  'command-center.html': 'refreshAll',
  'mcp-panel.html':      'loadServers',
  'admin.html':          'loadDashboard',
  'network.html':        'loadTopology',
  'zearn-living.html':   'enterKnowledge',
  'zearn-home.html':     'openSettings',
  'sw.js':               'SW_VERSION',
};

console.log('\n=== Verification ===');
let allOk = true;
for (const [file, marker] of Object.entries(checks)) {
  const fp = path.join(__dirname, '../client', file);
  if (!fs.existsSync(fp)) { console.log('❌', file, 'MISSING'); allOk = false; continue; }
  const has = fs.readFileSync(fp, 'utf8').includes(marker);
  console.log(has ? '✅' : '❌', file, '→', marker);
  if (!has) allOk = false;
}

if (allOk) {
  console.log('\n🚀 All checks passed. Ready to deploy:');
  console.log('   git add -A');
  console.log('   git commit -m "feat: ZEARN OS update"');
  console.log('   git push origin main --force');
} else {
  console.log('\n⚠  Some checks failed — review above before pushing');
}
