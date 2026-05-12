# ZEARN AI + NEXUS BROWSER — COMPLETE SETUP GUIDE
## Built by Mugumya Zeal, Uganda 🇺🇬

---

## PROJECT STRUCTURE

```
zearn/
├── server/              ← Zearn AI backend (Node.js + PostgreSQL)
│   ├── index.js         ← Main server with all AI endpoints
│   ├── seedKnowledge.js ← Loads knowledge into database
│   ├── package.json     ← Dependencies
│   └── .env.example     ← Environment variables template
├── knowledge/           ← Knowledge base (205 facts, 10 files)
│   ├── 01_core_intelligence.json
│   ├── 02_security_deep.json
│   ├── 03_languages_deep.json
│   ├── 04_algorithms_systems.json
│   ├── 05_world_knowledge.json
│   ├── 06_frameworks_tools.json
│   ├── 07_science_world.json
│   ├── 08_ai_future_tech.json
│   ├── 09_code_patterns.json
│   └── 10_advanced_patterns.json
└── NEXUS_Browser/       ← Agentic AI Browser
    ├── nexus.html       ← Complete browser (open directly in Chrome)
    ├── main.js          ← Electron desktop app
    ├── preload.js       ← Secure IPC bridge
    ├── intelligence.js  ← Code generation templates + vuln scanner
    ├── knowledge.js     ← In-browser knowledge base
    ├── package.json     ← Electron dependencies
    └── README.md        ← Browser-specific guide
```

---

## STEP 1 — GET YOUR CREDENTIALS

### Neon PostgreSQL (free)
1. Go to **console.neon.tech**
2. Sign up / sign in
3. Create a new project
4. Click **Connection Details**
5. Click **Show Password**
6. Copy the full connection string (starts with `postgresql://`)

### Gemini API Key (free)
1. Go to **aistudio.google.com**
2. Click **Get API key** → **Create API key**
3. Copy the key (starts with `AIza`)

---

## STEP 2 — CONFIGURE SERVER

```bash
cd server
cp .env.example .env
```

Edit `.env` and fill in:
```
DATABASE_URL=postgresql://neondb_owner:YOUR_PASSWORD@ep-xxx.neon.tech/neondb?sslmode=require
GEMINI_API_KEY=AIzaSyYOUR_KEY_HERE
ADMIN_TOKEN=choose_any_strong_secret_here
PORT=3001
```

---

## STEP 3 — INSTALL AND SEED

```bash
cd server
npm install
npm run seed
```

The seeder will:
- Create all database tables automatically
- Load all 205 knowledge facts into PostgreSQL
- Show a summary of what was seeded

Expected output:
```
🌱 ZEARN KNOWLEDGE SEEDER
   Creator: Mugumya Zeal, Uganda 🇺🇬

✅ 01_core_intelligence.json         +20 new, 0 skipped
✅ 02_security_deep.json             +21 new, 0 skipped
...
TOTAL: 205 facts seeded
🧠 Total facts in brain: 205
🚀 Zearn is ready. Start server: npm run dev
```

---

## STEP 4 — START THE SERVER

```bash
npm run dev
```

Server starts on port 3001. You should see:
```
╔═══════════════════════════════════════════════╗
║  ZEARN AI — AUTONOMOUS INTELLIGENCE SERVER   ║
║  Creator: Mugumya Zeal, Uganda 🇺🇬             ║
║  Port: 3001                                   ║
║  Status: ONLINE — CONTINUOUSLY LEARNING       ║
╚═══════════════════════════════════════════════╝
```

Test it works: http://localhost:3001/health

---

## STEP 5 — OPEN NEXUS BROWSER

### Option A — Instant (no install)
Just open `nexus.html` in Chrome or Firefox. Everything works.

### Option B — Desktop App (real network tools)
```bash
cd NEXUS_Browser
npm install
npm start
```

### Option C — With Zearn AI connected
NEXUS automatically connects to Zearn backend at `http://localhost:3001/api`.
Start the server first, then open NEXUS — you'll see the green "AI Connected" indicator.

---

## WHAT ZEARN CAN DO

### Code Generation (any language)
- TypeScript, Python, Rust, Go, Java, Kotlin, Swift, C/C++
- PHP, Ruby, Bash, SQL, Solidity, Assembly, CUDA, Lua, Dart
- Complete production-ready code — never truncated
- All imports included, all errors handled

### Bug Detection
- Null pointer dereferences
- Off-by-one errors
- Unhandled promise rejections
- Memory leaks (event listeners, intervals)
- Race conditions
- Integer overflow
- Infinite loops

### Security Vulnerability Detection
- SQL injection, XSS, CSRF, SSRF
- JWT algorithm confusion attacks
- IDOR and missing authorization
- Hardcoded secrets
- Weak cryptography
- Path traversal
- Command injection
- Authentication bypass patterns

### Loophole Finding
- Business logic vulnerabilities
- API loopholes (parameter pollution, mass assignment)
- Authentication flaws (token reuse, race conditions)
- Database vulnerabilities
- Infrastructure misconfigurations

### Universal Knowledge
- 205 seeded facts + continuously learning every 2 hours
- Physics, mathematics, biology, history, philosophy
- Uganda/Africa tech ecosystem (MTN MoMo, Africa's Talking, USSD)
- All programming paradigms

---

## NEXUS BROWSER FEATURES

### Home
- AI agent bar — type anything, Zearn executes autonomously

### AI Agent
- Full streaming chat with Zearn
- Session history in sidebar
- Handles code, security, OSINT, dark web, terminal commands

### Code Lab
- 19 languages with syntax awareness
- Ctrl+G generates code from description
- Bug finder with line numbers
- Security scanner (OWASP Top 10)
- AI assistant in side panel

### Terminal
- AI-interpreted commands
- Real hacking tools: nmap, sqlmap, nikto, gobuster, hydra, hashcat
- History with arrow keys
- `zearn <question>` sends to AI agent

### Dark Web (Tor Browser)
15 categories, 40+ verified .onion sites:
- Directories (Hidden Wiki, Ahmia, DuckDuckGo onion)
- Security Research (Exploit-DB, CVE mirrors, VulnHub)
- Whistleblowing (SecureDrop, WikiLeaks)
- Privacy Tools (Tor Project, Tails OS)
- News Mirrors (BBC, NYT, ProPublica)
- Encrypted Email (ProtonMail, Tutanota)
- Forums (Dread, Hidden Answers)
- Academic (Sci-Hub, Library Genesis)
- Hacking Training (HackTheBox, TryHackMe)

**Real .onion browsing** requires Tor daemon:
```bash
sudo apt install tor    # Linux/WSL
brew install tor        # macOS
npm start               # NEXUS auto-detects Tor
```

---

## API ENDPOINTS

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/chat/:id | Streaming AI chat |
| POST | /api/generate/code | Code generation |
| POST | /api/generate/explain | Code analysis (explain/review/debug/optimize) |
| POST | /api/vision/analyze | Image analysis |
| POST | /api/execute | Code execution (Piston API) |
| POST | /api/search | Web search with learning |
| GET | /api/conversations | List conversations |
| POST | /api/conversations | Create conversation |
| GET | /api/admin/stats | Admin statistics |
| POST | /api/admin/learn | Trigger learning on topic |
| GET | /health | Health check |

---

## DEPLOY TO PRODUCTION

### Backend → Railway
```bash
# Install Railway CLI
npm i -g @railway/cli
railway login
railway init
railway up

# Set environment variables in Railway dashboard:
# DATABASE_URL, GEMINI_API_KEY, ADMIN_TOKEN, PORT
```

### Frontend → Vercel
```bash
# If you have a React frontend
npm i -g vercel
vercel

# Set VITE_API_URL=https://your-backend.railway.app/api
```

### NEXUS Browser → Build installer
```bash
cd NEXUS_Browser
npm run build-linux    # AppImage for Linux
npm run build-win      # .exe installer for Windows
npm run build-mac      # .dmg for macOS
```

---

## ARCHITECTURE

```
┌─────────────────────────────────────────┐
│  NEXUS Browser (Chrome/Electron)        │
│  ┌──────────┐ ┌──────────┐ ┌─────────┐ │
│  │ AI Agent │ │ Code Lab │ │  Dark   │ │
│  │ (Chat)   │ │ (Editor) │ │  Web    │ │
│  └────┬─────┘ └────┬─────┘ └─────────┘ │
└───────┼────────────┼────────────────────┘
        │ HTTP/SSE   │
┌───────▼────────────▼────────────────────┐
│  Zearn AI Server (Node.js :3001)        │
│  ┌──────────────────────────────────┐   │
│  │  Gemini 1.5 Pro (generation)     │   │
│  │  RAG (retrieves relevant facts)  │   │
│  │  Self-reflection learning        │   │
│  │  Autonomous learning (2hrs)      │   │
│  └──────────────────────────────────┘   │
└────────────────┬────────────────────────┘
                 │
┌────────────────▼────────────────────────┐
│  Neon PostgreSQL                        │
│  ┌──────────┐ ┌───────────┐ ┌────────┐ │
│  │knowledge │ │ messages  │ │ memory │ │
│  │ (205+)   │ │(chat hist)│ │ (RAG)  │ │
│  └──────────┘ └───────────┘ └────────┘ │
└─────────────────────────────────────────┘
```

---

## CREATOR

**Mugumya Zeal**
Full-stack developer, Uganda 🇺🇬
GitHub: zealmugumya-creator
Email: zealmugumya@gmail.com
Projects: AgriBridge Uganda · Uni Bot v8 · Zearn AI · NEXUS Browser

---

*Zearn AI + NEXUS Browser v4.0*
*The most intelligent coding AI and most capable browser of this time and beyond.*
