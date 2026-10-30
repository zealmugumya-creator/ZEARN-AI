import { assembleContext } from '/home/claude/zearn-ai/server/contextEngine.js';
import { normalizeFacts } from '/home/claude/zearn-ai/server/knowledgeLoader.js';
import fs from 'fs';
const parsed = JSON.parse(fs.readFileSync('/home/claude/zearn-ai/knowledge/122_testing_quality_engineering.json','utf8'));
const arr = normalizeFacts(parsed,'122_testing_quality_engineering.json').slice(0,6).map(f=>({...f,source:'122_testing_quality_engineering.json'}));
const r = await assembleContext({
  message:'Build me a REST API in Node with tests and fix the bug where login fails',
  mode:'code', sessionId:'s', history:[{role:'user',content:'hi'},{role:'assistant',content:'hello'}],
  userProfile:{name:'Zeal'}, knowledge:arr,
  runtimeStatus:[{name:'Groq',configured:true,status:'ready'},{name:'Gemini',configured:true,status:'ready'},{name:'Mistral',configured:true,status:'ready'}],
  latestSelfAudit:{checkedAt:new Date().toISOString(),passed:true},
});
const SYS_MAX=3200;
const trim = p => p.length<=SYS_MAX?p:p.slice(0,SYS_MAX-150)+'\n[...]\n'+p.slice(-150);
const base=r.systemPrompt;
console.log('facts used:',arr.length,'avg chars',Math.round(arr.reduce((a,f)=>a+f.fact.length,0)/arr.length));
console.log('assembleContext output chars:',base.length,'(cap',SYS_MAX+')');
// simulate what index.js appends afterwards: memory context + a 1,200-char web evidence block
const memory='\n\nWHAT I KNOW ABOUT THIS USER:\n'+'- prefers casual tone; building ZEARN-AI; studies at MUBS\n'.repeat(4);
const web='\n\nLIVE WEB EVIDENCE:\n'+'[1] example source snippet with current information. '.repeat(24);
const full=base+memory+web;
const kept=trim(full);
console.log('after memory+web appended:',full.length,'chars -> dropped',full.length-kept.length+8);
console.log('memory block survives?',kept.includes('WHAT I KNOW ABOUT THIS USER'));
console.log('web evidence header survives?',kept.includes('LIVE WEB EVIDENCE'));
console.log('knowledge facts surviving of',arr.length,':',arr.filter(f=>kept.includes(f.fact.slice(0,40))).length);
