/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

const fs = require('fs');

// This script patches index.html with:
// 1. zearnDownload() blob download function
// 2. Fixed file card (no raw XML preview, proper buttons)
// 3. Claude-style organized layout

const args = process.argv.slice(2);
const filePath = args[0];
if (!filePath || !fs.existsSync(filePath)) {
  console.error('Usage: node patch-index-html.cjs <path-to-index.html>');
  process.exit(1);
}

let html = fs.readFileSync(filePath, 'utf8');
console.log(`Patching: ${filePath} (${html.length} chars)`);

// ── FIX 1: Add zearnDownload blob function + CSS ───────────────────────────
const ZEARN_DL_FN = `
/* ══ ZEARN BLOB DOWNLOAD ══════════════════════════════════════════ */
async function zearnDownload(url, filename) {
  const btn = event && event.currentTarget;
  const origText = btn ? btn.textContent : '';
  try {
    if (btn) { btn.textContent = '⏳ Downloading...'; btn.disabled = true; }
    const resp = await fetch(url, { method: 'GET', mode: 'cors' });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const blob = await resp.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    if (btn) {
      btn.textContent = '✅ Downloaded!';
      setTimeout(() => { btn.textContent = origText; btn.disabled = false; }, 2500);
    }
  } catch(e) {
    console.error('[zearnDownload]', e);
    if (btn) { btn.textContent = '❌ Retry'; btn.disabled = false; }
    window.open(url, '_blank');
  }
}
/* ══ END ZEARN BLOB DOWNLOAD ══════════════════════════════════════ */
`;

if (!html.includes('async function zearnDownload')) {
  // Insert before </script> at end of file
  const lastScript = html.lastIndexOf('</script>');
  if (lastScript !== -1) {
    html = html.slice(0, lastScript) + ZEARN_DL_FN + '\n' + html.slice(lastScript);
    console.log('✅ FIX 1: Added zearnDownload() blob function');
  }
}

// ── FIX 2: Fix file card download - replace <a href> with button onclick ──
// Pattern: the file card anchor tag that does href download
html = html.replace(
  /href=["']\$\{API\}\$\{p\.download_url\}["']\s+download=["']\$\{p\.filename\}["']\s+target=["']_blank["']/g,
  'href="javascript:void(0)" onclick="zearnDownload(apiUrl(p.download_url),p.filename)"'
);
html = html.replace(
  /href=["']#["']\s+onclick=["'].*?apiUrl.*?["']/g,
  'href="javascript:void(0)" onclick="zearnDownload(apiUrl(p.download_url),p.filename)"'
);
console.log('✅ FIX 2: Fixed file card download button');

// ── FIX 3: Fix artifact panel apDownload to use blob ──────────────────────
html = html.replace(
  /function apDownload\(\)\s*\{[\s\S]*?(?:link\.click\(\)|link\?\.click\(\))[\s\S]*?\}/,
  `function apDownload() {
  const link = document.getElementById('ap-dl-link');
  if (!link) return;
  const cur = AP && AP.history && AP.history[AP.current || 0];
  const fname = (cur && cur.filename) || link.download || 'zearn_file';
  zearnDownload(link.href, fname);
}`
);
console.log('✅ FIX 3: Fixed apDownload() to use blob');

// ── FIX 4: Fix DOCX preview showing raw XML ────────────────────────────────
// The preview_text being sent to the file card is the systemPrompt XML
// We need to intercept and clean it in the SSE handler
// Find where preview_text is rendered in file card
html = html.replace(
  /\$\{p\.preview_text \? `<div class="file-card-preview">/,
  `\${p.preview_text && !p.preview_text.includes('<w:') ? \`<div class="file-card-preview">`
);
html = html.replace(
  /\$\{p\.preview_text\.slice\(0,300\)/,
  '${p.preview_text.replace(/<[^>]+>/g,"").slice(0,300)'
);
console.log('✅ FIX 4: Fixed preview to strip XML tags');

// ── FIX 5: Add organized file card CSS (Claude-style) ─────────────────────
const CARD_CSS = `
/* ══ CLAUDE-STYLE FILE CARD ═══════════════════════════════════════ */
.zearn-file-card {
  background: rgba(0,212,255,.05);
  border: 1px solid rgba(0,212,255,.18);
  border-radius: 12px;
  overflow: hidden;
  margin-top: 12px;
  max-width: 480px;
  box-shadow: 0 2px 12px rgba(0,0,0,.3);
}
.zfc-topbar {
  background: rgba(0,0,0,.3);
  padding: 10px 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid rgba(0,212,255,.1);
}
.zfc-icon { font-size: 24px; flex-shrink: 0; }
.zfc-info { flex: 1; overflow: hidden; }
.zfc-name {
  font-weight: 700; font-size: 12px; color: #e0f0ff;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.zfc-meta { font-size: 10px; color: rgba(0,212,255,.45); margin-top: 2px; }
.zfc-preview-area {
  padding: 10px 14px;
  background: rgba(0,0,0,.2);
  border-bottom: 1px solid rgba(0,212,255,.06);
  max-height: 120px;
  overflow: hidden;
  font-size: 11px;
  color: rgba(255,255,255,.5);
  font-family: monospace;
  line-height: 1.6;
  white-space: pre-wrap;
  transition: max-height .3s;
}
.zfc-preview-area.expanded { max-height: 280px; overflow: auto; }
.zfc-preview-area.hidden { display: none; }
.zfc-actions {
  display: flex;
  gap: 8px;
  padding: 10px 14px;
  flex-wrap: wrap;
  align-items: center;
}
.zfc-dl {
  background: linear-gradient(135deg, #00d4ff, #0077bb);
  color: #fff; font-weight: 700; font-size: 11px;
  padding: 7px 18px; border-radius: 18px;
  border: none; cursor: pointer;
  display: inline-flex; align-items: center; gap: 5px;
  transition: opacity .15s; letter-spacing: .04em;
}
.zfc-dl:hover { opacity: .85; }
.zfc-dl:disabled { opacity: .5; cursor: wait; }
.zfc-sec {
  background: rgba(255,255,255,.07);
  color: rgba(255,255,255,.65); font-size: 11px;
  padding: 7px 14px; border-radius: 18px;
  border: 1px solid rgba(255,255,255,.1);
  cursor: pointer; transition: background .15s;
}
.zfc-sec:hover { background: rgba(255,255,255,.12); color: #fff; }
/* ══ END CLAUDE-STYLE FILE CARD ════════════════════════════════════ */
`;

if (!html.includes('.zearn-file-card {')) {
  html = html.replace('</style>', CARD_CSS + '\n</style>');
  console.log('✅ FIX 5: Added Claude-style file card CSS');
}

// ── FIX 6: Replace old file card HTML template with new organized one ──────
// Find the old file card construction in the SSE handler
const OLD_CARD_START = "const card  = document.createElement('div');\n            card.className = 'file-card';";
const NEW_CARD = `const card = document.createElement('div');
            card.className = 'zearn-file-card';
            const prevTxt = (p.preview_text || '').replace(/<[^>]+>/g, '').trim().slice(0, 400);
            const dlUrl = apiUrl(p.download_url);
            const ext = (p.format || '').toUpperCase();
            const kb  = p.size_bytes ? (p.size_bytes/1024).toFixed(1)+' KB' : '';
            const FICONS = {pdf:'📄',docx:'📝',xlsx:'📊',pptx:'📑',csv:'📋',json:'🔧',xml:'📰',md:'📓',txt:'📃',zip:'📦'};
            const ficon = FICONS[p.format] || '📄';
            card.innerHTML = \`
              <div class="zfc-topbar">
                <span class="zfc-icon">\${ficon}</span>
                <div class="zfc-info">
                  <div class="zfc-name">\${p.filename}</div>
                  <div class="zfc-meta">\${ext}\${kb ? ' · '+kb : ''} · expires in 72h</div>
                </div>
              </div>
              \${prevTxt ? \`<div class="zfc-preview-area" id="prev-\${p.file_id}">\${prevTxt}</div>\` : ''}
              <div class="zfc-actions">
                <button class="zfc-dl" onclick="zearnDownload('\${dlUrl}','\${p.filename}')">⬇ Download \${ext}</button>
                \${prevTxt ? \`<button class="zfc-sec" onclick="document.getElementById('prev-\${p.file_id}').classList.toggle('expanded')">👁 Preview</button>\` : ''}
                <button class="zfc-sec" onclick="apSetContent({title:'\${p.filename}',content:prevTxt,type:'\${p.format}',format:'\${p.format}',filename:'\${p.filename}',download_url:'\${p.download_url}',size_bytes:\${p.size_bytes||0}})">📋 Workspace</button>
              </div>
            \`;`;

if (html.includes(OLD_CARD_START)) {
  // Replace from card creation to card.innerHTML end
  const cardStart = html.indexOf(OLD_CARD_START);
  const cardInnerEnd = html.indexOf('`;', cardStart) + 2;
  html = html.slice(0, cardStart) + NEW_CARD + html.slice(cardInnerEnd);
  console.log('✅ FIX 6: Replaced file card with Claude-style organized layout');
} else {
  console.log('⚠️  FIX 6: Old card template not found — may already be updated');
}

fs.writeFileSync(filePath, html, 'utf8');
console.log(`\n✅ All fixes applied to ${filePath}`);
console.log(`New size: ${html.length} chars`);
