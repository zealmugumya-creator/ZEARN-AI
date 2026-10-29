/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

const fs = require('fs');
const path = require('path');

const TARGET = path.join(__dirname, '..', '..', 'Desktop', 'ZEARN-AI', 'server', 'index.js');
// For testing, use relative path
const candidates = [
  'C:\\Users\\HP\\Desktop\\ZEARN-AI\\server\\index.js',
  path.join(process.cwd(), 'index.js'),
  path.join(process.cwd(), '..', 'index.js'),
];

let filePath = null;
for (const c of candidates) {
  try { if (fs.existsSync(c)) { filePath = c; break; } } catch {}
}

if (!filePath) {
  console.log('Usage: node patch-index-js.cjs <path-to-index.js>');
  process.exit(1);
}

let js = fs.readFileSync(filePath, 'utf8');
console.log(`Patching: ${filePath} (${js.length} chars)`);

// FIX 1: Download route - add proper headers
const OLD_DL = `app.get('/api/files/download/:filename', (req, res) => {`;
const NEW_DL = `app.get('/api/files/download/:filename', (req, res) => {
  // CORS preflight
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGINS?.split(',')[0] || 'https://zearn-frontend.pages.dev');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length, Content-Type');`;

if (js.includes(OLD_DL) && !js.includes('Access-Control-Expose-Headers')) {
  js = js.replace(OLD_DL, NEW_DL);
  console.log('✅ FIX 1: Added CORS headers to download route');
} else {
  console.log('⚠️  FIX 1: Already applied or route not found');
}

// FIX 2: Ensure Content-Disposition uses attachment (not inline)
js = js.replace(
  /res\.setHeader\('Content-Disposition',\s*`inline;/g,
  "res.setHeader('Content-Disposition', `attachment;"
);

// FIX 3: Add Content-Length to download response
const OLD_STREAM = `res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');\n    fs.createReadStream(fp).pipe(res);`;
const NEW_STREAM = `res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    try { const st = fs.statSync(fp); res.setHeader('Content-Length', st.size); } catch {}
    fs.createReadStream(fp).pipe(res);`;
if (js.includes(OLD_STREAM)) {
  js = js.replace(OLD_STREAM, NEW_STREAM);
  console.log('✅ FIX 2: Added Content-Length to download response');
}

fs.writeFileSync(filePath, js, 'utf8');
console.log(`✅ Saved: ${filePath}`);
