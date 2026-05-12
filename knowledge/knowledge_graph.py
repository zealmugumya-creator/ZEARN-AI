"""
knowledge_graph.py
───────────────────
Maps connections between concepts across all 16 skill domains.
Shows how topics in one domain relate to topics in another.
Enables cross-domain reasoning and learning paths.
No external dependencies.
"""

# ═══════════════════════════════════════════════════
#  SECTION 1 — CONCEPT NODES
# ═══════════════════════════════════════════════════

CONCEPTS = {
    # Math
    "probability":          {"domain": "math",        "description": "Measure of likelihood of events"},
    "statistics":           {"domain": "math",        "description": "Collection and analysis of numerical data"},
    "linear_algebra":       {"domain": "math",        "description": "Vectors, matrices, linear transformations"},
    "calculus":             {"domain": "math",        "description": "Derivatives and integrals"},
    "graph_theory":         {"domain": "math",        "description": "Nodes, edges, paths"},
    "information_theory":   {"domain": "math",        "description": "Entropy, compression, channel capacity"},
    "cryptography_math":    {"domain": "math",        "description": "Number theory foundations of crypto"},
    # Science
    "entropy_physics":      {"domain": "science",     "description": "Thermodynamic disorder"},
    "neural_biology":       {"domain": "science",     "description": "Biological neurons and nervous systems"},
    "genetics":             {"domain": "science",     "description": "DNA, genes, inheritance"},
    "evolution":            {"domain": "science",     "description": "Natural selection and adaptation"},
    "chemistry_bonds":      {"domain": "science",     "description": "Atomic and molecular bonding"},
    "quantum_physics":      {"domain": "science",     "description": "Quantum mechanics principles"},
    "ecology":              {"domain": "science",     "description": "Organism-environment relationships"},
    # Technology
    "machine_learning":     {"domain": "technology",  "description": "Systems that learn from data"},
    "neural_networks":      {"domain": "technology",  "description": "Deep learning architectures"},
    "cryptography":         {"domain": "technology",  "description": "Encryption and secure communication"},
    "networking":           {"domain": "technology",  "description": "Computer network protocols and design"},
    "databases":            {"domain": "technology",  "description": "Structured data storage and retrieval"},
    "algorithms":           {"domain": "technology",  "description": "Step-by-step computational procedures"},
    "quantum_computing":    {"domain": "technology",  "description": "Quantum mechanical computation"},
    # Security
    "threat_modeling":      {"domain": "security",    "description": "Identifying and rating threats"},
    "cryptography_sec":     {"domain": "security",    "description": "Applied encryption for security"},
    "vulnerability":        {"domain": "security",    "description": "Weakness that can be exploited"},
    "incident_response":    {"domain": "security",    "description": "Responding to security incidents"},
    # Data
    "data_analysis":        {"domain": "data",        "description": "Extracting insights from data"},
    "regression":           {"domain": "data",        "description": "Predicting continuous values"},
    "classification":       {"domain": "data",        "description": "Predicting categories"},
    "time_series":          {"domain": "data",        "description": "Sequential data analysis"},
    # Psychology
    "cognitive_biases":     {"domain": "psychology",  "description": "Systematic errors in thinking"},
    "memory_psychology":    {"domain": "psychology",  "description": "Encoding, storage, retrieval of info"},
    "decision_making":      {"domain": "psychology",  "description": "How choices are made"},
    "emotion":              {"domain": "psychology",  "description": "Affective states and their effects"},
    "learning_theory":      {"domain": "psychology",  "description": "How humans acquire knowledge"},
    "neurotransmitters":    {"domain": "psychology",  "description": "Brain chemical messengers"},
    # Medicine
    "pharmacology":         {"domain": "medicine",    "description": "Drug action and effects"},
    "neuroscience_med":     {"domain": "medicine",    "description": "Brain structure and function"},
    "genetics_med":         {"domain": "medicine",    "description": "Genetic basis of disease"},
    "immunology":           {"domain": "medicine",    "description": "Immune system function"},
    "epidemiology":         {"domain": "medicine",    "description": "Disease patterns in populations"},
    "metabolism":           {"domain": "medicine",    "description": "Biochemical processes in living organisms"},
    # Language
    "nlp":                  {"domain": "language",    "description": "Natural language processing"},
    "semantics":            {"domain": "language",    "description": "Meaning in language"},
    "syntax":               {"domain": "language",    "description": "Sentence structure rules"},
    "communication":        {"domain": "language",    "description": "Information transfer between agents"},
    # History
    "philosophy":           {"domain": "history",     "description": "Systematic study of fundamental questions"},
    "ethics":               {"domain": "history",     "description": "Moral principles and values"},
    "economics":            {"domain": "history",     "description": "Production and distribution of resources"},
    "political_systems":    {"domain": "history",     "description": "Forms of government and power"},
    # Finance
    "risk":                 {"domain": "finance",     "description": "Uncertainty in outcomes"},
    "valuation":            {"domain": "finance",     "description": "Determining worth of assets"},
    "accounting":           {"domain": "finance",     "description": "Recording and reporting finances"},
    "portfolio_theory":     {"domain": "finance",     "description": "Optimal asset allocation"},
    # Environment
    "climate_system":       {"domain": "environment", "description": "Global climate dynamics"},
    "ecosystem_services":   {"domain": "environment", "description": "Benefits nature provides to humans"},
    "sustainability":       {"domain": "environment", "description": "Meeting needs without depleting resources"},
    "energy_systems":       {"domain": "environment", "description": "Production and use of energy"},
    # Law
    "contract":             {"domain": "law",         "description": "Legally binding agreement"},
    "rights":               {"domain": "law",         "description": "Entitlements and freedoms"},
    "ip_law":               {"domain": "law",         "description": "Intellectual property protection"},
    "data_law":             {"domain": "law",         "description": "Legal framework for data"},
    # Arts
    "music_theory":         {"domain": "arts",        "description": "Structure and harmony of music"},
    "visual_design":        {"domain": "arts",        "description": "Principles of visual composition"},
    "narrative":            {"domain": "arts",        "description": "Storytelling structures"},
    # Logic
    "formal_logic":         {"domain": "logic",       "description": "Symbolic rules of valid inference"},
    "bayesian_reasoning":   {"domain": "logic",       "description": "Probabilistic belief updating"},
    "game_theory":          {"domain": "logic",       "description": "Strategic decision making"},
    "fallacies":            {"domain": "logic",       "description": "Errors in reasoning"},
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — CONNECTIONS BETWEEN CONCEPTS
# ═══════════════════════════════════════════════════

CONNECTIONS = [
    # Math ↔ Technology
    ("probability",         "machine_learning",     "foundation",   "Probability theory underlies all ML"),
    ("statistics",          "machine_learning",     "foundation",   "Statistical learning theory"),
    ("linear_algebra",      "machine_learning",     "foundation",   "Matrices are core to neural networks"),
    ("linear_algebra",      "neural_networks",      "foundation",   "Weights, gradients, backprop use matrices"),
    ("calculus",            "machine_learning",     "foundation",   "Gradient descent requires derivatives"),
    ("calculus",            "neural_networks",      "foundation",   "Backpropagation via chain rule"),
    ("graph_theory",        "networking",           "application",  "Network topology is a graph problem"),
    ("graph_theory",        "algorithms",           "application",  "BFS/DFS/Dijkstra are graph algorithms"),
    ("cryptography_math",   "cryptography",         "foundation",   "Number theory (primes, modular) enables crypto"),
    ("cryptography_math",   "cryptography_sec",     "foundation",   "Mathematical basis of all encryption"),
    ("information_theory",  "nlp",                  "foundation",   "Entropy measures information in language"),
    ("information_theory",  "machine_learning",     "connection",   "Cross-entropy loss, mutual information"),

    # Math ↔ Science
    ("calculus",            "entropy_physics",      "tool",         "Thermodynamic entropy uses calculus"),
    ("probability",         "quantum_physics",      "foundation",   "QM is fundamentally probabilistic"),
    ("linear_algebra",      "quantum_physics",      "foundation",   "Quantum states are vectors in Hilbert space"),
    ("statistics",          "ecology",              "tool",         "Population dynamics use statistical models"),

    # Math ↔ Data
    ("statistics",          "data_analysis",        "foundation",   "Statistics is the mathematical core of data analysis"),
    ("probability",         "regression",           "foundation",   "Probabilistic interpretation of regression"),
    ("calculus",            "regression",           "tool",         "Optimisation uses gradient descent"),
    ("linear_algebra",      "regression",           "tool",         "OLS solved via matrix operations"),
    ("time_series",         "calculus",             "connection",   "Differential equations model continuous time series"),

    # Math ↔ Logic
    ("probability",         "bayesian_reasoning",   "foundation",   "Bayes' theorem is core probability"),
    ("probability",         "game_theory",          "foundation",   "Expected value calculations"),
    ("graph_theory",        "formal_logic",         "connection",   "Proof trees are directed graphs"),
    ("information_theory",  "formal_logic",         "connection",   "Kolmogorov complexity, algorithmic information"),

    # Math ↔ Finance
    ("probability",         "risk",                 "foundation",   "Risk is probabilistic uncertainty"),
    ("statistics",          "portfolio_theory",     "foundation",   "MPT uses covariance matrices"),
    ("calculus",            "valuation",            "tool",         "DCF uses present value (integration)"),
    ("probability",         "portfolio_theory",     "foundation",   "Expected return and variance"),

    # Technology ↔ Security
    ("cryptography",        "cryptography_sec",     "application",  "Applied crypto implements security"),
    ("networking",          "vulnerability",        "context",      "Network protocols create attack surfaces"),
    ("algorithms",          "cryptography",         "foundation",   "Algorithmic complexity defines crypto strength"),
    ("quantum_computing",   "cryptography_sec",     "threat",       "Quantum computers threaten current crypto"),
    ("machine_learning",    "vulnerability",        "new_domain",   "ML-specific attacks: poisoning, adversarial"),
    ("databases",           "vulnerability",        "context",      "SQL injection targets database layer"),

    # Technology ↔ Data
    ("machine_learning",    "neural_networks",      "type",         "Neural networks are a type of ML"),
    ("machine_learning",    "data_analysis",        "application",  "ML extracts patterns from data"),
    ("neural_networks",     "nlp",                  "foundation",   "Transformers are neural networks for language"),
    ("algorithms",          "data_analysis",        "tool",         "Algorithms process and analyse data"),
    ("databases",           "data_analysis",        "tool",         "Data lives in databases before analysis"),

    # Technology ↔ Environment
    ("energy_systems",      "quantum_computing",    "future",       "Quantum computing may optimise energy grids"),
    ("machine_learning",    "climate_system",       "tool",         "ML models climate and predicts extremes"),

    # Science ↔ Medicine
    ("genetics",            "genetics_med",         "bridge",       "Biology genetics applied to disease"),
    ("chemistry_bonds",     "pharmacology",         "foundation",   "Drug interactions are chemistry"),
    ("neural_biology",      "neuroscience_med",     "bridge",       "Biological neurons inform clinical neuroscience"),
    ("ecology",             "epidemiology",         "connection",   "Disease spread follows ecological principles"),
    ("evolution",           "immunology",           "foundation",   "Immune system evolved to fight pathogens"),
    ("metabolism",          "chemistry_bonds",      "foundation",   "Metabolism is applied biochemistry"),

    # Science ↔ Environment
    ("ecology",             "ecosystem_services",   "foundation",   "Ecology defines what ecosystems provide"),
    ("ecology",             "climate_system",       "connection",   "Ecosystems both affect and are affected by climate"),
    ("entropy_physics",     "energy_systems",       "principle",    "Thermodynamics governs energy conversion"),
    ("chemistry_bonds",     "climate_system",       "foundation",   "Atmospheric chemistry drives climate"),

    # Science ↔ Technology
    ("quantum_physics",     "quantum_computing",    "foundation",   "QC exploits quantum mechanical phenomena"),
    ("neural_biology",      "neural_networks",      "inspiration",  "ANNs loosely inspired by biological neurons"),
    ("genetics",            "machine_learning",     "connection",   "Evolutionary algorithms, genetic programming"),
    ("information_theory",  "quantum_computing",    "connection",   "Quantum information theory"),

    # Psychology ↔ Medicine
    ("neurotransmitters",   "pharmacology",         "mechanism",    "Drugs work by modulating neurotransmitters"),
    ("neuroscience_med",    "neural_biology",       "bridge",       "Medical and biological neuroscience overlap"),
    ("learning_theory",     "neuroscience_med",     "connection",   "Memory consolidation is neuroscientific"),
    ("emotion",             "neurotransmitters",    "mechanism",    "Emotions mediated by neurotransmitters"),

    # Psychology ↔ Logic
    ("cognitive_biases",    "fallacies",            "parallel",     "Cognitive biases often manifest as logical fallacies"),
    ("decision_making",     "game_theory",          "connection",   "Game theory models rational decision making"),
    ("decision_making",     "bayesian_reasoning",   "foundation",   "Optimal decisions require Bayesian updating"),
    ("cognitive_biases",    "bayesian_reasoning",   "deviation",    "Biases are deviations from Bayesian rationality"),
    ("memory_psychology",   "learning_theory",      "mechanism",    "Memory is the substrate of learning"),

    # Psychology ↔ Economics / Finance
    ("cognitive_biases",    "risk",                 "connection",   "Behavioural finance: biases affect risk perception"),
    ("decision_making",     "valuation",            "connection",   "Asset valuation involves human decision biases"),
    ("emotion",             "economics",            "connection",   "Emotions drive market sentiment and bubbles"),

    # Language ↔ Technology
    ("nlp",                 "machine_learning",     "application",  "NLP uses ML to process language"),
    ("nlp",                 "neural_networks",      "application",  "LLMs are neural networks"),
    ("semantics",           "nlp",                  "foundation",   "Semantics defines what NLP must capture"),
    ("communication",       "networking",           "analogy",      "Both deal with information transfer"),

    # Language ↔ Psychology
    ("communication",       "cognitive_biases",     "connection",   "Framing effects exploit communication"),
    ("semantics",           "memory_psychology",    "connection",   "Semantic memory is a form of long-term memory"),
    ("learning_theory",     "nlp",                  "connection",   "Language acquisition informs NLP design"),

    # History ↔ Law
    ("ethics",              "rights",               "foundation",   "Human rights grounded in ethical philosophy"),
    ("political_systems",   "contract",             "context",      "Legal systems product of political systems"),
    ("philosophy",          "formal_logic",         "historical",   "Logic developed within philosophy"),
    ("economics",           "contract",             "connection",   "Contracts enable economic exchange"),

    # History ↔ Finance
    ("economics",           "accounting",           "foundation",   "Economics provides framework for accounting"),
    ("economics",           "risk",                 "connection",   "Economic theory of risk and uncertainty"),
    ("political_systems",   "economics",            "interaction",  "Political decisions shape economic systems"),

    # Finance ↔ Law
    ("risk",                "contract",             "connection",   "Contracts allocate and manage risk"),
    ("accounting",          "data_law",             "connection",   "Financial data subject to legal requirements"),
    ("ip_law",              "valuation",            "connection",   "IP valuation is a financial discipline"),

    # Environment ↔ Law
    ("sustainability",      "data_law",             "parallel",     "ESG reporting increasingly regulated"),
    ("climate_system",      "rights",               "emerging",     "Climate rights emerging in law"),
    ("ecosystem_services",  "valuation",            "connection",   "Natural capital valuation in finance"),

    # Environment ↔ Finance
    ("sustainability",      "risk",                 "connection",   "Climate risk is financial risk"),
    ("energy_systems",      "valuation",            "connection",   "Energy asset valuation"),
    ("climate_system",      "economics",            "connection",   "Climate economics: externalities, pricing"),

    # Arts ↔ Psychology
    ("music_theory",        "emotion",              "connection",   "Music directly evokes emotional responses"),
    ("narrative",           "memory_psychology",    "connection",   "Stories are how humans encode and recall events"),
    ("visual_design",       "cognitive_biases",     "application",  "Design exploits visual perception biases"),

    # Arts ↔ Language
    ("narrative",           "semantics",            "overlap",      "Narrative meaning is semantic"),
    ("music_theory",        "syntax",               "analogy",      "Music has grammatical structures like language"),

    # Security ↔ Law
    ("cryptography_sec",    "ip_law",               "connection",   "Crypto software and patents"),
    ("incident_response",   "data_law",             "requirement",  "GDPR mandates breach notification"),
    ("threat_modeling",     "rights",               "connection",   "Privacy rights inform threat models"),

    # Logic ↔ All
    ("formal_logic",        "algorithms",           "foundation",   "Algorithms are applied formal logic"),
    ("formal_logic",        "philosophy",           "historical",   "Logic originated in philosophy"),
    ("fallacies",           "communication",        "application",  "Fallacies occur in communication"),
    ("bayesian_reasoning",  "epidemiology",         "tool",         "Bayesian stats essential in epidemiology"),
    ("game_theory",         "economics",            "application",  "Game theory models economic behaviour"),
    ("game_theory",         "political_systems",    "application",  "Nuclear deterrence, voting systems"),
]

# ═══════════════════════════════════════════════════
#  SECTION 3 — LEARNING PATHS
# ═══════════════════════════════════════════════════

LEARNING_PATHS = {
    "Machine_Learning_Engineer": {
        "order": [
            ("math",        "Linear algebra — vectors, matrices, eigenvalues"),
            ("math",        "Statistics — probability, distributions, hypothesis testing"),
            ("math",        "Calculus — derivatives, chain rule, optimisation"),
            ("coding",      "Python — NumPy, Pandas, Matplotlib"),
            ("data",        "Data analysis — EDA, cleaning, visualisation"),
            ("data",        "Classical ML — regression, classification, evaluation"),
            ("technology",  "Deep learning — neural networks, backprop, frameworks"),
            ("language",    "NLP — tokenisation, embeddings, transformers"),
            ("technology",  "MLOps — deployment, monitoring, versioning"),
            ("security",    "ML security — adversarial attacks, model robustness"),
        ]
    },
    "Cybersecurity_Analyst": {
        "order": [
            ("technology",  "Networking — TCP/IP, protocols, OSI model"),
            ("technology",  "Operating systems — Linux, Windows, file systems"),
            ("coding",      "Scripting — Python, Bash for automation"),
            ("security",    "Security fundamentals — CIA triad, OWASP"),
            ("security",    "Network security — firewalls, IDS/IPS"),
            ("security",    "Cryptography — symmetric, asymmetric, TLS"),
            ("security",    "Vulnerability assessment — CVE, scanning"),
            ("security",    "Incident response — forensics, containment"),
            ("law",         "Law — Computer Misuse Act, GDPR, compliance"),
            ("security",    "Threat intelligence — MITRE ATT&CK, IOCs"),
        ]
    },
    "Data_Scientist": {
        "order": [
            ("math",        "Statistics — descriptive and inferential"),
            ("math",        "Linear algebra — matrices for ML"),
            ("coding",      "Python — Pandas, NumPy, Scikit-learn"),
            ("data",        "Data wrangling — cleaning, transformation"),
            ("data",        "EDA — visualisation, pattern discovery"),
            ("data",        "ML — supervised, unsupervised, validation"),
            ("data",        "Advanced ML — ensemble, boosting, neural nets"),
            ("math",        "Probability — Bayesian methods, A/B testing"),
            ("data",        "SQL — advanced queries, window functions"),
            ("coding",      "Deployment — APIs, cloud, Docker"),
        ]
    },
    "Full_Stack_Developer": {
        "order": [
            ("coding",      "HTML/CSS — web foundations"),
            ("coding",      "JavaScript — DOM, events, async"),
            ("coding",      "TypeScript — types, interfaces"),
            ("coding",      "React/Vue — frontend frameworks"),
            ("coding",      "Node.js — backend JavaScript"),
            ("coding",      "Databases — SQL and NoSQL"),
            ("technology",  "APIs — REST design, authentication"),
            ("security",    "Web security — OWASP Top 10"),
            ("technology",  "DevOps — Docker, CI/CD, deployment"),
            ("coding",      "System design — scaling, caching, queues"),
        ]
    },
    "AI_Safety_Researcher": {
        "order": [
            ("math",        "Probability theory and statistics"),
            ("technology",  "Machine learning fundamentals"),
            ("technology",  "Deep learning and neural networks"),
            ("philosophy",  "Philosophy of mind and ethics"),
            ("logic",       "Formal logic and decision theory"),
            ("logic",       "Game theory"),
            ("psychology",  "Cognitive science and human behaviour"),
            ("security",    "ML security — adversarial attacks"),
            ("language",    "NLP and LLMs"),
            ("history",     "Philosophy of ethics — values alignment"),
        ]
    },
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — CROSS-DOMAIN INSIGHTS
# ═══════════════════════════════════════════════════

CROSS_DOMAIN_INSIGHTS = {
    "Entropy_Everywhere": {
        "domains":      ["math", "science", "technology", "language"],
        "insight":      "Shannon entropy (information), thermodynamic entropy (physics), and linguistic entropy (language complexity) are mathematically related through the same formula: -Σ p·log(p).",
        "applications": ["Data compression (zip, jpeg)", "Measuring language complexity",
                         "Thermodynamics of computing (Landauer's principle)",
                         "Detecting encrypted/compressed data by entropy measurement"],
    },
    "Network_Effects": {
        "domains":      ["technology", "economics", "ecology", "sociology"],
        "insight":      "Networks follow similar mathematical laws across domains — power law degree distributions, small-world properties, and cascading failures appear in internet infrastructure, financial markets, food webs, and social networks.",
        "applications": ["Internet resilience", "Financial contagion", "Ecosystem collapse", "Viral spread"],
    },
    "Feedback_Loops": {
        "domains":      ["science", "medicine", "economics", "psychology", "environment"],
        "insight":      "Negative feedback creates stability (homeostasis in biology, central bank rate policy), positive feedback creates instability and tipping points (climate change, market bubbles, addiction).",
        "applications": ["Biological homeostasis", "Central bank policy", "Climate tipping points", "Addiction cycles"],
    },
    "Optimisation_Everywhere": {
        "domains":      ["math", "technology", "biology", "economics"],
        "insight":      "Evolution by natural selection, gradient descent in ML, and market competition all solve optimisation problems. They share the concepts of objective function, constraints, and convergence.",
        "applications": ["ML training", "Evolutionary algorithms", "Market equilibrium", "Neural development"],
    },
    "Information_Asymmetry": {
        "domains":      ["economics", "law", "security", "medicine"],
        "insight":      "When one party has more information than another, outcomes are distorted. This creates moral hazard (insurance), adverse selection (used car market), information security vulnerabilities, and doctor-patient gaps.",
        "applications": ["Insurance design", "Contract law", "Cryptographic proofs", "Informed consent in medicine"],
    },
    "Scale_and_Complexity": {
        "domains":      ["science", "technology", "economics", "ecology"],
        "insight":      "Emergent properties appear at scale — individual neurons create consciousness, individual transactions create markets, individual organisms create ecosystems. Complexity theory applies across all.",
        "applications": ["Consciousness", "Market dynamics", "Ecosystem resilience", "Software architecture"],
    },
    "Bayesian_Thinking": {
        "domains":      ["math", "medicine", "law", "psychology", "logic"],
        "insight":      "Updating beliefs based on evidence is fundamental to statistics, medical diagnosis, legal reasoning (Bayesian evidence evaluation), scientific method, and overcoming cognitive biases.",
        "applications": ["Medical testing (false positives)", "Forensic evidence", "Scientific updating", "Rational belief revision"],
    },
    "Language_and_Thought": {
        "domains":      ["language", "psychology", "philosophy", "technology"],
        "insight":      "Sapir-Whorf hypothesis, Wittgenstein's language games, and transformer LLMs all explore whether and how language shapes thought. Framing effects show language changes decisions.",
        "applications": ["NLP design", "Cognitive therapy (reframing)", "Legal language", "Propaganda analysis"],
    },
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — GRAPH QUERY FUNCTIONS
# ═══════════════════════════════════════════════════

def get_connections(concept: str) -> list:
    """Return all concepts connected to a given concept."""
    results = []
    for a, b, rel_type, description in CONNECTIONS:
        if a == concept:
            results.append({"to": b, "type": rel_type, "description": description,
                             "domain": CONCEPTS.get(b, {}).get("domain", "?")})
        elif b == concept:
            results.append({"to": a, "type": rel_type, "description": description,
                             "domain": CONCEPTS.get(a, {}).get("domain", "?")})
    return results

def get_path(start: str, end: str, max_depth: int = 4) -> list:
    """Find a path between two concepts using BFS."""
    if start not in CONCEPTS or end not in CONCEPTS:
        return []
    # Build adjacency
    adj = {c: [] for c in CONCEPTS}
    for a, b, _, _ in CONNECTIONS:
        if a in adj and b in adj:
            adj[a].append(b)
            adj[b].append(a)

    from collections import deque
    queue   = deque([[start]])
    visited = {start}
    while queue:
        path = queue.popleft()
        node = path[-1]
        if node == end:
            return path
        if len(path) >= max_depth:
            continue
        for nb in adj.get(node, []):
            if nb not in visited:
                visited.add(nb)
                queue.append(path + [nb])
    return []

def get_domain_concepts(domain: str) -> list:
    """Return all concepts in a given domain."""
    return [name for name, data in CONCEPTS.items() if data["domain"] == domain]

def get_cross_domain_concepts() -> list:
    """Return concepts that connect to 3+ different domains."""
    connected = {c: set() for c in CONCEPTS}
    for a, b, _, _ in CONNECTIONS:
        if a in CONCEPTS and b in CONCEPTS:
            connected[a].add(CONCEPTS[b]["domain"])
            connected[b].add(CONCEPTS[a]["domain"])
    return sorted(
        [(c, len(doms)) for c, doms in connected.items() if len(doms) >= 3],
        key=lambda x: -x[1]
    )

def find_related_skills(query: str) -> list:
    """Find skill domains most related to a query string."""
    q      = query.lower()
    scores = {}
    for concept, data in CONCEPTS.items():
        if concept.replace("_", " ") in q or q in concept.replace("_", " "):
            domain = data["domain"]
            scores[domain] = scores.get(domain, 0) + 3
            # Add connected domains
            for conn in get_connections(concept):
                cd = conn.get("domain", "")
                if cd:
                    scores[cd] = scores.get(cd, 0) + 1
    return sorted(scores.items(), key=lambda x: -x[1])[:5]

def run(query: str) -> str:
    import json
    q = query.lower()

    if "connect" in q or "related to" in q:
        for concept in CONCEPTS:
            if concept.replace("_", " ") in q:
                conns = get_connections(concept)
                return (f"Connections for '{concept}':\n" +
                        "\n".join(f"  → {c['to']} [{c['type']}]: {c['description']}"
                                  for c in conns))

    if "path" in q or "link" in q or "bridge" in q:
        words = q.split()
        found = [w for w in CONCEPTS if w in q]
        if len(found) >= 2:
            path = get_path(found[0], found[1])
            if path:
                return " → ".join(path)
            return f"No path found between {found[0]} and {found[1]}"

    if "cross domain" in q or "hub" in q or "bridge concept" in q:
        hubs = get_cross_domain_concepts()
        return "Most cross-domain concepts:\n" + "\n".join(
            f"  {c} ({n} domains)" for c, n in hubs[:10])

    if "learning path" in q or "study path" in q or "how to learn" in q:
        for path_name, path_data in LEARNING_PATHS.items():
            if path_name.lower().replace("_", " ") in q:
                steps = path_data["order"]
                return f"Learning path: {path_name}\n" + "\n".join(
                    f"  {i+1}. [{s[0]}] {s[1]}" for i, s in enumerate(steps))
        return "Available paths: " + ", ".join(LEARNING_PATHS.keys())

    if "insight" in q or "everywhere" in q or "universal" in q:
        for name, data in CROSS_DOMAIN_INSIGHTS.items():
            if name.lower().replace("_", " ") in q:
                return (f"{name}:\n{data['insight']}\n\n"
                        f"Applications: {', '.join(data['applications'])}")
        return "Cross-domain insights: " + ", ".join(CROSS_DOMAIN_INSIGHTS.keys())

    if "domain" in q:
        for d in set(v["domain"] for v in CONCEPTS.values()):
            if d in q:
                concepts = get_domain_concepts(d)
                return f"{d} concepts: {', '.join(concepts)}"

    # Default: find related skills
    related = find_related_skills(query)
    if related:
        return ("Related skill domains:\n" +
                "\n".join(f"  {domain} (score {score})" for domain, score in related))

    return ("Knowledge graph ready. Try:\n"
            "  • 'connections for machine_learning'\n"
            "  • 'path from probability to nlp'\n"
            "  • 'cross domain bridge concepts'\n"
            "  • 'learning path machine learning engineer'\n"
            "  • 'entropy everywhere insight'\n"
            "  • 'concepts in math domain'")

if __name__ == "__main__":
    print(f"Concepts: {len(CONCEPTS)}")
    print(f"Connections: {len(CONNECTIONS)}")
    print(f"Learning paths: {len(LEARNING_PATHS)}")
    print(f"Cross-domain insights: {len(CROSS_DOMAIN_INSIGHTS)}")
    print("\nTop bridge concepts:")
    for c, n in get_cross_domain_concepts()[:8]:
        print(f"  {c} → {n} domains")
    print("\nPath: probability → nlp:", get_path("probability", "nlp"))
    print("\nMachine learning connections:")
    for conn in get_connections("machine_learning")[:5]:
        print(f"  → {conn['to']} [{conn['type']}]")
