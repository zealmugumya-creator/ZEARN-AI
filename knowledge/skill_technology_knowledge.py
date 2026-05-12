"""
skill_technology_knowledge.py
──────────────────────────────
Deep technology knowledge for your AI.
Covers: Computer hardware, networking, cloud computing,
        databases, software engineering principles,
        emerging technologies, tech industry concepts.
No external dependencies.
"""

# ═══════════════════════════════════════════════════
#  SECTION 1 — COMPUTER HARDWARE
# ═══════════════════════════════════════════════════

COMPUTER_HARDWARE = {
    "CPU": {
        "Components": {
            "ALU":          "Arithmetic Logic Unit — performs calculations and logical ops.",
            "CU":           "Control Unit — fetches, decodes, executes instructions.",
            "Registers":    "Ultra-fast on-chip storage. Typically 64-bit.",
            "Cache": {
                "L1":       "Fastest. ~32-64KB per core. ~1-4 cycle access.",
                "L2":       "~256KB-1MB per core. ~10 cycles.",
                "L3":       "Shared. ~4-64MB. ~40 cycles.",
                "L4":       "Some processors. Off-chip. ~100ns.",
            },
            "Pipeline":     "Fetch → Decode → Execute → Writeback. Overlapped stages.",
            "Branch_Predictor":"Guess next instruction to avoid pipeline stalls.",
            "Out_of_Order":  "Execute instructions in different order from code for efficiency.",
            "Superscalar":   "Multiple execution units — run multiple instructions per clock.",
        },
        "Modern_Features": {
            "Hyperthreading": "Intel SMT — present 2 logical cores per physical core to OS.",
            "SIMD":          "Single Instruction Multiple Data — vectorised ops (SSE, AVX, NEON).",
            "Virtualisation":"VT-x/AMD-V — hardware support for hypervisors.",
            "TrustZone":     "ARM secure enclave — isolated secure execution environment.",
            "SGX":           "Intel Software Guard Extensions — encrypted memory enclaves.",
        },
        "Performance_Factors": [
            "Clock speed (GHz) — cycles per second.",
            "IPC — Instructions Per Clock cycle.",
            "Core count — parallelism.",
            "Cache size and hit rate.",
            "Memory bandwidth and latency.",
            "Thermal design — sustained vs burst performance.",
        ]
    },
    "Memory_Hierarchy": {
        "Registers":    "~< 1ns. Bytes. On-chip.",
        "L1_Cache":     "~1ns. KB. On-chip.",
        "L2_Cache":     "~5ns. MB. On-chip.",
        "L3_Cache":     "~20ns. MB. On-chip shared.",
        "RAM_DRAM":     "~100ns. GB. DIMM slots.",
        "NVMe_SSD":     "~50µs. TB. PCIe.",
        "SATA_SSD":     "~100µs. TB.",
        "HDD":          "~10ms. TB.",
        "Network":      "~1ms+ depending on distance.",
        "RAM_Types": {
            "DDR4":     "Current standard. Dual channel common.",
            "DDR5":     "Latest. Higher bandwidth, lower voltage.",
            "ECC":      "Error-Correcting Code — detects and fixes bit errors. Servers.",
            "LPDDR":    "Low-power. Mobile devices.",
        }
    },
    "Storage": {
        "NVMe":         "PCIe interface. Sequential reads >5GB/s. Low latency.",
        "SATA_SSD":     "~500MB/s. More affordable.",
        "HDD":          "Spinning platters. 100-200MB/s. High capacity, cheap per GB.",
        "RAID": {
            "RAID_0":   "Striping. Speed, no redundancy. 2+ drives.",
            "RAID_1":   "Mirroring. Full redundancy. 50% capacity.",
            "RAID_5":   "Striping + parity. 1 drive failure tolerance. 3+ drives.",
            "RAID_6":   "2 drive failure tolerance. 4+ drives.",
            "RAID_10":  "Mirror + stripe. Performance + redundancy. 4+ drives.",
        },
        "Flash_Types": {
            "SLC":      "Single Level Cell. 1 bit/cell. Fastest, most durable, expensive.",
            "MLC":      "2 bits/cell. Balanced.",
            "TLC":      "3 bits/cell. Consumer SSDs.",
            "QLC":      "4 bits/cell. High capacity, lower endurance.",
        }
    },
    "GPU": {
        "Architecture":    "Thousands of smaller cores optimised for parallel computation.",
        "vs_CPU":          "CPU: few powerful cores for serial tasks. GPU: many simple cores for parallel.",
        "Uses":            ["3D rendering","AI/ML training","Crypto mining","Video encoding",
                            "Scientific simulation","Physics simulation"],
        "CUDA":            "NVIDIA parallel computing platform. De facto standard for ML.",
        "ROCm":            "AMD open-source alternative to CUDA.",
        "Memory":          "GDDR6/GDDR6X or HBM. High bandwidth — essential for large models.",
        "Tensor_Cores":    "NVIDIA. Specialised for matrix multiplication. 16-bit ops.",
    },
    "Networking_Hardware": {
        "NIC":          "Network Interface Card — connects device to network.",
        "Switch":       "Connects devices in LAN. Operates at Layer 2 (MAC addresses).",
        "Router":       "Connects different networks. Operates at Layer 3 (IP).",
        "Hub":          "Legacy — broadcasts to all ports. No intelligence. Replaced by switches.",
        "Access_Point": "Wireless connection point. Part of WLAN.",
        "Modem":        "Modulates/demodulates signal for ISP connection.",
        "Firewall":     "Hardware or software. Filters network traffic by rules.",
        "Load_Balancer":"Distributes traffic across multiple servers.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — CLOUD COMPUTING
# ═══════════════════════════════════════════════════

CLOUD_COMPUTING = {
    "Service_Models": {
        "IaaS": {
            "description": "Infrastructure as a Service. Virtualised hardware.",
            "examples":    ["AWS EC2","Azure VMs","Google Compute Engine"],
            "customer_manages": "OS, runtime, apps, data.",
            "provider_manages": "Physical servers, networking, virtualisation.",
        },
        "PaaS": {
            "description": "Platform as a Service. Managed runtime environment.",
            "examples":    ["Heroku","Google App Engine","AWS Elastic Beanstalk","Azure App Service"],
            "customer_manages": "Applications and data.",
            "provider_manages": "OS, runtime, middleware, scaling.",
        },
        "SaaS": {
            "description": "Software as a Service. Ready-to-use applications.",
            "examples":    ["Gmail","Salesforce","Slack","Microsoft 365","Zoom"],
            "customer_manages": "Data and user config only.",
        },
        "FaaS": {
            "description": "Function as a Service. Serverless compute.",
            "examples":    ["AWS Lambda","Google Cloud Functions","Azure Functions"],
            "billing":     "Per invocation and execution time. No idle cost.",
            "use_when":    "Event-driven, short-lived, variable workloads.",
        },
        "CaaS": {
            "description": "Containers as a Service. Managed container orchestration.",
            "examples":    ["AWS ECS/EKS","Google GKE","Azure AKS"],
        }
    },
    "Deployment_Models": {
        "Public":   "Resources shared, managed by provider. AWS, Azure, GCP.",
        "Private":  "Dedicated infrastructure. On-premises or hosted. More control.",
        "Hybrid":   "Mix of public and private. Workload portability.",
        "Multi_Cloud":"Use multiple providers. Avoid lock-in. Complexity cost.",
        "Edge":     "Compute close to data source. IoT, low latency. AWS Outposts, CDN edge.",
    },
    "Major_Providers": {
        "AWS": {
            "market_share": "~32% (largest)",
            "strengths":    "Widest service catalog, mature ecosystem, enterprise features.",
            "key_services": ["EC2 (compute)","S3 (storage)","RDS (database)","Lambda (serverless)",
                             "CloudFront (CDN)","Route53 (DNS)","IAM (identity)","VPC (networking)"]
        },
        "Azure": {
            "market_share": "~22% (second)",
            "strengths":    "Microsoft integration, enterprise identity (Active Directory), hybrid.",
            "key_services": ["VM","Blob Storage","Azure SQL","Functions","AKS","AD","DevOps","Sentinel"]
        },
        "GCP": {
            "market_share": "~11% (third)",
            "strengths":    "AI/ML tooling (TensorFlow, Vertex AI), data analytics (BigQuery), Kubernetes.",
            "key_services": ["Compute Engine","Cloud Storage","BigQuery","GKE","Pub/Sub","Spanner"]
        },
    },
    "Cloud_Architecture_Patterns": {
        "Well_Architected_AWS": {
            "Operational_Excellence": "Run workloads, gain insights, improve.",
            "Security":               "Protect information and systems.",
            "Reliability":            "Recover from failures, meet demand.",
            "Performance_Efficiency": "Use resources efficiently.",
            "Cost_Optimisation":      "Avoid unnecessary costs.",
            "Sustainability":         "Minimise environmental impact.",
        },
        "Serverless_Benefits": [
            "No server management.",
            "Auto-scaling to zero.",
            "Pay only for use.",
            "Faster time to market.",
        ],
        "Serverless_Challenges": [
            "Cold starts — latency on first invocation.",
            "Vendor lock-in.",
            "Debugging complexity.",
            "Stateless — need external state store.",
            "Execution time limits.",
        ],
        "FinOps_Principles": [
            "Make cloud costs visible to engineering teams.",
            "Right-size resources — don't over-provision.",
            "Use reserved instances for predictable workloads.",
            "Auto-scaling to avoid idle capacity.",
            "Use spot/preemptible instances for fault-tolerant workloads.",
            "Delete unused resources — orphaned volumes, old snapshots.",
            "Choose the right service — managed > self-managed when possible.",
        ]
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — NETWORKING DEEP
# ═══════════════════════════════════════════════════

NETWORKING = {
    "Subnetting": {
        "CIDR_Notation":    "/24 = 256 addresses, /25 = 128, /26 = 64, /27 = 32, /28 = 16",
        "Private_Ranges":   {"10.0.0.0/8":"Class A large","172.16.0.0/12":"Class B medium","192.168.0.0/16":"Class C small"},
        "Loopback":         "127.0.0.1 — localhost",
        "Link_Local":       "169.254.0.0/16 — APIPA (no DHCP response)",
        "Broadcast":        "255.255.255.255 — all hosts on local network",
        "Multicast":        "224.0.0.0 – 239.255.255.255",
    },
    "IPv6": {
        "format":           "8 groups of 4 hex digits: 2001:0db8:85a3::8a2e:0370:7334",
        "address_space":    "2^128 ≈ 340 undecillion addresses.",
        "types":            {"Global_Unicast":"Public addresses. 2000::/3",
                             "Link_Local":    "fe80::/10 — auto-configured, not routable",
                             "Loopback":      "::1",
                             "Multicast":     "ff00::/8"},
        "improvements":     ["No broadcast (multicast instead)","Built-in IPSec","Auto-configuration (SLAAC)",
                             "Larger addresses","Simplified header"],
    },
    "Protocols_Deep": {
        "TCP_Features":     {
            "Three_Way_Handshake":"SYN → SYN-ACK → ACK",
            "Flow_Control":  "Sliding window — receiver controls sender rate.",
            "Congestion_Control":"Slow start, AIMD, fast retransmit/recovery.",
            "Nagle":         "Batches small packets. Disable for real-time apps (TCP_NODELAY).",
            "Keep_Alive":    "Detect dead connections. Send probes when idle.",
            "TIME_WAIT":     "Lasts 2×MSL after connection close — prevents stale packets.",
        },
        "UDP_Features":     {
            "Connectionless":"No handshake. Fire and forget.",
            "No_Guarantee":  "No delivery, ordering, or duplication protection.",
            "Use_Cases":     "DNS, DHCP, NTP, VoIP, video streaming, gaming, QUIC.",
            "QUIC":          "Google. UDP + TLS 1.3 + reliability in userspace. HTTP/3 uses it.",
        },
        "BGP":              "Border Gateway Protocol. Routes between autonomous systems on the internet.",
        "OSPF":             "Open Shortest Path First. Interior routing. Link-state algorithm.",
        "VXLAN":            "Virtual eXtensible LAN. Overlay for datacentre networking. Layer 2 over UDP.",
        "MPLS":             "Multi-Protocol Label Switching. Fast packet forwarding by labels.",
    },
    "Load_Balancing_Algorithms": {
        "Round_Robin":      "Requests distributed sequentially.",
        "Least_Connections":"Send to server with fewest active connections.",
        "IP_Hash":          "Client IP determines server — session persistence.",
        "Weighted":         "More powerful servers get more requests.",
        "Random":           "Random selection with optional weighting.",
        "Least_Response":   "Send to fastest responding server.",
        "Health_Checks":    "Remove unhealthy servers from pool automatically.",
    },
    "CDN_Concepts": {
        "Purpose":          "Serve content from geographically close servers.",
        "Cache_Control":    "Cache-Control, Expires, ETag, Last-Modified headers.",
        "Edge_Locations":   "Globally distributed PoPs (Points of Presence).",
        "Origin_Shield":    "Intermediate cache layer between edge and origin.",
        "Invalidation":     "Purge cached content when origin changes.",
        "Providers":        ["Cloudflare","Fastly","Akamai","AWS CloudFront","Google Cloud CDN"],
        "Benefits":         ["Reduced latency","Origin offload","DDoS protection","Global availability"],
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — SOFTWARE ENGINEERING PRINCIPLES
# ═══════════════════════════════════════════════════

SOFTWARE_ENGINEERING = {
    "SOLID_Principles": {
        "S_Single_Responsibility": "A class should have only one reason to change.",
        "O_Open_Closed":          "Open for extension, closed for modification.",
        "L_Liskov_Substitution":  "Subclasses must be substitutable for their base classes.",
        "I_Interface_Segregation":"Clients shouldn't depend on interfaces they don't use.",
        "D_Dependency_Inversion": "Depend on abstractions, not concretions.",
    },
    "DRY_KISS_YAGNI": {
        "DRY":  "Don't Repeat Yourself — every piece of knowledge once.",
        "KISS": "Keep It Simple, Stupid — simplest solution first.",
        "YAGNI":"You Ain't Gonna Need It — don't build until needed.",
        "SOLID":"See above — object-oriented design principles.",
        "SoC":  "Separation of Concerns — each part has one focus.",
        "LoD":  "Law of Demeter — only talk to immediate friends.",
    },
    "Code_Review_Checklist": [
        "Does the code do what it's supposed to do?",
        "Is it readable and well-named?",
        "Are there tests? Do they pass?",
        "Are there security issues?",
        "Is error handling appropriate?",
        "Is it DRY — any unnecessary duplication?",
        "Are there performance concerns?",
        "Are dependencies appropriate?",
        "Is documentation adequate?",
        "Does it follow team conventions?",
    ],
    "Software_Development_Methodologies": {
        "Waterfall":    "Sequential phases. Requirements → Design → Build → Test → Deploy.",
        "Agile":        "Iterative, customer collaboration, respond to change.",
        "Scrum":        "Sprints (1-4 weeks), backlog, daily standup, retrospective.",
        "Kanban":       "Visual board, WIP limits, continuous flow, no sprints.",
        "XP":           "Extreme Programming. TDD, pair programming, refactoring, CI.",
        "SAFe":         "Scaled Agile Framework. Agile at enterprise scale.",
        "Shape_Up":     "Basecamp. 6-week cycles, betting table, no backlogs.",
        "Lean":         "Eliminate waste, amplify learning, decide late, deliver fast.",
    },
    "Technical_Debt": {
        "Definition":   "Cost of choosing easy now over right now. Future rework required.",
        "Types":        {"Deliberate":"Known shortcuts. 'We'll fix later.'",
                         "Inadvertent":"Discovered after the fact. Unknown mistakes.",
                         "Bit_rot":"Formerly good code degrades as context changes."},
        "Management":   ["Regular refactoring sprints","Track in backlog","Measure with metrics",
                         "Set debt budget","Refactor alongside features"],
        "Metrics":      ["Cyclomatic complexity","Code coverage","Duplication percentage",
                         "Dependency freshness","Build time","Test execution time"],
    },
    "Observability": {
        "Three_Pillars": {
            "Logs":    "Timestamped records of events. Structured (JSON) > unstructured.",
            "Metrics": "Numeric measurements over time. Counters, gauges, histograms.",
            "Traces":  "Distributed request path through services. Spans and trace IDs.",
        },
        "Tools": {
            "Logs":    ["ELK Stack (Elasticsearch, Logstash, Kibana)","Loki","Datadog","Splunk"],
            "Metrics": ["Prometheus + Grafana","Datadog","CloudWatch","New Relic"],
            "Traces":  ["Jaeger","Zipkin","AWS X-Ray","Datadog APM","OpenTelemetry"],
        },
        "SLI_SLO_SLA": {
            "SLI":  "Service Level Indicator — metric (latency, error rate, availability).",
            "SLO":  "Service Level Objective — target for SLI (99.9% uptime).",
            "SLA":  "Service Level Agreement — contract. SLO + consequences.",
            "Error_Budget":"1 - SLO. Allowable downtime. Spent on risk, earned back.",
        },
        "USE_Method":   "Utilisation, Saturation, Errors — for resources.",
        "RED_Method":   "Rate, Errors, Duration — for services.",
        "Golden_Signals":"Traffic, Errors, Latency, Saturation.",
    },
    "Documentation_Types": {
        "README":       "Project overview, quick start, basic usage.",
        "API_Docs":     "OpenAPI/Swagger. Endpoints, parameters, examples.",
        "Architecture": "ADRs (Architectural Decision Records). Why, not just what.",
        "Runbooks":     "Operational procedures. On-call playbooks.",
        "Changelogs":   "CHANGELOG.md. What changed in each version.",
        "Code_Comments":"Why not what. Complex algorithms, non-obvious choices.",
        "Wikis":        "Team knowledge. Onboarding, processes, decisions.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — EMERGING TECHNOLOGIES
# ═══════════════════════════════════════════════════

EMERGING_TECH = {
    "Artificial_Intelligence": {
        "ML_Types": {
            "Supervised":   "Labelled data. Classification and regression.",
            "Unsupervised": "Unlabelled. Clustering, dimensionality reduction.",
            "Reinforcement":"Agent + environment + reward signal. Game playing, robotics.",
            "Self_Supervised":"Generate labels from data itself. Most LLMs pretrained this way.",
            "Few_Shot":     "Learn from very few examples.",
            "Zero_Shot":    "Generalise to unseen tasks without examples.",
        },
        "Foundation_Models": {
            "description":  "Large models pretrained on broad data, fine-tuned for tasks.",
            "LLMs":         "GPT-4, Claude, Llama, Gemini — language understanding and generation.",
            "Vision":       "DALL-E, Stable Diffusion, Midjourney — image generation.",
            "Multimodal":   "GPT-4V, Gemini Ultra, Claude — multiple input modalities.",
            "Code":         "GitHub Copilot, CodeLlama, StarCoder — code generation.",
        },
        "AI_Safety_Concepts": {
            "Alignment":    "Ensuring AI systems pursue intended goals.",
            "Interpretability":"Understanding why models make decisions.",
            "Robustness":   "Reliable performance under distribution shift and adversarial inputs.",
            "Fairness":     "Avoiding biased or discriminatory outputs.",
            "RLHF":         "Reinforcement Learning from Human Feedback — align with human preferences.",
            "Constitutional_AI":"Anthropic's approach — AI trained with principles.",
        }
    },
    "Blockchain": {
        "Concepts": {
            "Distributed_Ledger":"Shared, immutable record across many nodes.",
            "Consensus":    "Agreement on valid transactions. PoW, PoS, dPoS, PoA.",
            "Smart_Contract":"Self-executing code on blockchain. Ethereum.",
            "Hash_Chain":   "Each block contains hash of previous — tamper evident.",
            "Merkle_Tree":  "Efficient verification of transaction inclusion.",
            "Wallets":      "Store private keys, not coins. Custodial vs non-custodial.",
        },
        "Consensus_Mechanisms": {
            "PoW":          "Proof of Work. Bitcoin. Energy intensive. Computationally hard.",
            "PoS":          "Proof of Stake. Ethereum 2.0. Validators stake coins.",
            "dPoS":         "Delegated PoS. Elected delegates validate. EOS.",
            "PoA":          "Proof of Authority. Trusted validators. Private chains.",
            "PBFT":         "Practical Byzantine Fault Tolerance. Enterprise blockchains.",
        },
        "Use_Cases_Real": [
            "International payments (faster, cheaper than SWIFT).",
            "Supply chain provenance tracking.",
            "Tokenisation of real-world assets.",
            "Digital identity and credentials.",
            "Decentralised finance (DeFi) — lending, DEX.",
        ],
        "Limitations": [
            "Scalability trilemma: decentralisation + security + scalability — pick 2.",
            "Energy consumption (PoW).",
            "Irreversibility of transactions.",
            "Oracle problem — getting real-world data on-chain.",
            "Smart contract bugs are exploitable and immutable.",
            "Regulatory uncertainty.",
        ]
    },
    "Quantum_Computing": {
        "Concepts": {
            "Qubit":        "Quantum bit — superposition of 0 and 1 simultaneously.",
            "Superposition":"Qubit exists in multiple states until measured.",
            "Entanglement": "Correlated qubits — measuring one instantly affects the other.",
            "Interference": "Amplify correct answers, cancel wrong ones.",
            "Decoherence":  "Qubits lose quantum state from environment — main challenge.",
            "Gate_Model":   "Universal quantum computation via quantum gates.",
            "Annealing":    "D-Wave approach — optimisation problems.",
        },
        "Key_Algorithms": {
            "Shors":        "Factor large integers in polynomial time — breaks RSA.",
            "Grovers":      "Search unsorted data in O(√N) — quadratic speedup.",
            "VQE":          "Variational Quantum Eigensolver — chemistry simulation.",
            "QAOA":         "Quantum Approximate Optimisation — combinatorial problems.",
        },
        "Cryptography_Impact": {
            "Vulnerable":   "RSA, ECC, Diffie-Hellman — broken by Shor's algorithm.",
            "Resistant":    "AES-256 weakened but not broken (Grover halves key strength).",
            "Post_Quantum": "NIST finalised: CRYSTALS-Kyber (KEM), CRYSTALS-Dilithium (signatures).",
            "Timeline":     "Cryptographically relevant quantum computer: estimated 10-15+ years.",
        },
        "Current_State":    "NISQ era — Noisy Intermediate-Scale Quantum. 50-1000 qubits, high error rates.",
        "Players":          ["IBM (Quantum Network)","Google (Sycamore)","IonQ","Quantinuum","Rigetti"],
    },
    "Internet_of_Things": {
        "Architecture":     "Sensors/devices → Gateway → Cloud/Edge → Applications.",
        "Protocols": {
            "MQTT":         "Lightweight pub/sub. 2.5KB overhead. Perfect for IoT.",
            "CoAP":         "Constrained Application Protocol. RESTful for IoT.",
            "Zigbee":       "Low-power mesh. Home automation.",
            "Z_Wave":       "Low-power mesh. Home automation. 900MHz.",
            "LoRaWAN":      "Long range, low power. Agriculture, smart cities.",
            "NB_IoT":       "Narrowband IoT. Cellular. Deep penetration.",
        },
        "Security_Challenges": [
            "Default credentials never changed.",
            "No update mechanism — firmware left unpatched.",
            "Weak or no encryption.",
            "Physical access to devices.",
            "Large attack surface from vast number of devices.",
            "Mirai botnet — 600k IoT devices used for DDoS.",
        ],
        "Edge_Computing":   "Process data near source. Reduce latency and bandwidth. AWS Greengrass, Azure IoT Edge.",
    },
    "AR_VR_XR": {
        "Virtual_Reality":  "Fully immersive digital environment. Headset required.",
        "Augmented_Reality":"Digital overlay on real world. Phone camera or glasses.",
        "Mixed_Reality":    "Digital objects interact with real world.",
        "Extended_Reality": "Umbrella term for VR, AR, MR.",
        "Applications":     ["Training and simulation","Remote collaboration","Gaming",
                             "Medical procedures","Architecture visualisation","Retail"],
        "Challenges":       ["Motion sickness","Cost of hardware","Battery life",
                             "Social acceptance","Privacy (always-on cameras)"],
        "Platforms":        ["Meta Quest","Apple Vision Pro","Microsoft HoloLens","PlayStation VR"],
    },
    "Robotics": {
        "Components":       ["Sensors (cameras, lidar, IMU)","Actuators (motors, hydraulics)",
                             "Control systems","Path planning","SLAM (mapping)","ML perception"],
        "Types":            {"Industrial":"Assembly lines, welding, painting. Precise, caged.",
                             "Collaborative":"Cobots. Work alongside humans. Force-limited.",
                             "Autonomous_Vehicles":"Self-driving cars. Levels 0-5.",
                             "Humanoid":"Boston Dynamics Atlas, Tesla Optimus, Figure.",
                             "Swarm":"Many simple robots. Decentralised. Drones."},
        "Autonomy_Levels":  {"L0":"No automation.","L1":"Driver assistance.",
                             "L2":"Partial automation.","L3":"Conditional.",
                             "L4":"High automation (geofenced).","L5":"Full automation everywhere."},
        "Key_Challenges":   ["Dexterous manipulation","Unstructured environments",
                             "Power and battery life","Safety around humans","Cost"],
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 6 — TECH INDUSTRY KNOWLEDGE
# ═══════════════════════════════════════════════════

TECH_INDUSTRY = {
    "Business_Models": {
        "SaaS":         "Subscription software. Recurring revenue. Salesforce, Zoom.",
        "PaaS":         "Developer platform subscription. Heroku, Stripe.",
        "Marketplace":  "Connect buyers and sellers. Take cut. Amazon, Airbnb, Uber.",
        "Freemium":     "Free tier + paid upgrade. Spotify, Dropbox, Slack.",
        "Advertising":  "Free product, sell attention. Google, Facebook, Twitter.",
        "Open_Source_Commercial":"Free core, paid enterprise. MongoDB, Elastic, Redis.",
        "Usage_Based":  "Pay per use. AWS, Twilio, Snowflake.",
        "Hardware_Plus":"Devices + recurring services. Apple, Nest.",
    },
    "Key_Metrics": {
        "MRR_ARR":      "Monthly/Annual Recurring Revenue.",
        "Churn":        "% customers who cancel. < 2%/month is good SaaS.",
        "LTV":          "Lifetime Value of a customer.",
        "CAC":          "Customer Acquisition Cost.",
        "LTV_CAC":      "Ratio. > 3:1 is healthy.",
        "DAU_MAU":      "Daily/Monthly Active Users. DAU/MAU = stickiness.",
        "NPS":          "Net Promoter Score. -100 to 100. >50 excellent.",
        "ARPU":         "Average Revenue Per User.",
        "Burn_Rate":    "Monthly cash expenditure before profitability.",
        "Runway":       "Cash / Burn Rate = months until out of money.",
    },
    "Tech_Trends_2024_25": [
        "Generative AI proliferation and commoditisation.",
        "AI agents — autonomous multi-step task completion.",
        "Post-quantum cryptography migration beginning.",
        "Edge AI — models running on device.",
        "Multimodal AI — text, image, audio, video.",
        "AI-assisted software development (co-pilots).",
        "Open source LLMs catching up to closed models.",
        "Regulatory AI frameworks (EU AI Act, etc.).",
        "Spatial computing (Apple Vision Pro era).",
        "Green computing and energy efficiency focus.",
        "WebAssembly (WASM) expanding beyond browsers.",
        "Rust adoption accelerating for systems programming.",
        "Platform engineering and internal developer portals.",
        "FinOps maturity as cloud costs scrutinised.",
    ],
    "Interview_Concepts": {
        "Behavioural":  "STAR method: Situation, Task, Action, Result.",
        "System_Design":["Clarify requirements","Estimate scale","High-level design",
                         "Drill into components","Address bottlenecks","Discuss tradeoffs"],
        "Coding_Interview":["Talk through approach before coding","Handle edge cases",
                            "Test with examples","Optimise after correct solution"],
        "Questions_to_Ask":["What does success look like in 90 days?",
                             "What are the biggest technical challenges?",
                             "How does the team handle on-call?",
                             "What is the deployment process?",
                             "How are architectural decisions made?"],
    }
}

def run(query: str) -> str:
    import json
    q = query.lower()

    if "cpu" in q or "processor" in q or "hardware" in q:
        if "memory" in q or "ram" in q or "cache" in q:
            return json.dumps(COMPUTER_HARDWARE["Memory_Hierarchy"], indent=2)
        if "gpu" in q:
            return json.dumps(COMPUTER_HARDWARE["GPU"], indent=2)
        if "storage" in q or "ssd" in q or "raid" in q:
            return json.dumps(COMPUTER_HARDWARE["Storage"]["RAID"], indent=2)
        return json.dumps(COMPUTER_HARDWARE["CPU"]["Components"], indent=2)

    if "cloud" in q or "aws" in q or "azure" in q or "gcp" in q:
        if "iaas" in q or "paas" in q or "saas" in q or "service model" in q:
            return json.dumps({k:v["description"] for k,v in CLOUD_COMPUTING["Service_Models"].items()}, indent=2)
        if "security" in q or "misconfigur" in q:
            return "\n".join(f"  • {x}" for x in CLOUD_COMPUTING["Cloud_Architecture_Patterns"]["FinOps_Principles"])
        if "finops" in q or "cost" in q:
            return "\n".join(f"  • {x}" for x in CLOUD_COMPUTING["Cloud_Architecture_Patterns"]["FinOps_Principles"])
        return json.dumps({k:v.get("market_share","") for k,v in CLOUD_COMPUTING["Major_Providers"].items()}, indent=2)

    if "subnet" in q or "cidr" in q or "ipv6" in q or "bgp" in q:
        if "ipv6" in q:
            return json.dumps(NETWORKING["IPv6"], indent=2)
        if "load balanc" in q:
            return json.dumps(NETWORKING["Load_Balancing_Algorithms"], indent=2)
        return json.dumps(NETWORKING["Subnetting"], indent=2)

    if "solid" in q or "dry" in q or "kiss" in q or "software principle" in q:
        return json.dumps(SOFTWARE_ENGINEERING["SOLID_Principles"], indent=2)

    if "observabilit" in q or "logging" in q or "monitoring" in q or "slo" in q:
        if "slo" in q or "sli" in q or "error budget" in q:
            return json.dumps(SOFTWARE_ENGINEERING["Observability"]["SLI_SLO_SLA"], indent=2)
        return json.dumps(SOFTWARE_ENGINEERING["Observability"]["Three_Pillars"], indent=2)

    if "agile" in q or "scrum" in q or "kanban" in q or "methodology" in q:
        return json.dumps(SOFTWARE_ENGINEERING["Software_Development_Methodologies"], indent=2)

    if "technical debt" in q or "code quality" in q:
        return json.dumps(SOFTWARE_ENGINEERING["Technical_Debt"], indent=2)

    if "quantum" in q or "qubit" in q:
        if "crypto" in q or "security" in q:
            return json.dumps(EMERGING_TECH["Quantum_Computing"]["Cryptography_Impact"], indent=2)
        return json.dumps(EMERGING_TECH["Quantum_Computing"]["Concepts"], indent=2)

    if "blockchain" in q or "crypto" in q or "smart contract" in q:
        if "consensus" in q:
            return json.dumps(EMERGING_TECH["Blockchain"]["Consensus_Mechanisms"], indent=2)
        return json.dumps(EMERGING_TECH["Blockchain"]["Concepts"], indent=2)

    if "iot" in q or "internet of things" in q:
        return json.dumps(EMERGING_TECH["Internet_of_Things"]["Security_Challenges"], indent=2)

    if "ai safety" in q or "alignment" in q or "foundation model" in q:
        return json.dumps(EMERGING_TECH["Artificial_Intelligence"]["AI_Safety_Concepts"], indent=2)

    if "robot" in q or "autonomous vehicle" in q or "self.driving" in q:
        return json.dumps(EMERGING_TECH["Robotics"]["Types"], indent=2)

    if "tech trend" in q or "emerging tech" in q:
        return "\n".join(f"  • {t}" for t in EMERGING_TECH["Artificial_Intelligence"]["ML_Types"].items())

    if "business model" in q or "saas metric" in q or "startup metric" in q:
        if "metric" in q or "kpi" in q:
            return json.dumps(TECH_INDUSTRY["Key_Metrics"], indent=2)
        return json.dumps(TECH_INDUSTRY["Business_Models"], indent=2)

    if "interview" in q or "system design interview" in q:
        return json.dumps(TECH_INDUSTRY["Interview_Concepts"]["System_Design"], indent=2)

    if "code review" in q:
        return "\n".join(f"  {i+1}. {item}" for i,item in enumerate(SOFTWARE_ENGINEERING["Code_Review_Checklist"]))

    return ("Technology knowledge ready. Try:\n"
            "  • 'CPU components and cache'\n"
            "  • 'cloud service models IaaS PaaS SaaS'\n"
            "  • 'AWS vs Azure vs GCP'\n"
            "  • 'IPv6 networking'\n"
            "  • 'load balancing algorithms'\n"
            "  • 'SOLID principles'\n"
            "  • 'observability SLO SLI'\n"
            "  • 'agile vs scrum vs kanban'\n"
            "  • 'technical debt'\n"
            "  • 'quantum computing cryptography impact'\n"
            "  • 'blockchain consensus mechanisms'\n"
            "  • 'IoT security challenges'\n"
            "  • 'AI safety alignment'\n"
            "  • 'SaaS business metrics'\n"
            "  • 'system design interview'\n"
            "  • 'code review checklist'")

if __name__ == "__main__":
    import json
    print("Hardware topics:", list(COMPUTER_HARDWARE.keys()))
    print("Cloud providers:", list(CLOUD_COMPUTING["Major_Providers"].keys()))
    print("Emerging techs:", list(EMERGING_TECH.keys()))
    print("SOLID principles:", len(SOFTWARE_ENGINEERING["SOLID_Principles"]))
