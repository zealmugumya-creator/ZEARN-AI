const fs=require('fs'),path=require('path');

// Write main frontend
const src=path.join(__dirname,'index.html');
const out=path.join(__dirname,'..','client','index.html');
fs.writeFileSync(out, fs.readFileSync(src));
console.log('✅ index.html written:', fs.readFileSync(src).length,'bytes');

// Write notebook
const nbSrc=path.join(__dirname,'notebook.html');
const nbOut=path.join(__dirname,'..','client','notebook.html');
if(fs.existsSync(nbSrc)){
  fs.writeFileSync(nbOut, fs.readFileSync(nbSrc));
  console.log('✅ notebook.html written:', fs.readFileSync(nbSrc).length,'bytes');
} else {
  console.log('⚠ notebook.html not found in server/ - copy it there first');
}

console.log('\n🚀 cd .. && git add -A && git commit -m "feat: ZEARN Notebook - NotebookLM features" && git push origin main --force');
