import pg from '/home/claude/zearn-ai/server/node_modules/pg/lib/index.js';
import { initKnowledgeLoader, retrieveKnowledge } from '/home/claude/zearn-ai/server/knowledgeLoader.js';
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

const STOP=new Set(['the','and','for','are','but','not','you','all','can','had','was','one','our','out','day','get','has','its','now','see','two','way','who','did','let','put','say','she','too','use']);
const words=q=>q.toLowerCase().replace(/[^\w\s]/g,' ').split(/\s+/).filter(w=>w.length>=2&&!STOP.has(w)).slice(0,8);
async function fixedAlias(q,limit){const ws=words(q);const tq=ws.map(w=>w+':*').join(' | ');
 const r=await pool.query(`SELECT fact,source,category,confidence,ts_rank_cd(to_tsvector('english',fact),to_tsquery('english',$1)) AS rank FROM knowledge WHERE COALESCE(source,'')<>'self-reflection' AND to_tsvector('english',fact)@@to_tsquery('english',$1) ORDER BY ts_rank_cd(to_tsvector('english',fact),to_tsquery('english',$1))*(0.5+confidence) DESC LIMIT $2`,[tq,limit]);return r.rows;}
async function fixedNoPrefix(q,limit){const ws=words(q);const tq=ws.join(' | ');
 const r=await pool.query(`SELECT fact,source,category,confidence,ts_rank_cd(to_tsvector('english',fact),to_tsquery('english',$1),1) AS rank FROM knowledge WHERE COALESCE(source,'')<>'self-reflection' AND to_tsvector('english',fact)@@to_tsquery('english',$1) ORDER BY ts_rank_cd(to_tsvector('english',fact),to_tsquery('english',$1),1) DESC LIMIT $2`,[tq,limit]);return r.rows;}

for (const [name,fn] of [['A current code (silent ILIKE fallback)',retrieveKnowledge],['B alias bug fixed, same OR/prefix query',fixedAlias],['C no prefix wildcard, length-normalised rank',fixedNoPrefix]]){
  const res=[];
  for (const [id,type,q,re] of Q){const rows=await fn(q,6);const pos=rows.findIndex(r=>re.test(r.fact));res.push({id,type,pos:pos<0?null:pos+1,n:rows.length,rel:rows.filter(r=>re.test(r.fact)).length});}
  const rate=(a,k)=>a.filter(r=>r.pos&&r.pos<=k).length/a.length;const mrr=a=>a.reduce((s,r)=>s+(r.pos?1/r.pos:0),0)/a.length;
  const para=res.filter(r=>r.type==='paraphrase');
  console.log(name.padEnd(46),'recall@1',rate(res,1).toFixed(2),'@3',rate(res,3).toFixed(2),'@6',rate(res,6).toFixed(2),'MRR',mrr(res).toFixed(2),'| paraphrase@6',rate(para,6).toFixed(2),'| precision@6',(res.reduce((a,r)=>a+r.rel,0)/res.reduce((a,r)=>a+r.n,0)).toFixed(2));
}
await pool.end();
