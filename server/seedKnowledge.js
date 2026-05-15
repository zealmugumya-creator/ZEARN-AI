/**
 * ZEARN AI — Knowledge Seeder v2
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 *
 * Seeds ZEARN's brain with:
 *  - Frontier technology knowledge (Beyond AI toolkit)
 *  - Coding patterns & best practices
 *  - Uganda tech ecosystem facts
 *  - AI/ML fundamentals
 *  - Security & debugging patterns
 *
 * Run: node seedKnowledge.js
 */

import pg from 'pg';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

// ══════════════════════════════════════════════════════════════
// KNOWLEDGE BASE — 120+ facts across 12 categories
// ══════════════════════════════════════════════════════════════

const KNOWLEDGE = [

  // ── SWARM / COLLECTIVE AI ─────────────────────────────────────
  { fact: 'CrewAI enables role-based multi-agent teams where each Agent has a role, goal, and backstory, and Tasks pass context between agents using the context parameter.', category: 'swarm-ai', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'In CrewAI, Process.sequential means agents run in order (researcher → writer), while Process.hierarchical means a manager agent delegates to workers.', category: 'swarm-ai', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'AutoGen (Microsoft AG2) enables conversational agents that debate and refine answers — agents can challenge each other until consensus is reached.', category: 'swarm-ai', source: 'beyond-ai-toolkit', confidence: 0.92 },
  { fact: 'LangGraph uses graph-based workflows for production multi-agent systems — nodes are agents, edges are transitions, making complex reasoning pipelines debuggable.', category: 'swarm-ai', source: 'beyond-ai-toolkit', confidence: 0.92 },
  { fact: 'OpenAI Swarm is ultra-lightweight agent coordination — agents hand off to each other using return values, with no complex framework needed.', category: 'swarm-ai', source: 'beyond-ai-toolkit', confidence: 0.90 },
  { fact: 'Swarm/Collective AI has 85% readiness — it is the most buildable frontier technology today, requires no hardware, and works with free tools like CrewAI and AutoGen.', category: 'swarm-ai', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'A minimal CrewAI setup needs: pip install crewai, define Agent objects with role/goal/backstory, define Task objects with description/expected_output/agent, then Crew(agents, tasks).kickoff().', category: 'swarm-ai', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'For AgriBridge Uganda, a 3-agent CrewAI crew can: Agent 1 finds crop prices, Agent 2 analyses trends, Agent 3 writes the daily farmer report — all autonomously.', category: 'swarm-ai', source: 'beyond-ai-toolkit', confidence: 0.90 },

  // ── NEUROMORPHIC COMPUTING ────────────────────────────────────
  { fact: 'Intel Hala Point neuromorphic chip (2026) has 1.15 billion neurons, runs 70x faster and is 5,600x more energy-efficient than GPU edge AI.', category: 'neuromorphic', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'IBM NorthPole neuromorphic chip achieves 42,460 frames/joule — 25x more efficient than Nvidia V100 GPU — by fusing memory and compute like the human brain.', category: 'neuromorphic', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'snnTorch is the best beginner neuromorphic framework — built on PyTorch, it adds Leaky Integrate-and-Fire (LIF) neurons: snn.Leaky(beta=0.9) where beta is membrane decay rate.', category: 'neuromorphic', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'In spiking neural networks, a LIF neuron only fires when membrane potential crosses a threshold — this event-driven computation uses far less energy than always-on matrix multiply.', category: 'neuromorphic', source: 'beyond-ai-toolkit', confidence: 0.93 },
  { fact: 'BrainChip Akida Cloud (2025) provides cloud access to real neuromorphic chips via internet — no hardware purchase needed, Python API available.', category: 'neuromorphic', source: 'beyond-ai-toolkit', confidence: 0.90 },
  { fact: 'Brian2 is the research-standard neuromorphic simulator — you define neuron models with actual differential equations, making it biologically realistic.', category: 'neuromorphic', source: 'beyond-ai-toolkit', confidence: 0.90 },
  { fact: 'Neuromorphic computing market size is $557M by 2026. Key players: Intel (Loihi 2), IBM (NorthPole), BrainChip (Akida). Readiness: 70% — cloud access already available.', category: 'neuromorphic', source: 'beyond-ai-toolkit', confidence: 0.92 },
  { fact: 'A photonic neuromorphic chip (2025) processes neural spikes at the speed of light using photons instead of electrons — GHz-scale spiking with near-zero heat.', category: 'neuromorphic', source: 'beyond-ai-toolkit', confidence: 0.88 },

  // ── BRAIN-COMPUTER INTERFACE (BCI) ───────────────────────────
  { fact: 'Apple announced a BCI Human Interface Device protocol in 2025 — BCIs can now natively control iPhones and iPads without any jailbreak or special app.', category: 'bci', source: 'beyond-ai-toolkit', confidence: 0.92 },
  { fact: 'Synchron Stentrode BCI demonstrated controlling an iPad via thought alone in August 2025 — inserted through blood vessels without open brain surgery.', category: 'bci', source: 'beyond-ai-toolkit', confidence: 0.92 },
  { fact: 'MNE-Python is the gold standard for EEG analysis — mne.datasets.sample.data_path() gives free sample EEG data with no hardware needed to start building.', category: 'bci', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'BrainFlow provides a universal Python API for all EEG devices (OpenBCI, Muse, Emotiv) — one codebase works across all hardware brands.', category: 'bci', source: 'beyond-ai-toolkit', confidence: 0.92 },
  { fact: 'Alpha band EEG (8-13 Hz) indicates relaxed attention. Beta (13-30 Hz) = active thinking. Delta (0.5-4 Hz) = deep sleep. Theta (4-8 Hz) = drowsiness/meditation.', category: 'bci', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'BCI readiness is 40% — EEG data and software are free, but full invasive BCI requires FDA approval and hardware. 3 companies have FDA breakthrough device status as of 2025.', category: 'bci', source: 'beyond-ai-toolkit', confidence: 0.90 },
  { fact: 'psd_array_welch from MNE computes Power Spectral Density — use fmin=8, fmax=13 to isolate alpha power, which correlates with relaxation and reduced cognitive load.', category: 'bci', source: 'beyond-ai-toolkit', confidence: 0.92 },
  { fact: 'The BCI Competition IV dataset (free, physionet.org) contains motor imagery EEG — imagining left vs right hand movement — used to train brain-controlled prosthetics.', category: 'bci', source: 'beyond-ai-toolkit', confidence: 0.90 },

  // ── QUANTUM AI ────────────────────────────────────────────────
  { fact: 'Google Willow quantum chip (2025) achieved verifiable quantum advantage — 13,000x faster than the best classical supercomputer on a specific sampling problem.', category: 'quantum', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'IBM Kookaburra (2026) is a 4,158-qubit multi-chip hybrid quantum-classical system — the largest publicly announced gate-based quantum processor.', category: 'quantum', source: 'beyond-ai-toolkit', confidence: 0.92 },
  { fact: 'IBM Quantum Platform gives free cloud access to 100+ qubit real quantum computers — quantum.cloud.ibm.com — with free learning at learning.quantum.ibm.com.', category: 'quantum', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'In Qiskit: QuantumCircuit(2,2) creates 2 qubits + 2 classical bits. qc.h(0) puts qubit 0 in superposition. qc.cx(0,1) entangles qubits. Measuring entangled pair always gives 00 or 11, never 01 or 10.', category: 'quantum', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'PennyLane (Xanadu) enables hybrid quantum-classical ML — quantum circuits act as differentiable layers in PyTorch/TensorFlow, enabling gradient-based quantum optimization.', category: 'quantum', source: 'beyond-ai-toolkit', confidence: 0.92 },
  { fact: 'BB84 quantum key distribution is theoretically unbreakable — any eavesdropping disturbs the quantum state and is detectable. Fujitsu + RIKEN deployed a 256-qubit system for this in 2025.', category: 'quantum', source: 'beyond-ai-toolkit', confidence: 0.90 },
  { fact: 'Quantum superposition: a qubit is simultaneously 0 AND 1 until measured. Entanglement: measuring one qubit instantly determines the other regardless of distance. Interference: amplifies correct paths.', category: 'quantum', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'Qiskit AerSimulator runs quantum circuits on classical computers — use shots=1000 for statistical results. For real quantum hardware, use IBM Quantum Runtime with a free account.', category: 'quantum', source: 'beyond-ai-toolkit', confidence: 0.93 },

  // ── BIOLOGICAL / DNA COMPUTING ────────────────────────────────
  { fact: 'DNA stores 215 petabytes of data per gram — 1,000,000x denser than silicon hard drives. A teaspoon of DNA could theoretically store all internet data ever created.', category: 'dna-computing', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'BioPython Seq object provides complement() and reverse_complement() methods — reverse complement is the actual complementary strand in DNA double helix (A↔T, G↔C, read 3→5).', category: 'dna-computing', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'DNA logic gates encode AND/OR/NOT/XOR using strand displacement — input DNA strands displace toehold strands to produce output strands, computing without electricity.', category: 'dna-computing', source: 'beyond-ai-toolkit', confidence: 0.90 },
  { fact: 'Microsoft + Twist Bioscience built automated DNA data storage and retrieval in 2025 — encoding digital files into DNA sequences and reading them back with sequencing machines.', category: 'dna-computing', source: 'beyond-ai-toolkit', confidence: 0.90 },
  { fact: 'AlphaFold (Google DeepMind) predicts protein 3D structure from amino acid sequence — database at alphafold.ebi.ac.uk has 200M+ protein structures, free to query.', category: 'dna-computing', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'DNA computing readiness: 20% for real computers, but BioPython simulation is available now. pip install biopython gives immediate access to DNA sequence manipulation and analysis.', category: 'dna-computing', source: 'beyond-ai-toolkit', confidence: 0.92 },
  { fact: 'CRISPR gene editing achieved the first sickle cell disease cure in 2023 using CRISPR-Cas9 to edit patient bone marrow cells — approved by FDA as Casgevy.', category: 'dna-computing', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'CAR-T cell therapy achieves 93% leukemia remission rate — patients own T-cells are genetically reprogrammed to recognize and destroy cancer cells.', category: 'dna-computing', source: 'beyond-ai-toolkit', confidence: 0.93 },

  // ── CODING PATTERNS ───────────────────────────────────────────
  { fact: 'In Node.js ESM modules, use "type": "module" in package.json and import/export syntax. Use import.meta.url instead of __dirname, and createRequire(import.meta.url) for CommonJS interop.', category: 'coding', source: 'zearn-build', confidence: 0.95 },
  { fact: 'Express SSE (Server-Sent Events) pattern: set headers Content-Type: text/event-stream, Cache-Control: no-cache, Connection: keep-alive. Write data with res.write("data: JSON\\n\\n"). End with res.end().', category: 'coding', source: 'zearn-build', confidence: 0.95 },
  { fact: 'PostgreSQL pool pattern in Node.js: const pool = new Pool({connectionString: process.env.DATABASE_URL}). Always use pool.query() not client.query() for stateless HTTP routes. Use client only for transactions.', category: 'coding', source: 'zearn-build', confidence: 0.95 },
  { fact: 'React hooks rule: never call hooks inside loops, conditions, or nested functions. useState and useEffect must be at the top level of the component function.', category: 'coding', source: 'zearn-build', confidence: 0.95 },
  { fact: 'TypeScript strict mode errors: "Property does not exist on type ImportMeta" — fix with /// <reference types="vite/client" /> at top of file. "string | null not assignable to string" — fix with optional chaining or non-null assertion.', category: 'coding', source: 'zearn-build', confidence: 0.93 },
  { fact: 'Cloudflare Pages deployment for static HTML: leave Build command empty, leave Output directory empty, set Root directory to the folder containing index.html. No build step needed for plain HTML.', category: 'coding', source: 'zearn-build', confidence: 0.95 },
  { fact: 'Render.com free tier sleeps after 15 minutes of inactivity. Solutions: self-ping with setInterval every 14 minutes using https.get(), or use UptimeRobot to ping /health every 5 minutes.', category: 'coding', source: 'zearn-build', confidence: 0.95 },
  { fact: 'Git force push workflow after rebase conflict: git rebase --abort to cancel the rebase, then git push origin main --force to overwrite remote with local version.', category: 'coding', source: 'zearn-build', confidence: 0.95 },
  { fact: 'ERR_MODULE_NOT_FOUND in Node.js ESM means an imported package is not in package.json dependencies or the file path is wrong. Fix: npm install <package> or check the import path spelling.', category: 'coding', source: 'zearn-build', confidence: 0.95 },
  { fact: 'PostgreSQL Internal Database URL on Render (e.g. postgresql://user:pass@dpg-xxx:5432/db) only works within Render. For external connections use the External URL with SSL. Always use Internal URL between services on same platform.', category: 'coding', source: 'zearn-build', confidence: 0.95 },
  { fact: 'Vite build command: change from "tsc && vite build" to just "vite build" to skip TypeScript compilation errors that block deployment. Fix TypeScript errors separately after deploying.', category: 'coding', source: 'zearn-build', confidence: 0.92 },
  { fact: 'ReadableStream SSE parsing: reader.read() returns {value: Uint8Array, done: bool}. Decode with TextDecoder. Split on "\\n\\n" for SSE blocks, then split each block on "\\n" for lines. Lines starting with "data:" contain the payload.', category: 'coding', source: 'zearn-build', confidence: 0.95 },

  // ── AI / ML FUNDAMENTALS ──────────────────────────────────────
  { fact: 'RAG (Retrieval-Augmented Generation) injects relevant facts from a database into the LLM prompt before generating a response — reducing hallucination and adding domain knowledge.', category: 'ai-ml', source: 'zearn-build', confidence: 0.95 },
  { fact: 'Groq API uses OpenAI-compatible /v1/chat/completions endpoint. Model llama-3.3-70b-versatile gives ~14,400 free requests/day. Temperature 0.85 gives creative but coherent responses.', category: 'ai-ml', source: 'zearn-build', confidence: 0.95 },
  { fact: 'Gemini 2.0 Flash REST API: POST to generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=API_KEY with {contents, systemInstruction, generationConfig} body. No SDK required.', category: 'ai-ml', source: 'zearn-build', confidence: 0.95 },
  { fact: 'LLM provider fallback pattern: try providers in order, catch errors, set 20-minute cooldown on rate limits (HTTP 429) and 5-minute cooldown on other errors. Return friendly offline message if all fail.', category: 'ai-ml', source: 'zearn-build', confidence: 0.95 },
  { fact: 'OpenRouter provides access to 100+ free and paid AI models via one OpenAI-compatible API. Free models include meta-llama/llama-3.2-3b-instruct:free and many others. Rate limited but never quota-exhausted.', category: 'ai-ml', source: 'zearn-build', confidence: 0.93 },
  { fact: 'Together AI free tier model: meta-llama/Llama-3.3-70B-Instruct-Turbo-Free — high quality 70B model, free indefinitely, use api.together.xyz/v1/chat/completions endpoint.', category: 'ai-ml', source: 'zearn-build', confidence: 0.93 },
  { fact: 'Cohere Command-R chat API differs from OpenAI format: uses message (single string), chat_history (array of {role: USER/CHATBOT, message}), and preamble (system prompt). Endpoint: api.cohere.com/v1/chat.', category: 'ai-ml', source: 'zearn-build', confidence: 0.93 },
  { fact: 'Genetic algorithm for AI quality: score responses 0-1 based on length, specificity, and user ratings. Promote high-fitness responses to training examples. Mutate prompts for exploration vs exploitation.', category: 'ai-ml', source: 'zearn-build', confidence: 0.88 },
  { fact: 'Theory of Mind in AI: detect user expertise level (beginner/intermediate/expert) from vocabulary, detect emotional state from phrasing, detect goals from context — then adapt response accordingly.', category: 'ai-ml', source: 'zearn-build', confidence: 0.90 },
  { fact: 'Autonomous web learning pattern: scrape Wikipedia extract via api.duckduckgo.com/?q=TOPIC&format=json, extract key facts using LLM, store in knowledge table with confidence score, use in RAG.', category: 'ai-ml', source: 'zearn-build', confidence: 0.92 },

  // ── SECURITY & DEBUGGING ──────────────────────────────────────
  { fact: 'Never share GitHub Personal Access Tokens (starting with ghp_) in chat, screenshots, or public repos. If exposed: immediately go to GitHub → Settings → Developer Settings → PAT → Delete the token and generate new one.', category: 'security', source: 'zearn-build', confidence: 0.98 },
  { fact: 'Common Node.js debugging steps: 1) run node file.js locally to see exact error, 2) check for missing imports/packages, 3) verify environment variables are set, 4) check for syntax errors with node --check file.js.', category: 'security', source: 'zearn-build', confidence: 0.95 },
  { fact: 'Express security headers: use helmet middleware for XSS protection, CSRF prevention, and clickjacking protection. Add express-rate-limit to prevent abuse: 100 requests per 15 minutes per IP.', category: 'security', source: 'zearn-build', confidence: 0.95 },
  { fact: 'SQL injection prevention in PostgreSQL with pg library: always use parameterized queries — pool.query("SELECT * FROM users WHERE id = $1", [userId]) — never string concatenation.', category: 'security', source: 'zearn-build', confidence: 0.98 },
  { fact: 'CORS configuration for Express: app.use(cors({origin: ["https://yourdomain.com"], credentials: true})) — avoid origin: "*" in production as it allows any website to call your API.', category: 'security', source: 'zearn-build', confidence: 0.95 },

  // ── UGANDA TECH ECOSYSTEM ─────────────────────────────────────
  { fact: 'MTN MoMo Uganda API 5-step flow: 1) POST /v1_0/apiuser to create API user, 2) POST /v1_0/apiuser/{userId}/apikey to get API key, 3) POST /token/ for OAuth token, 4) POST /collection/v1_0/requesttopay, 5) GET status.', category: 'uganda-tech', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'Africa\'s Talking SMS Uganda: costs ~$0.0055 per SMS, supports bulk sending to 1000 numbers, provides delivery webhooks, and has a free sandbox at account.africastalking.com.', category: 'uganda-tech', source: 'beyond-ai-toolkit', confidence: 0.93 },
  { fact: 'AgriBridge Uganda uses PostGIS ST_DWithin for nearby farmer queries — finds all farmers within X meters of a location. ST_Distance gives exact distance. Use geography type for meter-accurate results.', category: 'uganda-tech', source: 'beyond-ai-toolkit', confidence: 0.93 },
  { fact: 'Starlink broadband is available in Uganda and East Africa — provides rural internet connectivity where fiber is unavailable. Monthly cost ~$120 USD + $599 hardware as of 2025.', category: 'uganda-tech', source: 'beyond-ai-toolkit', confidence: 0.90 },
  { fact: 'Solar energy cost dropped 90% in 10 years — now cheapest electricity in history at $0.02-0.04/kWh in Uganda. UMEME grid alternative for tech startups requiring reliable power.', category: 'uganda-tech', source: 'beyond-ai-toolkit', confidence: 0.90 },
  { fact: 'MUBS (Makerere University Business School) in Kampala offers Bachelor of Entrepreneurship — one of the top business schools in East Africa for startup founders.', category: 'uganda-tech', source: 'beyond-ai-toolkit', confidence: 0.88 },

  // ── SELF-AWARENESS / SYSTEM KNOWLEDGE ─────────────────────────
  { fact: 'ZEARN AI was built by Mugumya Zeal in Kampala, Uganda. It uses 7 AI providers (Groq primary, then Gemini, Together, Mistral, Cohere, OpenRouter, OpenAI) with automatic failover and 20-minute cooldowns.', category: 'self-knowledge', source: 'zearn-build', confidence: 0.99 },
  { fact: 'ZEARN AI v3.0 features: RAG knowledge retrieval, autonomous web learning every 2 hours, genetic algorithm response scoring, Theory of Mind user modeling, self-reflection fact extraction from conversations.', category: 'self-knowledge', source: 'zearn-build', confidence: 0.99 },
  { fact: 'ZEARN AI backend runs on Render.com (Node.js + Express + PostgreSQL), frontend on Cloudflare Pages (static HTML). GitHub repo: github.com/zealmugumya-creator/ZEARN-AI. Health check: zearn-backend.onrender.com/health.', category: 'self-knowledge', source: 'zearn-build', confidence: 0.99 },
  { fact: 'ZEARN AI learns from every conversation: extracts facts from responses (25% probability), learns from web search results, improves from user ratings (-1 triggers self-correction fact storage).', category: 'self-knowledge', source: 'zearn-build', confidence: 0.98 },
  { fact: 'ZEARN AI specializes in: code generation (45+ languages), security auditing, system architecture design, Uganda tech ecosystem (MTN MoMo, AgriBridge, Africa\'s Talking), and frontier technology (quantum, BCI, neuromorphic, DNA computing, swarm AI).', category: 'self-knowledge', source: 'zearn-build', confidence: 0.99 },

  // ── FRONTIER TECH READINESS ───────────────────────────────────
  { fact: 'Frontier technology readiness ranking (2026): 1) Swarm AI 85% — works today with CrewAI/AutoGen, 2) Neuromorphic 70% — cloud access via BrainChip Akida, 3) Quantum AI 55% — free IBM cloud, 4) BCI 40% — EEG data free, 5) DNA Computing 20% — simulation only.', category: 'frontier-tech', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'AGI (Artificial General Intelligence) definition: AI that can reason, learn, and adapt across any domain — unlike narrow AI (GPT, Gemini) which excels at language but fails at novel physical tasks. No confirmed AGI exists as of 2026.', category: 'frontier-tech', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'Neuromorphic computing mimics the brain by fusing memory and processing together (unlike von Neumann architecture where they are separate) — eliminating the memory bottleneck that limits GPU efficiency.', category: 'frontier-tech', source: 'beyond-ai-toolkit', confidence: 0.95 },
  { fact: 'The frontier technology build order for a student: Week 1-2: Swarm AI (pip install crewai), Week 3-4: Neuromorphic (pip install snntorch), Month 2: BCI (pip install mne), Month 3: Quantum (pip install qiskit), Month 4+: DNA (pip install biopython).', category: 'frontier-tech', source: 'beyond-ai-toolkit', confidence: 0.92 },

];

// ══════════════════════════════════════════════════════════════
// SEEDER
// ══════════════════════════════════════════════════════════════

async function createTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS knowledge (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      fact TEXT NOT NULL UNIQUE,
      source TEXT DEFAULT 'manual',
      confidence FLOAT DEFAULT 0.8,
      category TEXT DEFAULT 'general',
      created_at TIMESTAMP DEFAULT NOW(),
      times_used INTEGER DEFAULT 0
    )
  `);
  console.log('✅ Knowledge table ready');
}

async function seed() {
  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║   ZEARN AI — Knowledge Seeder v2                ║');
  console.log('║   Creator: Mugumya Zeal, Uganda 🇺🇬              ║');
  console.log('╚══════════════════════════════════════════════════╝\n');

  await createTable();

  const categories = {};
  let inserted = 0, skipped = 0;

  for (const item of KNOWLEDGE) {
    try {
      const result = await pool.query(
        `INSERT INTO knowledge (fact, source, confidence, category)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (fact) DO UPDATE
           SET confidence = GREATEST(knowledge.confidence, $3),
               source = $2
         RETURNING (xmax = 0) AS was_inserted`,
        [item.fact, item.source, item.confidence, item.category]
      );
      if (result.rows[0].was_inserted) {
        inserted++;
        categories[item.category] = (categories[item.category] || 0) + 1;
      } else {
        skipped++;
      }
    } catch (err) {
      console.error(`  ✗ ${item.fact.slice(0, 60)}…\n    Error: ${err.message}`);
    }
  }

  // Print summary
  console.log(`\n📚 Seeding complete:`);
  console.log(`   ✅ Inserted: ${inserted} new facts`);
  console.log(`   ⏭  Skipped:  ${skipped} (already exist)`);
  console.log(`\n📂 By category:`);
  Object.entries(categories).sort((a,b) => b[1]-a[1]).forEach(([cat, count]) => {
    const bar = '█'.repeat(count);
    console.log(`   ${cat.padEnd(20)} ${bar} (${count})`);
  });

  // Total count
  const total = await pool.query('SELECT COUNT(*) FROM knowledge');
  console.log(`\n🧠 Total facts in ZEARN's brain: ${total.rows[0].count}`);
  console.log('\n✨ ZEARN AI knowledge base updated!\n');

  await pool.end();
}

seed().catch(err => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
