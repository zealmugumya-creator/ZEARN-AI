"""
intent_router.py  (FINAL v3 — 14 skill domains)
─────────────────────────────────────────────────
Routes user queries to the correct skill module.
Domains:
  math, coding, data, security, research,
  science, history, language, psychology,
  technology, medicine, arts, law, finance,
  environment, logic
"""

import re

SKILL_KEYWORDS = {
    "math": [
        "calculate","compute","math","solve","equation","prime","fibonacci",
        "geometry","circle","rectangle","triangle","sphere","cylinder",
        "convert units","factorial","sqrt","logarithm","matrix","algebra",
        "statistics","correlation","regression","binary number","hexadecimal",
        "octal","base conversion","compound interest","mortgage payment",
        "probability","vector","determinant","derivative","integral","calculus",
        "combinations","permutations","modular arithmetic","entropy bits",
        "graph theory","topology","linear algebra","eigenvalue","fourier",
        "differential equation","bitwise","logic gate","boolean algebra",
        "number theory","cryptography math","prime factorisation","fibonacci sequence",
    ],
    "coding": [
        "code","function","algorithm","bug","debug","scan code","python","javascript",
        "typescript","java","rust","golang","sql query","html","css","programming",
        "class definition","loop","variable","syntax error","security scan",
        "best practice","explain code","code review","refactor","code snippet",
        "docker","kubernetes","k8s","git","devops","ci/cd pipeline",
        "unit test","unittest","pytest","regex pattern","api design","rest api",
        "graphql","microservice","database query","index performance","orm",
        "design pattern","singleton","factory pattern","observer","decorator",
        "async programming","concurrency","thread","process","coroutine","complexity",
        "big o notation","recursion","linked list","hash table","data structure",
        "system design","software architecture","http status code","endpoint",
        "middleware","functional programming","lambda function","code smell",
    ],
    "data": [
        "analyse data","analyze data","csv file","dataset","chart","graph plot",
        "descriptive statistics","mean median","average","pattern detection",
        "trend analysis","outlier detection","correlation coefficient",
        "data distribution","json data","pandas dataframe","numpy array",
        "visualise data","machine learning","clustering algorithm","pca",
        "linear regression","classification","neural network","random forest",
        "gradient boosting","xgboost","feature engineering","model training",
        "overfitting","cross validation","confusion matrix","precision recall",
        "f1 score","roc auc","normalise data","chi square","t-test","anova",
        "p-value","hypothesis testing","bootstrap confidence","time series",
        "seasonality","autocorrelation","moving average","forecasting",
        "text analysis","word frequency","readability score","sentiment analysis",
    ],
    "security": [
        "cybersecurity","vulnerability","threat","attack type","malware",
        "encryption","firewall","owasp","phishing","ransomware","cve",
        "cyber defense","safeguard","data breach","incident response",
        "authentication","authorisation","sql injection","xss","csrf",
        "ssl certificate","tls","password strength","hash identify",
        "cryptography","penetration testing","social engineering",
        "threat modeling","stride","compliance framework","gdpr security",
        "hipaa","pci dss","iso 27001","soc 2","zero trust","network security",
        "ids ips","siem","edr","forensics","reverse engineering",
        "malware analysis","threat intelligence","ioc","mitre attck",
        "kill chain","apt","red team","blue team","security headers",
        "container security","cloud security","devsecops","prompt injection",
    ],
    "research": [
        "search for","find information","look up","what is a","who is",
        "explain topic","wikipedia article","latest news","research paper",
        "arxiv","pubmed","define word","dictionary definition",
        "tell me about","learn about","country information","capital city",
        "population of","currency of","weather in","exchange rate",
        "github trending","find book","open library","fact check",
        "open data","academic database","research methodology",
    ],
    "science": [
        "physics","chemistry","biology","astronomy","geology","ecology",
        "quantum mechanics","special relativity","newton laws","thermodynamics",
        "entropy","atom","molecule","periodic table element","organic chemistry",
        "enzyme","dna","rna","gene","cell biology","evolution","natural selection",
        "photosynthesis","mitosis","planet","galaxy","black hole","cosmology",
        "big bang","star formation","solar system","earthquake","volcano",
        "climate zone","atmosphere","biome","species","scientific method",
        "physical constant","speed of light","planck constant","avogadro",
        "gravitational force","electromagnetic","radioactive decay","nuclear",
        "wave particle","field theory","energy momentum","electric charge",
    ],
    "history": [
        "history of","ancient civilisation","roman empire","ancient greece",
        "ancient egypt","mesopotamia","empire dynasty","world war","revolution",
        "medieval history","renaissance","colonialism","cold war",
        "historical timeline","philosophy","philosopher","ethics","moral theory",
        "virtue ethics","kant","plato","aristotle","nietzsche","descartes",
        "epistemology","ontology","logic fallacy","argument",
        "political system","democracy","communism","capitalism",
        "gdp economics","inflation","macroeconomics","supply demand",
        "religion","christianity","islam","buddhism","hinduism",
        "world geography","continent","mountain range","major river","ocean facts",
    ],
    "language": [
        "linguistics","grammar","syntax","morphology","phonetics",
        "phonology","semantics","pragmatics","etymology","dialect",
        "translation","interpretation","nlp","natural language processing",
        "bert model","transformer model","tokenisation","word embedding",
        "sentiment analysis","part of speech","noun verb adjective",
        "verb tense","conjugation","writing system","alphabet","script",
        "mandarin chinese","spanish language","french language","german language",
        "japanese language","arabic language","swahili","world language",
        "punctuation","comma usage","apostrophe","figure of speech",
        "metaphor simile","hyperbole","alliteration","rhetoric",
        "communication theory","nonverbal","body language","intercultural",
        "hofstede dimensions","high context low context",
    ],
    "psychology": [
        "psychology","cognitive psychology","memory types","attention",
        "perception","learning theory","motivation","emotion","stress",
        "anxiety disorder","depression","mental health","psychotherapy",
        "cbt therapy","behaviour","social psychology","milgram experiment",
        "conformity","obedience","attitude persuasion","group dynamics",
        "bystander effect","prejudice","stereotype","discrimination",
        "piaget stages","erikson stages","vygotsky","attachment theory",
        "child development","intelligence iq","creativity","maslow",
        "hierarchy of needs","self actualisation","flow state","mindfulness",
        "wellbeing","neuroscience","brain structure","neuron","synapse",
        "dopamine","serotonin","amygdala","hippocampus","cortex","sleep",
        "personality traits","introvert extrovert","psychodynamic","freud",
        "positive psychology","resilience","cognitive bias",
    ],
    "technology": [
        "computer hardware","cpu processor","cache memory","ram","gpu",
        "storage ssd","raid","nvme","motherboard","bios",
        "cloud computing","aws","azure","gcp","iaas","paas","saas","faas",
        "serverless","kubernetes cluster","cdn","load balancer",
        "subnetting","cidr","ipv6","bgp routing","ospf","vlan","vpn",
        "solid principles","dry principle","technical debt","code review",
        "observability","monitoring","logging","metrics","tracing","slo sli",
        "agile methodology","scrum sprint","kanban board","retrospective",
        "quantum computing","qubit","blockchain","smart contract","consensus",
        "iot","internet of things","mqtt","zigbee","lora","edge computing",
        "robotics","autonomous vehicle","self driving","drone","automation",
        "augmented reality","virtual reality","metaverse","xr",
        "business model","startup metric","arr mrr","churn rate","ltv cac",
        "tech trend","emerging technology","finops","cloud cost","sre",
    ],
    "medicine": [
        "anatomy","organ","body system","physiology","disease","condition",
        "illness","symptom","diagnosis","treatment","drug","medication",
        "pharmacology","antibiotic","vaccine","immunisation","nutrition",
        "vitamin","mineral","calorie","diet","bmi","cancer","tumour",
        "heart disease","diabetes","hypertension","stroke","asthma","copd",
        "mental health disorder","first aid","cpr","choking","bleeding",
        "burn treatment","fracture","anaphylaxis","shock","poison",
        "public health","epidemiology","incidence prevalence","r0 reproduction",
        "herd immunity","clinical trial","randomised controlled trial",
        "insulin","hormone","endocrine","nervous system","immune response",
        "blood pressure","cholesterol","surgical procedure","radiotherapy",
    ],
    "arts": [
        "music theory","musical scale","chord","note","rhythm","tempo",
        "time signature","key signature","music genre","jazz","blues",
        "classical music","baroque","romantic music","hip hop","electronic",
        "art movement","painting","artist","impressionism","cubism",
        "surrealism","abstract","baroque art","renaissance art",
        "literature","novel","poem","poetry","author","literary period",
        "narrative technique","fiction","short story","world literature",
        "film","cinema","movie","cinematography","camera shot","editing",
        "film genre","documentary","director","influential film",
        "architecture","building style","gothic","modernism","brutalism",
        "photography","aperture","shutter speed","iso","composition",
        "rule of thirds","art elements","colour theory",
    ],
    "law": [
        "law","legal system","common law","civil law","court hierarchy",
        "contract law","offer acceptance","consideration","breach",
        "damages","remedy","misrepresentation","void contract",
        "human rights","echr","udhr","rights","freedom","liberty",
        "intellectual property","copyright","patent","trademark",
        "trade secret","open source licence","creative commons",
        "criminal law","mens rea","actus reus","defence","sentencing",
        "computer misuse act","cybercrime law","gdpr regulation",
        "data protection","privacy law","lawful basis","ico fine",
        "international law","treaty","jurisdiction","precedent","statute",
    ],
    "finance": [
        "personal finance","budgeting","emergency fund","savings",
        "debt payoff","credit score","insurance","pension","isa","401k",
        "investing","stock","equity","portfolio","asset class","etf",
        "index fund","mutual fund","reit","bond","yield","dividend",
        "compound interest","rule of 72","cagr","present value","future value",
        "npv","irr","wacc","capm","sharpe ratio","beta","alpha",
        "accounting","balance sheet","income statement","cash flow",
        "financial ratio","tax","vat","capital gains","corporation tax",
        "stock exchange","market cap","ipo","bull market","bear market",
        "risk management","hedging","volatility","var","drawdown",
        "behavioural finance","loss aversion","market efficiency",
        "valuation","pe ratio","price earnings","dcf","financial formula",
    ],
    "environment": [
        "climate change","global warming","greenhouse effect","co2",
        "carbon dioxide","emissions","climate science","ipcc",
        "renewable energy","solar power","wind power","hydro",
        "nuclear energy","green hydrogen","energy storage","battery",
        "biodiversity","ecosystem","species","conservation","extinction",
        "habitat loss","rewilding","coral reef","rainforest","wetland",
        "sustainability","circular economy","net zero","carbon neutral",
        "esg investing","carbon tax","emissions trading","offset",
        "paris agreement","cop climate","environmental policy",
        "pollution","plastic waste","air quality","water pollution",
        "environmental justice","planetary boundary","tipping point",
        "deforestation","ocean acidification","permafrost",
    ],
    "logic": [
        "logic","logical","fallacy","fallacies","argument valid",
        "proof technique","induction proof","contradiction proof",
        "truth table","tautology","propositional logic","predicate logic",
        "quantifier","syllogism","modus ponens","modus tollens",
        "critical thinking","evaluate argument","scientific reasoning",
        "falsifiability","occam razor","bayesian","bayes theorem",
        "prior probability","posterior","decision theory","expected value",
        "game theory","nash equilibrium","prisoner dilemma",
        "set theory","union intersection","cardinality","cantor",
        "cognitive distortion","reasoning error","informal fallacy",
        "formal fallacy","ad hominem","straw man","false dichotomy",
        "affirming consequent","denying antecedent",
    ],
    "memory": [
        "remember what","recall our","conversation history","what did i ask",
        "previous question","last time we","earlier you said","you mentioned",
    ],
}

def route(query: str) -> dict:
    """Route a query to the best matching skill."""
    skill_name = _detect_skill(query)
    response   = _dispatch(skill_name, query)
    return {
        "skill":    skill_name,
        "response": response if isinstance(response, str) else str(response),
        "raw":      response,
    }

def _detect_skill(query: str) -> str:
    q      = query.lower()
    scores = {skill: 0 for skill in SKILL_KEYWORDS}
    for skill, keywords in SKILL_KEYWORDS.items():
        for kw in keywords:
            if kw in q:
                scores[skill] += len(kw.split()) + 1
    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else "research"

def _dispatch(skill: str, query: str) -> str:
    skill_map = {
        "math":        "skill_math_reasoning",
        "coding":      "skill_coding_assistant",
        "data":        "skill_data_analysis",
        "security":    "skill_cybersec_defense",
        "research":    "skill_web_research",
        "science":     "skill_science_knowledge",
        "history":     "skill_history_knowledge",
        "language":    "skill_language_linguistics",
        "psychology":  "skill_psychology_knowledge",
        "technology":  "skill_technology_knowledge",
        "medicine":    "skill_medicine_health",
        "arts":        "skill_arts_culture",
        "law":         "skill_law_legal",
        "finance":     "skill_finance_investing",
        "environment": "skill_environment_climate",
        "logic":       "skill_logic_reasoning",
        "memory":      None,
    }
    if skill == "memory":
        return "Use agent_memory module for conversation history queries."
    module_name = skill_map.get(skill, "skill_web_research")
    try:
        import importlib
        mod = importlib.import_module(module_name)
        return mod.run(query)
    except ImportError:
        return f"[ROUTER] Skill module '{module_name}' not found in current directory."
    except Exception as e:
        return f"[ROUTER] Error in '{skill}': {e}"

def list_skills() -> dict:
    return {skill: kws[:5] for skill, kws in SKILL_KEYWORDS.items()}

def skill_summary() -> str:
    descriptions = {
        "math":        "Mathematics — calculations, geometry, statistics, finance, number theory",
        "coding":      "Programming — 12 languages, algorithms, design patterns, DevOps, system design",
        "data":        "Data Analysis — statistics, ML algorithms, pandas, time series, SQL",
        "security":    "Cybersecurity — OWASP, CVE lookup, cryptography, incident response, STRIDE",
        "research":    "Web Research — Wikipedia, arXiv, PubMed, news, country data, books",
        "science":     "Science — physics, chemistry, biology, astronomy, earth sciences",
        "history":     "History & World — civilisations, philosophy, economics, geography, religion",
        "language":    "Language — linguistics, NLP, world languages, grammar, communication",
        "psychology":  "Psychology — cognition, social, development, mental health, neuroscience",
        "technology":  "Technology — hardware, cloud, networking, software principles, emerging tech",
        "medicine":    "Medicine & Health — anatomy, pharmacology, first aid, nutrition, public health",
        "arts":        "Arts & Culture — music theory, art history, literature, film, architecture",
        "law":         "Law & Legal — contracts, human rights, IP, criminal law, GDPR",
        "finance":     "Finance & Investing — personal finance, markets, accounting, risk",
        "environment": "Environment — climate science, renewables, biodiversity, sustainability",
        "logic":       "Logic & Reasoning — formal logic, fallacies, proofs, Bayes, game theory",
    }
    lines = [f"{'Skill':<14} Description", "-"*70]
    for skill, desc in descriptions.items():
        lines.append(f"  {skill:<12} {desc}")
    return "\n".join(lines)

if __name__ == "__main__":
    print(skill_summary())
    print()
    tests = [
        ("calculate sqrt(256)",          "math"),
        ("what is XSS?",                 "security"),
        ("Piaget stages child development","psychology"),
        ("ancient Roman civilisation",    "history"),
        ("NLP transformer model",         "language"),
        ("quantum mechanics",             "science"),
        ("pandas groupby",                "data"),
        ("Dijkstra algorithm",            "coding"),
        ("latest arxiv AI papers",        "research"),
        ("CPU cache hierarchy",           "technology"),
        ("heart anatomy",                 "medicine"),
        ("music chord progression",       "arts"),
        ("contract law formation",        "law"),
        ("compound interest formula",     "finance"),
        ("climate tipping points",        "environment"),
        ("Bayes theorem probability",     "logic"),
    ]
    print("Routing tests:")
    passed = 0
    for query, expected in tests:
        detected = _detect_skill(query)
        ok = detected == expected
        if ok: passed += 1
        status = "✓" if ok else f"✗ (got {detected})"
        print(f"  {status}  '{query}'")
    print(f"\n{passed}/{len(tests)} correct")
