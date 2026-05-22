/**
 * ZEARN AI — Final Frontend Writer
 * Run: node fix.cjs
 * Writes the complete merged frontend to client/index.html
 */
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const out = path.join(__dirname, '..', 'client', 'index.html');

fs.writeFileSync(out, html, 'utf8');

console.log('✅ ZEARN AI Final Frontend written to:', out);
console.log('   Size:', html.length, 'bytes');
console.log('   Voice selector:', html.includes('voice-select') ? 'YES ✅' : 'NO ❌');
console.log('   Auto-speak:', html.includes('auto-speak-btn') ? 'YES ✅' : 'NO ❌');
console.log('   TALK avatar:', html.includes('openAvatar') ? 'YES ✅' : 'NO ❌');
console.log('   Login/Auth:', html.includes('auth-screen') ? 'YES ✅' : 'NO ❌');
console.log('   Monitor panel:', html.includes('openMonitorLock') ? 'YES ✅' : 'NO ❌');
console.log('   PWA install:', html.includes('serviceWorker') ? 'YES ✅' : 'NO ❌');
console.log('   Connection fix:', html.includes('backendReady=true') ? 'YES ✅' : 'NO ❌');
console.log('\n🚀 Now run: cd .. && git add -A && git commit -m "feat: complete ZEARN AI" && git push origin main --force');
