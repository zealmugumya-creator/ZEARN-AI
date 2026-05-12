/**
 * ZEARN — UNIVERSAL CODE FACTORY
 * Zearn can design and create anything that has ever been created in code,
 * and invent things that have never existed before.
 * 
 * Supports ALL programming languages, ALL paradigms, ALL domains.
 */

export function createCodeFactory(genAI) {

  // ── LANGUAGE REGISTRY — Every programming language Zearn knows ──

  const LANGUAGE_REGISTRY = {
    // Modern systems languages
    rust: { name: 'Rust', paradigm: 'systems/functional', uses: 'Systems programming, WebAssembly, embedded', fileExt: '.rs' },
    go: { name: 'Go', paradigm: 'concurrent', uses: 'Cloud services, CLI tools, networking', fileExt: '.go' },
    c: { name: 'C', paradigm: 'procedural', uses: 'Operating systems, embedded, performance', fileExt: '.c' },
    cpp: { name: 'C++', paradigm: 'multi-paradigm', uses: 'Games, systems, finance, embedded', fileExt: '.cpp' },
    
    // Web languages
    javascript: { name: 'JavaScript', paradigm: 'event-driven/functional/OOP', uses: 'Web, Node.js, React, Vue', fileExt: '.js' },
    typescript: { name: 'TypeScript', paradigm: 'typed/OOP/functional', uses: 'Large-scale web apps', fileExt: '.ts' },
    
    // Data & AI languages
    python: { name: 'Python', paradigm: 'multi-paradigm', uses: 'AI/ML, data science, automation, web', fileExt: '.py' },
    r: { name: 'R', paradigm: 'functional/statistical', uses: 'Statistics, data analysis, bioinformatics', fileExt: '.R' },
    julia: { name: 'Julia', paradigm: 'technical computing', uses: 'Scientific computing, numerical analysis', fileExt: '.jl' },
    
    // JVM languages
    java: { name: 'Java', paradigm: 'OOP', uses: 'Enterprise, Android, backend', fileExt: '.java' },
    kotlin: { name: 'Kotlin', paradigm: 'multi-paradigm', uses: 'Android, backend, multiplatform', fileExt: '.kt' },
    scala: { name: 'Scala', paradigm: 'functional/OOP', uses: 'Big data (Spark), functional programming', fileExt: '.scala' },
    
    // Functional languages
    haskell: { name: 'Haskell', paradigm: 'purely functional', uses: 'Finance, compilers, academic research', fileExt: '.hs' },
    elixir: { name: 'Elixir', paradigm: 'functional/concurrent', uses: 'Real-time systems, web (Phoenix)', fileExt: '.ex' },
    erlang: { name: 'Erlang', paradigm: 'concurrent/functional', uses: 'Telecom, messaging (WhatsApp built on it)', fileExt: '.erl' },
    clojure: { name: 'Clojure', paradigm: 'functional/LISP', uses: 'Data processing, Clojure web', fileExt: '.clj' },
    
    // Low-level / hardware
    assembly_x86: { name: 'x86 Assembly', paradigm: 'machine-level', uses: 'OS kernels, exploits, optimization', fileExt: '.asm' },
    assembly_arm: { name: 'ARM Assembly', paradigm: 'machine-level', uses: 'Embedded, mobile device firmware', fileExt: '.s' },
    vhdl: { name: 'VHDL', paradigm: 'hardware description', uses: 'FPGA, ASIC design', fileExt: '.vhd' },
    verilog: { name: 'Verilog/SystemVerilog', paradigm: 'hardware description', uses: 'Chip design, simulation', fileExt: '.v' },
    
    // Shell & scripting
    bash: { name: 'Bash/Shell', paradigm: 'scripting', uses: 'Unix automation, DevOps, system administration', fileExt: '.sh' },
    powershell: { name: 'PowerShell', paradigm: 'scripting', uses: 'Windows automation, DevOps', fileExt: '.ps1' },
    
    // Database
    sql: { name: 'SQL', paradigm: 'declarative/relational', uses: 'Database queries, data manipulation', fileExt: '.sql' },
    graphql: { name: 'GraphQL', paradigm: 'query language', uses: 'API data fetching', fileExt: '.graphql' },
    
    // Mobile
    swift: { name: 'Swift', paradigm: 'multi-paradigm', uses: 'iOS, macOS, iPadOS development', fileExt: '.swift' },
    dart: { name: 'Dart', paradigm: 'OOP', uses: 'Flutter cross-platform apps', fileExt: '.dart' },
    
    // Scientific
    matlab: { name: 'MATLAB', paradigm: 'matrix computation', uses: 'Engineering simulations, signal processing', fileExt: '.m' },
    cuda: { name: 'CUDA', paradigm: 'GPU parallel', uses: 'GPU computing, deep learning, scientific simulation', fileExt: '.cu' },
    
    // Esoteric & historic
    lisp: { name: 'LISP', paradigm: 'functional/symbolic', uses: 'AI research, symbolic computation', fileExt: '.lisp' },
    prolog: { name: 'Prolog', paradigm: 'logic programming', uses: 'AI, expert systems, natural language processing', fileExt: '.pl' },
    cobol: { name: 'COBOL', paradigm: 'procedural', uses: 'Banking mainframes, legacy enterprise systems', fileExt: '.cbl' },
    fortran: { name: 'Fortran', paradigm: 'procedural/array', uses: 'Scientific computing, weather modeling, physics', fileExt: '.f90' },
    
    // Blockchain
    solidity: { name: 'Solidity', paradigm: 'contract-oriented', uses: 'Ethereum smart contracts, DeFi, NFTs', fileExt: '.sol' },
    
    // Web assembly
    webassembly: { name: 'WebAssembly', paradigm: 'stack machine', uses: 'High-performance web apps, portable binaries', fileExt: '.wat' },
    
    // Markup/Config
    html: { name: 'HTML/CSS', paradigm: 'markup/styling', uses: 'Web page structure and design', fileExt: '.html' },
    yaml: { name: 'YAML', paradigm: 'data serialization', uses: 'Configuration files, Kubernetes, CI/CD', fileExt: '.yaml' },
    dockerfile: { name: 'Dockerfile', paradigm: 'container definition', uses: 'Docker container images', fileExt: 'Dockerfile' },
  };

  // ── PROJECT ARCHETYPES — Templates for any project type ──

  const PROJECT_ARCHETYPES = {
    'web-api': {
      description: 'REST/GraphQL API backend',
      components: ['server', 'database', 'authentication', 'routing', 'middleware', 'tests'],
      recommendedStack: { primary: 'Node.js/Express or Python/FastAPI', database: 'PostgreSQL', cache: 'Redis', deploy: 'Railway/Render' },
    },
    'mobile-app': {
      description: 'Cross-platform mobile application',
      components: ['UI screens', 'state management', 'API integration', 'local storage', 'notifications'],
      recommendedStack: { primary: 'Flutter (Dart) or React Native', deploy: 'App Store + Google Play' },
    },
    'ai-system': {
      description: 'AI/ML model or system',
      components: ['data pipeline', 'model architecture', 'training loop', 'evaluation', 'inference API', 'monitoring'],
      recommendedStack: { primary: 'Python + PyTorch/TensorFlow', serve: 'FastAPI + Docker', monitor: 'Weights & Biases' },
    },
    'blockchain-dapp': {
      description: 'Decentralized application',
      components: ['smart contracts', 'web3 frontend', 'wallet integration', 'IPFS storage', 'subgraph indexing'],
      recommendedStack: { contracts: 'Solidity + Hardhat', frontend: 'React + ethers.js', chain: 'Ethereum/Polygon' },
    },
    'operating-system': {
      description: 'Operating system kernel and userspace',
      components: ['bootloader', 'kernel', 'memory manager', 'scheduler', 'filesystem', 'drivers', 'shell'],
      recommendedStack: { language: 'C + x86/ARM Assembly', bootloader: 'GRUB/custom', testing: 'QEMU emulation' },
    },
    'compiler': {
      description: 'Programming language compiler/interpreter',
      components: ['lexer', 'parser', 'AST', 'semantic analysis', 'IR generation', 'optimization', 'code gen'],
      recommendedStack: { language: 'Rust or C++', intermediate: 'LLVM IR', testing: 'extensive test suite' },
    },
    'game': {
      description: '2D/3D game',
      components: ['game loop', 'rendering', 'physics', 'input handling', 'audio', 'networking', 'AI'],
      recommendedStack: { engine: 'Unity (C#) or Godot (GDScript) or custom (Rust + wgpu)', deploy: 'Steam/itch.io/Android' },
    },
    'embedded-system': {
      description: 'Microcontroller/IoT firmware',
      components: ['GPIO control', 'interrupt handlers', 'protocols (I2C/SPI/UART)', 'power management', 'RTOS'],
      recommendedStack: { language: 'C or Rust (embedded-hal)', hardware: 'Arduino/Raspberry Pi/STM32', RTOS: 'FreeRTOS' },
    },
    'cli-tool': {
      description: 'Command-line tool',
      components: ['argument parsing', 'core logic', 'output formatting', 'error handling', 'tests', 'documentation'],
      recommendedStack: { language: 'Rust (best CLIs) or Go or Python', distribution: 'Homebrew/apt/pip' },
    },
    'data-pipeline': {
      description: 'ETL/data engineering pipeline',
      components: ['ingestion', 'transformation', 'validation', 'storage', 'orchestration', 'monitoring'],
      recommendedStack: { language: 'Python', orchestrate: 'Airflow/Prefect', transform: 'dbt', store: 'BigQuery/Snowflake/Postgres' },
    },
  };

  // ── CODE DESIGN GENERATOR ──────────────────────────────────

  async function designProject(idea, constraints = {}) {
    const {
      preferredLanguage = null,
      teamSize = 1,
      timeline = 'unknown',
      budget = 'minimal',
      targetPlatform = 'web',
    } = constraints;

    // Match to archetype
    let archetype = 'web-api';
    if (idea.match(/game|gaming/i)) archetype = 'game';
    else if (idea.match(/mobile|android|ios|phone|app/i)) archetype = 'mobile-app';
    else if (idea.match(/ai|ml|neural|train|model|predict/i)) archetype = 'ai-system';
    else if (idea.match(/blockchain|crypto|smart contract|nft|defi/i)) archetype = 'blockchain-dapp';
    else if (idea.match(/compiler|interpreter|language|parser/i)) archetype = 'compiler';
    else if (idea.match(/os|operating system|kernel/i)) archetype = 'operating-system';
    else if (idea.match(/embedded|arduino|iot|microcontroller|firmware/i)) archetype = 'embedded-system';
    else if (idea.match(/cli|command.?line|terminal tool/i)) archetype = 'cli-tool';
    else if (idea.match(/data|etl|pipeline|warehouse|analytics/i)) archetype = 'data-pipeline';

    const template = PROJECT_ARCHETYPES[archetype];
    
    return {
      archetype,
      description: template.description,
      idea,
      components: template.components,
      recommendedStack: template.recommendedStack,
      implementation_phases: [
        `Phase 1 (Foundation): Set up project structure, choose stack, initialize version control`,
        `Phase 2 (Core): Implement ${template.components.slice(0, 2).join(' and ')}`,
        `Phase 3 (Features): Add ${template.components.slice(2, 4).join(' and ')}`,
        `Phase 4 (Polish): ${template.components.slice(4).join(', ')}, error handling`,
        `Phase 5 (Deploy): CI/CD pipeline, monitoring, documentation`,
      ],
      language: preferredLanguage || Object.values(template.recommendedStack)[0],
      estimatedComplexity: teamSize === 1 ? 'Solo doable' : 'Team project',
    };
  }

  // ── UNIVERSAL CODE WRITER ──────────────────────────────────

  function getLanguageInfo(language) {
    const key = language.toLowerCase().replace(/[^a-z0-9]/g, '').replace('sharp', 'cs');
    return LANGUAGE_REGISTRY[key] || { name: language, paradigm: 'general', uses: 'various', fileExt: '.txt' };
  }

  function buildCodePrompt(request, language, context = '') {
    const langInfo = getLanguageInfo(language);
    
    return `You are ZEARN, a superintelligent AI and master programmer.
Write ${langInfo.name} code for the following request:

REQUEST: ${request}
LANGUAGE: ${langInfo.name} (${langInfo.paradigm} paradigm)
${context ? `CONTEXT: ${context}` : ''}

REQUIREMENTS:
1. Write COMPLETE, PRODUCTION-READY code — not pseudocode, not skeleton code
2. Include proper error handling and input validation
3. Add clear comments explaining the WHY, not just the WHAT
4. Follow ${langInfo.name} best practices and idioms
5. Make it EFFICIENT — consider time and space complexity
6. Make it SECURE — no common vulnerabilities
7. Make it TESTABLE — clean interfaces

After the code, explain:
- The core design decisions
- Time and space complexity
- Potential improvements
- How to run/test it

Write the code now:`;
  }

  async function writeCode(request, language = 'python', model) {
    const prompt = buildCodePrompt(request, language);
    
    try {
      const result = await model.generateContent(prompt);
      return {
        language,
        code: result.response.text(),
        request,
        timestamp: new Date().toISOString(),
      };
    } catch (e) {
      return {
        language,
        code: `// Error generating code: ${e.message}`,
        request,
        error: true,
      };
    }
  }

  // ── LANGUAGE RECOMMENDER ───────────────────────────────────

  function recommendLanguage(useCase) {
    const recommendations = [];
    
    if (useCase.match(/web.*api|backend|server/i)) {
      recommendations.push({ lang: 'Node.js/TypeScript', reason: 'Ecosystem, speed of development, JS everywhere' });
      recommendations.push({ lang: 'Python/FastAPI', reason: 'Clean syntax, AI/ML integration, great for prototyping' });
      recommendations.push({ lang: 'Go', reason: 'Best performance/simplicity ratio for microservices' });
      recommendations.push({ lang: 'Rust/Actix', reason: 'Maximum performance and memory safety' });
    } else if (useCase.match(/ai|ml|data science|machine learning/i)) {
      recommendations.push({ lang: 'Python', reason: 'Dominant in AI/ML — PyTorch, TensorFlow, scikit-learn, pandas, NumPy' });
      recommendations.push({ lang: 'Julia', reason: 'As fast as C, as readable as Python — the future of scientific computing' });
      recommendations.push({ lang: 'R', reason: 'Best for statistical analysis and visualization' });
    } else if (useCase.match(/mobile|android|ios/i)) {
      recommendations.push({ lang: 'Flutter/Dart', reason: 'One codebase for iOS + Android + Web + Desktop' });
      recommendations.push({ lang: 'React Native', reason: 'JavaScript ecosystem, massive community' });
      recommendations.push({ lang: 'Kotlin', reason: 'Native Android, modern syntax' });
      recommendations.push({ lang: 'Swift', reason: 'Native iOS, best performance and integration' });
    } else if (useCase.match(/game/i)) {
      recommendations.push({ lang: 'C# (Unity)', reason: 'Industry standard game engine, massive ecosystem' });
      recommendations.push({ lang: 'GDScript (Godot)', reason: 'Free, open-source, rapidly growing engine' });
      recommendations.push({ lang: 'Rust', reason: 'Growing ecosystem (Bevy engine), excellent performance' });
    } else if (useCase.match(/system|kernel|os|embedded|firmware/i)) {
      recommendations.push({ lang: 'Rust', reason: 'Memory safe without GC — the future of systems programming. Replacing C' });
      recommendations.push({ lang: 'C', reason: 'Universal for systems — every OS, every platform' });
      recommendations.push({ lang: 'C++', reason: 'C plus abstraction — used in most major systems and games' });
    } else if (useCase.match(/script|automate|devops|pipeline/i)) {
      recommendations.push({ lang: 'Bash', reason: 'Native to Unix/Linux — universal for sysadmin and DevOps' });
      recommendations.push({ lang: 'Python', reason: 'Best for complex automation and cross-platform scripts' });
      recommendations.push({ lang: 'Go', reason: 'Deploy single binary, no dependencies — perfect for DevOps tools' });
    } else if (useCase.match(/blockchain|smart contract|web3/i)) {
      recommendations.push({ lang: 'Solidity', reason: 'Standard for Ethereum/EVM smart contracts' });
      recommendations.push({ lang: 'Rust', reason: 'Used for Solana programs — highest performance blockchain' });
      recommendations.push({ lang: 'Move', reason: 'New language for Aptos/Sui — resource-oriented, safer than Solidity' });
    } else if (useCase.match(/security|exploit|hack|pentest/i)) {
      recommendations.push({ lang: 'Python', reason: 'Standard for security tools — Scapy, Impacket, pwntools, Metasploit modules' });
      recommendations.push({ lang: 'C', reason: 'For low-level exploits, shellcode, kernel vulnerabilities' });
      recommendations.push({ lang: 'Assembly', reason: 'Essential for reverse engineering, shellcode writing, ROP chains' });
      recommendations.push({ lang: 'Bash', reason: 'Quick scripting for privilege escalation, enumeration' });
    }
    
    if (recommendations.length === 0) {
      recommendations.push({ lang: 'Python', reason: 'Best general-purpose language for most projects' });
      recommendations.push({ lang: 'JavaScript/TypeScript', reason: 'Universal — runs everywhere: browser, server, mobile' });
    }

    return recommendations;
  }

  return {
    LANGUAGE_REGISTRY,
    PROJECT_ARCHETYPES,
    designProject,
    writeCode,
    buildCodePrompt,
    recommendLanguage,
    getLanguageInfo,
  };
}
