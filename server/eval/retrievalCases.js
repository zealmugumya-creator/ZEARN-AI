/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * Retrieval benchmark corpus and labelled cases.
 * Facts are representative of the shipped knowledge files; ids exist only for
 * scoring, so the benchmark can run without a database.
 */

export const CORPUS = [
  { id: 'rust-ownership', category: 'coding', confidence: 0.9, fact: 'Rust ownership model: every value has exactly one owner and is dropped when it goes out of scope, preventing use-after-free.' },
  { id: 'rust-borrowing', category: 'coding', confidence: 0.92, fact: 'Rust borrowing rules allow either one mutable reference or many immutable references at a time, preventing data races at compile time.' },
  { id: 'rust-async', category: 'coding', confidence: 0.85, fact: 'Async Rust returns a Future that stays lazy until polled; Tokio is the most common runtime.' },
  { id: 'python-gil', category: 'python', confidence: 0.9, fact: 'The Python GIL allows only one thread to execute Python bytecode at a time, so CPU-bound multithreading does not scale.' },
  { id: 'python-asyncio', category: 'python', confidence: 0.86, fact: 'Python asyncio uses an event loop and coroutines for single-threaded concurrency, ideal for IO-bound work.' },
  { id: 'js-event-loop', category: 'javascript', confidence: 0.9, fact: 'The JavaScript event loop runs the call stack, then microtasks such as promises, then macrotasks such as timers.' },
  { id: 'ts-generics', category: 'typescript', confidence: 0.85, fact: 'TypeScript generics preserve type relationships across functions and components with compile-time checking.' },
  { id: 'react-hooks', category: 'react', confidence: 0.88, fact: 'React hooks such as useState and useEffect let function components hold state and run side effects.' },
  { id: 'postgres-mvcc', category: 'databases', confidence: 0.9, fact: 'PostgreSQL MVCC keeps multiple row versions so readers do not block writers and writers do not block readers.' },
  { id: 'postgres-index', category: 'databases', confidence: 0.84, fact: 'A PostgreSQL B-tree index speeds equality and range filters but adds write cost.' },
  { id: 'sql-injection', category: 'security', confidence: 0.95, fact: 'SQL injection is prevented by parameterized queries, which send SQL and values separately to the database.' },
  { id: 'xss', category: 'security', confidence: 0.92, fact: 'Cross-site scripting is prevented by output encoding and a strict Content-Security-Policy.' },
  { id: 'csrf', category: 'security', confidence: 0.88, fact: 'CSRF is mitigated with SameSite cookies and per-request anti-CSRF tokens.' },
  { id: 'jwt-short', category: 'security', confidence: 0.9, fact: 'JWT access tokens should be short-lived, with refresh tokens rotated and revocable.' },
  { id: 'password-hash', category: 'security', confidence: 0.9, fact: 'Passwords must be hashed with bcrypt, scrypt or Argon2 and never stored in plain text.' },
  { id: 'docker-layers', category: 'devops', confidence: 0.88, fact: 'Docker images are built from cached layers; ordering stable steps first speeds rebuilds.' },
  { id: 'k8s-pod', category: 'devops', confidence: 0.9, fact: 'A Kubernetes pod is the smallest deployable unit and may contain one or more containers sharing a network namespace.' },
  { id: 'k8s-probe', category: 'devops', confidence: 0.86, fact: 'Kubernetes liveness and readiness probes restart or remove unhealthy pods from service.' },
  { id: 'momo-ussd', category: 'africa-tech', confidence: 0.92, fact: 'MTN MoMo API supports collections and disbursements, while USSD sessions serve feature phones without internet.' },
  { id: 'airtel-money', category: 'africa-tech', confidence: 0.88, fact: 'Airtel Money exposes merchant payments and transfers through its open API in Uganda.' },
  { id: 'transformer-attention', category: 'machine-learning', confidence: 0.92, fact: 'Transformer self-attention lets each token weigh every other token, enabling parallel sequence modelling.' },
  { id: 'rag', category: 'machine-learning', confidence: 0.9, fact: 'Retrieval-augmented generation grounds answers in retrieved documents instead of relying only on model weights.' },
  { id: 'embeddings', category: 'machine-learning', confidence: 0.9, fact: 'Embeddings map text to vectors so cosine similarity can find semantically related passages.' },
  { id: 'vector-index', category: 'machine-learning', confidence: 0.85, fact: 'Approximate nearest-neighbour indexes such as HNSW trade a little recall for much faster vector search.' },
  { id: 'quantum-entanglement', category: 'physics', confidence: 0.9, fact: 'Quantum entanglement links particles so measuring one instantly constrains the other, without transmitting information.' },
  { id: 'quantum-error', category: 'physics', confidence: 0.86, fact: 'Quantum error correction combines many physical qubits into one logical qubit to suppress decoherence.' },
  { id: 'crispr', category: 'biology', confidence: 0.9, fact: 'CRISPR-Cas9 gene editing uses a guide RNA to direct a Cas9 cut at a specific DNA sequence.' },
  { id: 'photosynthesis', category: 'biology', confidence: 0.88, fact: 'Photosynthesis converts light, water and carbon dioxide into glucose and oxygen in chloroplasts.' },
  { id: 'compound-interest', category: 'finance', confidence: 0.88, fact: 'Compound interest grows a balance exponentially because each period earns interest on prior interest.' },
  { id: 'candlestick', category: 'finance', confidence: 0.86, fact: 'A candlestick shows open, high, low and close prices for a period, revealing momentum and reversals.' },
  { id: 'rsi', category: 'finance', confidence: 0.84, fact: 'RSI above 70 signals overbought conditions and below 30 oversold, though strong trends can stay extended.' },
  { id: 'agile-retro', category: 'business', confidence: 0.8, fact: 'An agile retrospective asks the team what went well, what failed, and which experiment to try next.' },
  { id: 'lean-startup', category: 'business', confidence: 0.82, fact: 'Lean startup validates assumptions with a minimum viable product and build-measure-learn loops.' },
  { id: 'uganda-mobile', category: 'africa-tech', confidence: 0.85, fact: 'Mobile money is the dominant payment rail in Uganda, with MTN and Airtel holding most subscribers.' },
  { id: 'gpu-cuda', category: 'systems', confidence: 0.86, fact: 'CUDA kernels run massively parallel work on NVIDIA GPUs, with memory transfers often the bottleneck.' },
  { id: 'redis-cache', category: 'systems', confidence: 0.84, fact: 'Redis stores data in memory and supports TTL expiry, making it useful for cache and rate limiting.' },
  { id: 'http-cache', category: 'systems', confidence: 0.82, fact: 'HTTP caching uses Cache-Control and ETag headers to avoid re-downloading unchanged resources.' },
  { id: 'git-branching', category: 'devops', confidence: 0.84, fact: 'Git merge combines histories; rebase rewrites commits onto a new base and should be avoided on shared branches.' },
  { id: 'bitcoin-utxo', category: 'crypto', confidence: 0.82, fact: 'Bitcoin uses a UTXO ledger where transactions consume previous outputs and create new ones.' },
];

export const CASES = [
  { query: 'How does Rust prevent data races?', expected: ['rust-borrowing'] },
  { query: 'Why does the Python GIL limit multithreading?', expected: ['python-gil'] },
  { query: 'How do I stop SQL injection?', expected: ['sql-injection'] },
  { query: 'What is a Kubernetes pod?', expected: ['k8s-pod'] },
  { query: 'How does MTN MoMo USSD work?', expected: ['momo-ussd'] },
  { query: 'What is cosine similarity used for?', expected: ['embeddings'] },
  { query: 'How long should JWT access tokens live?', expected: ['jwt-short'] },
  { query: 'What does the JavaScript event loop do?', expected: ['js-event-loop'] },
  { query: 'How do I use useState?', expected: ['react-hooks'] },
  { query: 'What is quantum entanglement?', expected: ['quantum-entanglement'] },
  { query: 'How does compound interest grow?', expected: ['compound-interest'] },
  { query: 'What does a candlestick show?', expected: ['candlestick'] },
  { query: 'How does CRISPR edit DNA?', expected: ['crispr'] },
  { query: 'How do Docker layers speed rebuilds?', expected: ['docker-layers'] },
  { query: 'How does PostgreSQL MVCC work?', expected: ['postgres-mvcc'] },
  { query: "Why can't Python threads speed up CPU work?", paraphrase: true, expected: ['python-gil'] },
  { query: 'How do I keep secrets out of SQL strings?', paraphrase: true, expected: ['sql-injection'] },
  { query: 'How do I make Docker rebuild faster?', paraphrase: true, expected: ['docker-layers'] },
  { query: 'What keeps particles linked across distance?', paraphrase: true, expected: ['quantum-entanglement'] },
  { query: 'What is the mating season of the Arctic tern?', noEvidence: true },
  { query: 'Who won the 1974 football World Cup final?', noEvidence: true },
  { query: 'How do I bake sourdough bread?', noEvidence: true },
  { query: 'What is the boiling point of mercury?', noEvidence: true },
];
