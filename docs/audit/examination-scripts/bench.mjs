import pg from '/home/claude/zearn-ai/server/node_modules/pg/lib/index.js';
import { initKnowledgeLoader, retrieveKnowledge, vectorEnabled } from '/home/claude/zearn-ai/server/knowledgeLoader.js';
const pool = new pg.Pool({ host:'/tmp/zbench-pg', port:55432, user:'postgres', database:'zbench' });
initKnowledgeLoader(pool);
const Q = [
 // [id, type, question, relevantRegex]
 ['cap-d','direct','What does the CAP theorem say about distributed systems?',/CAP theorem/i],
 ['cap-p','paraphrase','During a network partition, which two of three guarantees can a distributed datastore keep?',/Consistency.*Availability.*Partition/i],
 ['btree-d','direct','Why do databases use B-trees for indexes?',/B-trees? (are|and)|B-tree.*index/i],
 ['btree-p','paraphrase','Which self-balancing tree structure speeds up range queries in database indexes?',/B-trees are the dominant/i],
 ['sqli-d','direct','How do I prevent SQL injection?',/SQL injection.*(Parameterized|prepared)|Parameterized queries.*SQL injection/i],
 ['sqli-p','paraphrase','How can I stop attackers running malicious queries through user input fields?',/SQL injection.*(Parameterized|prepared)|Parameterized queries.*SQL injection/i],
 ['2pc-d','direct','Explain the two-phase commit protocol',/two-phase commit|Two-Phase Commit/i],
 ['2pc-p','paraphrase','How does a coordinator get all databases to prepare and then commit a distributed transaction?',/two-phase commit|Two-Phase Commit/i],
 ['qs-d','direct','What is the worst case complexity of quicksort?',/quicksort.*O\(n²\)/i],
 ['qs-p','paraphrase','Which sorting algorithm degrades to quadratic time when pivots are chosen badly?',/quicksort.*O\(n²\)/i],
 ['vm-d','direct','How does virtual memory work?',/Virtual memory/i],
 ['vm-p','paraphrase','How do processes get the illusion of a large contiguous address space backed by page tables?',/Virtual memory/i],
 ['jwt-d','direct','What are the JWT security best practices?',/JWT security/i],
 ['jwt-p','paraphrase','Should I trust the alg field in a signed token header?',/JWT security/i],
 ['n1-d','direct','What is the N+1 query problem?',/N\+1/i],
 ['n1-p','paraphrase','How do I avoid issuing one query per row when loading related records?',/N\+1/i],
 ['dns-d','direct','What does DNS do?',/DNS translates/i],
 ['dns-p','paraphrase','How do domain names get turned into IP addresses by resolvers?',/DNS translates/i],
 ['rebase-d','direct','How does interactive git rebase work?',/rebase -i/i],
 ['rebase-p','paraphrase','How do I squash my last three commits together?',/rebase -i|squash/i],
 ['momo-d','direct','How does the MTN MoMo collection API work in Uganda?',/MoMo Uganda API|requesttopay/i],
 ['momo-p','paraphrase','How do I integrate mobile money payment requests in Uganda?',/MoMo Uganda API|requesttopay/i],
 ['ug-d','direct','What is the structure of the Uganda education system with UCE and UACE?',/UCE.*UACE/i],
 ['ug-p','paraphrase','Which national exams do Ugandan students sit after S4 and after S6?',/UCE.*UACE/i],
 ['rust-d','direct','Explain Rust ownership',/Rust ownership/i],
 ['rust-p','paraphrase','How does Rust free memory without a garbage collector?',/ownership|No garbage collector/i],
 ['gd-d','direct','How does gradient descent train a neural network?',/gradient descent|Gradient descent/],
 ['gd-p','paraphrase','How do networks adjust their weights to minimize the loss?',/gradient descent|Gradient descent|backpropagation/i],
 ['tcp-d','direct','What is the difference between TCP and UDP?',/TCP guarantees/i],
 ['tcp-p','paraphrase','Which transport protocol uses sequence numbers and retransmission to guarantee delivery?',/TCP guarantees/i],
];
const NOEV = [
 'What is the best recipe for chocolate lava cake?',
 'Who won the 2018 FIFA World Cup final?',
 'What is the airspeed velocity of an unladen swallow?',
 'How do you say good morning in Japanese?',
 'How many moons does Neptune have?',
 'What was my score on my last exam?',
 'Who is the current president of Brazil?',
 'What is the weather in Gulu tomorrow?',
];
const jacc=(a,b)=>{const A=new Set(a.toLowerCase().split(/\W+/).filter(w=>w.length>3)),B=new Set(b.toLowerCase().split(/\W+/).filter(w=>w.length>3));let i=0;for(const x of A)if(B.has(x))i++;return i/(A.size+B.size-i||1)};
const K=6; const res=[]; let lat=[];
for (const [id,type,q,re] of Q){
  const t=performance.now(); const rows=await retrieveKnowledge(q,K); lat.push(performance.now()-t);
  const pos=rows.findIndex(r=>re.test(r.fact));
  let dup=0; for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++) if(jacc(rows[i].fact,rows[j].fact)>0.5) dup++;
  res.push({id,type,pos:pos<0?null:pos+1,n:rows.length,topRank:rows[0]?.rank??null,relevantInTop:rows.filter(r=>re.test(r.fact)).length,dupPairs:dup,top1:rows[0]?.fact.slice(0,70)});
}
const rate=(arr,k)=>arr.filter(r=>r.pos&&r.pos<=k).length/arr.length;
const mrr=arr=>arr.reduce((a,r)=>a+(r.pos?1/r.pos:0),0)/arr.length;
for (const [label,arr] of [['ALL',res],['direct',res.filter(r=>r.type==='direct')],['paraphrase',res.filter(r=>r.type==='paraphrase')]])
  console.log(label.padEnd(10),'n=',arr.length,'recall@1',rate(arr,1).toFixed(2),'recall@3',rate(arr,3).toFixed(2),'recall@6',rate(arr,6).toFixed(2),'MRR',mrr(arr).toFixed(2));
console.log('precision@6 (share of returned facts that are relevant):',(res.reduce((a,r)=>a+r.relevantInTop,0)/res.reduce((a,r)=>a+r.n,0)).toFixed(2));
console.log('queries with a near-duplicate pair in top-6:',res.filter(r=>r.dupPairs>0).length,'/',res.length);
console.log('latency ms (local pg, 11.6k rows): mean',(lat.reduce((a,b)=>a+b,0)/lat.length).toFixed(1),'max',Math.max(...lat).toFixed(1));
console.log('vectorEnabled():',vectorEnabled());
console.log('\nMISSES:'); for(const r of res.filter(r=>!r.pos)) console.log(' ',r.id,'| returned',r.n,'| top1:',r.top1);
console.log('\nPER-QUERY position:',res.map(r=>`${r.id}:${r.pos??'-'}`).join(' '));
console.log('\nNO-EVIDENCE queries (should ideally return nothing relevant):');
const ranksReal=res.map(r=>Number(r.topRank)).filter(Number.isFinite);
for (const q of NOEV){ const rows=await retrieveKnowledge(q,K); console.log(' ',rows.length,'results; topRank',rows[0]?.rank!=null?Number(rows[0].rank).toFixed(3):'-','|',q,'|',rows[0]?.fact.slice(0,60)??''); }
console.log('real-query topRank: min',Math.min(...ranksReal).toFixed(3),'median',ranksReal.sort((a,b)=>a-b)[Math.floor(ranksReal.length/2)].toFixed(3));
await pool.end();
