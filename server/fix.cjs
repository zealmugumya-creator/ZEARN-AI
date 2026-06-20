const fs   = require('fs');
const path = require('path');

const files = [
  ['index.html',          '../client/index.html'],
  ['notebook.html',       '../client/notebook.html'],
  ['vision-panel.html',   '../client/vision-panel.html'],
  ['zearn-monitor.html',  '../client/zearn-monitor.html'],
  ['command-center.html', '../client/command-center.html'],
  ['mcp-panel.html',      '../client/mcp-panel.html'],
  ['admin.html',          '../client/admin.html'],
  ['network.html',        '../client/network.html'],
  ['sw.js',               '../client/sw.js'],
  ['manifest.json',       '../client/manifest.json'],
];

let ok = 0;
files.forEach(([src, dst]) => {
  const sp = path.join(__dirname, src);
  const dp = path.join(__dirname, dst);
  if (fs.existsSync(sp)) {
    fs.mkdirSync(path.dirname(dp), { recursive: true });
    fs.writeFileSync(dp, fs.readFileSync(sp));
    console.log('✅', src, '->', dst, '(', fs.readFileSync(sp).length, 'bytes )');
    ok++;
  } else {
    console.log('⚠  NOT FOUND:', sp);
  }
});

// Copy _headers and _redirects if present
['../_headers','../_redirects'].forEach(f => {
  const sp = path.join(__dirname, f);
  if (fs.existsSync(sp)) {
    const dp = path.join(__dirname, '../client', path.basename(f));
    fs.writeFileSync(dp, fs.readFileSync(sp));
    console.log('✅', path.basename(f), 'copied');
    ok++;
  }
});

console.log(`\n✅ ${ok} files written to client/`);

// Verification
const checks = {
  'index.html'          : 'openPage',
  'vision-panel.html'   : 'connectWebcam',
  'mcp-panel.html'      : 'loadServers',
  'admin.html'          : 'loadDashboard',
  'network.html'        : 'loadTopology',
  'command-center.html' : 'refreshAll',
};
console.log('\n=== Verification ===');
let allOk = true;
for (const [file, marker] of Object.entries(checks)) {
  const fp = path.join(__dirname, '../client', file);
  if (!fs.existsSync(fp)) { console.log('❌', file, 'MISSING'); allOk = false; continue; }
  const has = fs.readFileSync(fp, 'utf8').includes(marker);
  console.log(has ? '✅' : '❌', file, '->', marker);
  if (!has) allOk = false;
}

if (allOk) {
  console.log('\n🚀 Ready to deploy:');
  console.log('   git add -A');
  console.log('   git commit -m "feat: ZEARN OS v4.0 — complete platform"');
  console.log('   git push origin main --force');
} else {
  console.log('\n⚠  Some files missing — check server/ folder');
}
