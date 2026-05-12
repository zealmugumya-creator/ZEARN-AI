# 🧠 Universal AI Knowledge System — Complete Project v3

A modular, educational AI agent with deep knowledge across 16 domains.
Every file is standalone — use only what you need.

---

## 📦 Complete File Index (26 files)

### 🔧 Core Infrastructure (7 files)
| File | Purpose |
|---|---|
| `agent_server.py` | FastAPI server + CLI entry point |
| `agent_memory.py` | Short-term session + long-term vector memory |
| `core_security.py` | Input validation, redaction, audit logging |
| `intent_router.py` | Auto-routes queries to 16 skill domains |
| `llm_ollama.py` | Local LLM via Ollama (Llama3, Mistral, Phi3...) |
| `llm_local_gguf.py` | Fully offline LLM via llama.cpp |
| `llm_huggingface.py` | HuggingFace Transformers GPU/CPU |

### 🎯 Knowledge Skills (16 domains, 16 files)
| File | Coverage |
|---|---|
| `skill_cybersec_defense.py` | OWASP Top 10, CVE lookup, cryptography, STRIDE, incident response, compliance, SSL, passwords |
| `skill_coding_assistant.py` | 12 languages, 11 algorithms, 20+ patterns, regex, concurrency, system design, code smells |
| `skill_math_reasoning.py` | Calculus, linear algebra, statistics, geometry, finance, number theory, graph theory, digital systems |
| `skill_data_analysis.py` | Stats, ML algorithms, pandas, time series, SQL advanced, data quality, visualisation |
| `skill_web_research.py` | Wikipedia, arXiv, PubMed, DuckDuckGo, news RSS, country data, weather, GitHub trending |
| `skill_science_knowledge.py` | Physics (classical/quantum/relativity), chemistry, biology, astronomy, earth sciences |
| `skill_history_knowledge.py` | Ancient civilisations, world history, political systems, philosophy, economics, religions |
| `skill_language_linguistics.py` | Linguistics, 12 world languages, NLP/transformers, grammar, communication theory |
| `skill_psychology_knowledge.py` | Cognition, social psychology, development, mental health, neuroscience, wellbeing |
| `skill_technology_knowledge.py` | Hardware, cloud computing, networking, software principles, emerging tech |
| `skill_medicine_health.py` | Anatomy, physiology, pharmacology, diseases, nutrition, first aid, public health |
| `skill_arts_culture.py` | Music theory, art history, literature, film, architecture, photography |
| `skill_law_legal.py` | Legal systems, contract law, human rights, IP, criminal law, GDPR |
| `skill_finance_investing.py` | Personal finance, investing, accounting, financial markets, risk management |
| `skill_environment_climate.py` | Climate science, renewable energy, biodiversity, sustainability, environmental policy |
| `skill_logic_reasoning.py` | Formal logic, proofs, fallacies, critical thinking, Bayes, game theory, set theory |

### 🔗 Intelligence Layer (2 files)
| File | Purpose |
|---|---|
| `knowledge_graph.py` | 60+ concept nodes, 90+ connections, learning paths, cross-domain insights |
| `update_scheduler.py` | Daily CVE fetch, arXiv papers, news RSS, knowledge snapshots, self-reflection |

### 📚 Reference (1 file)
| File | Purpose |
|---|---|
| `security_knowledge_base.py` | Deep security knowledge base + self-learning engine (CuriousLearner) |

---

## 🚀 Quick Start

### Zero-install CLI
```bash
python agent_server.py --cli
```

### Full API server
```bash
pip install fastapi uvicorn requests pyyaml
python agent_server.py
# Docs: http://localhost:8000/docs
```

### Use any skill directly
```python
# Any skill file has a run() function
from skill_science_knowledge   import run as science
from skill_history_knowledge   import run as history
from skill_psychology_knowledge import run as psych
from skill_medicine_health     import run as medicine
from skill_arts_culture        import run as arts
from skill_law_legal           import run as law
from skill_finance_investing   import run as finance
from skill_environment_climate import run as environment
from skill_logic_reasoning     import run as logic

print(science("quantum mechanics principles"))
print(history("ancient Roman civilisation"))
print(psych("Piaget cognitive stages"))
print(medicine("CPR first aid steps"))
print(arts("music chord progressions"))
print(law("GDPR individual rights"))
print(finance("compound interest formula"))
print(environment("climate tipping points"))
print(logic("Bayes theorem probability"))
```

### Cross-domain knowledge graph
```python
from knowledge_graph import get_connections, get_path, get_cross_domain_concepts, LEARNING_PATHS

# What connects to machine learning?
connections = get_connections("machine_learning")

# Path from probability to NLP
path = get_path("probability", "nlp")
# → probability → statistics → machine_learning → nlp

# Most connected concepts across domains
hubs = get_cross_domain_concepts()

# Follow a structured learning path
path = LEARNING_PATHS["Machine_Learning_Engineer"]
```

### Automated knowledge updates
```bash
pip install schedule requests
python update_scheduler.py          # run forever (daily updates)
python update_scheduler.py --once   # run all tasks once
python update_scheduler.py --status # show journal summary
python update_scheduler.py --latest # show recent entries
python update_scheduler.py --search "quantum"  # search journal
```

### Full agent pipeline with LLM
```bash
# Install Ollama from https://ollama.com
ollama pull llama3
ollama serve
```
```python
from agent_server import process_query
result = process_query("explain entropy in information theory",
                       user_id="alice", use_llm=True)
print(result["response"])
```

---

## 📡 API Endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/ask` | Send query (set use_llm=true for LLM enrichment) |
| GET | `/skills` | List all 16 domains with trigger keywords |
| GET | `/history/{user_id}` | Conversation history |
| GET | `/health` | Server status + memory stats |
| GET | `/docs` | Interactive Swagger UI |

---

## 🗺️ Auto-Routing Examples

| Query | Routes to |
|---|---|
| `calculate sqrt(256)` | math |
| `what is XSS?` | security |
| `Newton laws of motion` | science |
| `Piaget cognitive stages` | psychology |
| `ancient Rome civilisation` | history |
| `NLP transformer architecture` | language |
| `SOLID principles` | technology |
| `Dijkstra algorithm` | coding |
| `pandas groupby aggregation` | data |
| `latest arxiv AI papers` | research |
| `heart anatomy physiology` | medicine |
| `music chord progressions` | arts |
| `GDPR data protection rights` | law |
| `compound interest formula` | finance |
| `climate tipping points` | environment |
| `Bayes theorem fallacies` | logic |

---

## 🔗 Knowledge Graph Highlights

**Top cross-domain bridge concepts:**
- `probability` → connects math, science, technology, psychology, logic, finance
- `machine_learning` → connects technology, math, data, language, security
- `cryptography` → connects math, technology, security, law
- `ethics` → connects history, law, psychology, philosophy
- `entropy` → connects math, science, technology, language (information theory)

**Cross-domain insights:**
- Entropy appears in physics, information theory, linguistics, and ML loss functions
- Network effects manifest in internet, financial markets, ecosystems, and social systems
- Feedback loops connect biology, climate, economics, and psychology
- Optimisation underlies evolution, gradient descent, and market competition
- Bayesian reasoning connects statistics, medicine, law, and cognitive science

---

## 📊 Knowledge Statistics

| Domain | Key Coverage |
|---|---|
| Security | OWASP Top 10, 8 attack categories, crypto, forensics, cloud, mobile, API, container |
| Coding | 12 languages, 11 algorithms, 25+ patterns, 25 security patterns, system design, concurrency |
| Math | Calculus, 15 unit conversions, 13 data structures, graph theory, finance, information theory |
| Data | 15+ stats tests, 7 ML families, 30+ pandas ops, time series, SQL advanced patterns |
| Science | 5 physics branches, organic chemistry, genetics, stellar evolution, scientific method |
| History | 6 civilisations, 40+ timeline events, 14 philosophers, logic fallacies, 6 religions |
| Psychology | 7 branches, biases, social experiments, Piaget/Erikson, neuroscience |
| Technology | CPU/GPU/storage, 3 cloud providers, 6 emerging tech areas, SOLID, observability |
| Medicine | 12 body systems, 5 disease categories, pharmacology, nutrition, first aid, public health |
| Arts | 7 music theory areas, 16 art movements, 8 literary periods, cinematic techniques |
| Law | 2 legal systems, contract law, ECHR rights, 4 IP types, criminal law, GDPR |
| Finance | 7 asset classes, valuation methods, accounting, 3 market sections, risk measures |
| Environment | Climate science, 6 renewable types, biodiversity, net zero pathways, Paris Agreement |
| Logic | Propositional + predicate logic, 25+ fallacies, 5 proof types, game theory, set theory |
| Knowledge Graph | 60+ concepts, 90+ connections, 5 learning paths, 8 cross-domain insights |

**Total: ~15,000 lines of structured knowledge across 26 files.**

---

## ⚡ Install All Dependencies

```bash
pip install fastapi uvicorn requests beautifulsoup4 pyyaml \
            chromadb sentence-transformers numpy pandas matplotlib \
            cryptography bcrypt schedule aiohttp rich loguru
```

---

## 🎯 Purpose

Built exclusively for:
- Building and studying AI agent architectures
- Educational research across 16 knowledge domains
- Cross-domain learning and concept connection
- Defensive cybersecurity awareness
- Offline-capable AI without cloud dependencies
