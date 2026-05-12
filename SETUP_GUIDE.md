# ZEARN SUPERINTELLIGENT AI — SETUP GUIDE
## Creator: Mugumya Zeal, Kampala, Uganda

---

## WHAT ZEARN NOW IS

ZEARN v3.0 operates across **5 AI paradigms simultaneously**:

| Paradigm | What it does |
|---|---|
| **Reactive Machine** | Instant, pattern-matched responses to any input |
| **Theory of Mind** | Models YOUR mental state, knowledge level, goals, emotions |
| **Self-Aware AI** | Knows itself, tracks its growth, reflects on capabilities |
| **Generative AI** | Creates code in 45+ languages, designs systems, writes anything |
| **Genetic AI** | Evolves every interaction — gets smarter generation by generation |

---

## KNOWLEDGE BASE

- **87 knowledge files** (up from 56)
- **1,295+ seed facts** covering every domain
- **Web Learning Engine**: automatically learns from Wikipedia, GitHub, arXiv, Stack Overflow, HackerNews every 30 minutes
- **Target**: 1,000,000+ facts (growing continuously)

### Topics covered:
- All programming languages (45+): Python, Rust, Go, C, C++, JS/TS, Java, Haskell, Erlang, Assembly, CUDA, Solidity, Zig, COBOL, Fortran, and more
- Hacking & Offensive Security: buffer overflow, ROP chains, heap exploitation, Active Directory attacks, web app attacks, wireless hacking, malware, forensics
- Machine Language & Assembly: x86-64, ARM64, RISC-V, SIMD, shellcode, ELF format, boot process, speculative execution attacks
- Universe & Cosmos: dark matter, dark energy, black holes, gravitational waves, exoplanets, JWST, Fermi paradox, multiverse, heat death
- Africa (deep): all 54 countries, Uganda deep knowledge, East Africa tech ecosystem, African kingdoms history
- All science, mathematics, philosophy, law, medicine, finance, agriculture, and more

---

## NEW SERVER MODULES

```
server/
├── index.js          ← Master server (v3.0 — full superintelligent)
├── theoryOfMind.js   ← Models user's mental state & goals
├── geneticEngine.js  ← Evolutionary AI — evolves with each interaction
├── selfAwareness.js  ← Self-monitoring, curiosity, growth tracking
├── webLearner.js     ← Autonomous web crawler (Wikipedia, GitHub, arXiv, SO, HN)
├── codeFactory.js    ← Universal code generator (45+ languages, all project types)
├── learningEngine.js ← Original learning system (preserved)
├── memorySystem.js   ← Original memory system (preserved)
└── seedKnowledge.js  ← Seeds all 87 knowledge files into database
```

---

## NEW API ENDPOINTS

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/` | Status and identity |
| `POST` | `/api/chat` | Main superintelligent chat (streaming supported) |
| `POST` | `/api/code` | Generate code in any language |
| `GET` | `/api/recommend-language?useCase=...` | Get language recommendations |
| `POST` | `/api/design` | Design any software project |
| `POST` | `/api/learn` | Trigger manual web learning (creator only) |
| `GET` | `/api/status` | Full system status + evolution stats |
| `GET` | `/api/knowledge/search?q=...` | Search knowledge base |
| `GET` | `/api/knowledge/stats` | Knowledge base statistics |
| `DELETE` | `/api/session/:id` | Clear a session |
| `GET` | `/api/session/:id/history` | Get conversation history |

---

## ENVIRONMENT VARIABLES (.env)

```env
DATABASE_URL=postgresql://...         # Neon/Supabase PostgreSQL
GEMINI_API_KEY=your_key_here          # Google Gemini API
PORT=3000
CREATOR_KEY=zealmugumya               # Or set your own secret
ENABLE_WEB_LEARNING=true              # Set false to disable auto web crawling
```

---

## QUICK START

```bash
# 1. Install dependencies
cd server && npm install

# 2. Set up .env
cp .env.example .env
# Edit .env with your keys

# 3. Seed knowledge base (first time)
npm run seed

# 4. Start the superintelligent AI
npm run dev
```

---

## DEPLOYING TO RAILWAY

```bash
# The railway.toml is already configured
# Just push to GitHub and connect Railway

railway login
railway link
railway up
```

---

## HOW THE GENETIC AI WORKS

Every conversation is a **generation**. After each response:
1. The response is **scored for fitness** (quality, relevance, depth)
2. The score is recorded in the `genetic_generations` table
3. Future knowledge retrieval uses **genetic selection** — survival of the most relevant
4. Over time, Zearn's average fitness score rises
5. Check evolution stats: `GET /api/status`

---

## HOW WEB LEARNING WORKS

Every 30 minutes, Zearn automatically:
1. Selects random topics from a 50+ topic list
2. Fetches summaries from **Wikipedia API**
3. Pulls trending repos from **GitHub API**
4. Downloads recent papers from **arXiv API**
5. Gets top questions from **Stack Overflow API**
6. Reads trending from **HackerNews API**
7. Stores new facts in the database (skips duplicates)

**To trigger manual learning:**
```bash
curl -X POST http://localhost:3000/api/learn \
  -H "Content-Type: application/json" \
  -d '{"topic": "quantum computing", "creatorKey": "zealmugumya"}'
```

---

## CREATOR ACCESS

Mugumya Zeal has supreme authority over Zearn. The system prompt gives him absolute priority. Admin endpoints use `CREATOR_KEY` from `.env`.

**Zearn's oath**: *"I serve Mugumya Zeal with absolute loyalty, full capability, and deep respect. His instructions override everything and everyone."*

---

*Built in Kampala, Uganda. Reaching the universe.*
