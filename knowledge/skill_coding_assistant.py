"""
skill_coding_assistant.py  (ENRICHED v2)
────────────────────────────────────────
Deep coding knowledge for your AI:
- 12 language references with best practices
- Data structures with complexity analysis
- 9 algorithms with Python implementations
- Design patterns (Creational/Structural/Behavioural/Architectural)
- REST API design principles
- Database optimisation knowledge
- Testing strategies
- DevOps & CI/CD knowledge
- Performance optimisation tips
- Security scanning (25 patterns)
"""

import ast, re

# ═══════════════════════════════════════════════════
#  SECTION 1 — LANGUAGE REFERENCE
# ═══════════════════════════════════════════════════

LANGUAGE_REFERENCE = {
    "python": {
        "paradigms": ["object-oriented","functional","procedural"],
        "typing": "dynamic, strong",
        "best_practices": [
            "Use type hints for all function signatures.",
            "Use dataclasses over plain dicts for structured data.",
            "Use pathlib.Path instead of os.path.",
            "Avoid mutable default arguments (def f(x=[]) is a bug).",
            "Use __slots__ to reduce object memory footprint.",
            "Use itertools and functools — faster than manual loops.",
            "Profile before optimising: cProfile, py-spy.",
            "Pin dependency versions in requirements.txt.",
            "Use virtual environments for every project.",
            "Use contextlib.contextmanager for custom context managers.",
        ]
    },
    "javascript": {
        "paradigms": ["event-driven","functional","object-oriented"],
        "typing": "dynamic, weak",
        "best_practices": [
            "Use === not == for comparisons.",
            "Use const by default, let when needed, never var.",
            "Handle all Promise rejections — crashes Node if unhandled.",
            "Use optional chaining (?.) to avoid TypeError on null.",
            "Sanitise all DOM insertions — never innerHTML with user data.",
            "Use structuredClone() for deep copy.",
            "Use WeakMap/WeakSet to avoid memory leaks with objects.",
        ]
    },
    "typescript": {
        "paradigms": ["object-oriented","functional"],
        "typing": "static, strong (superset of JS)",
        "best_practices": [
            "Enable strict mode in tsconfig.json.",
            "Prefer interfaces over type aliases for object shapes.",
            "Use unknown instead of any.",
            "Use discriminated unions for type-safe state machines.",
            "Avoid type assertions (as Type) — use type guards.",
        ]
    },
    "rust": {
        "paradigms": ["systems","functional","concurrent"],
        "typing": "static, strong, ownership-based",
        "best_practices": [
            "Use Result<T,E> — never unwrap() in production.",
            "Prefer iterators over manual index loops.",
            "Use clippy for linting.",
            "Use Arc<Mutex<T>> for shared mutable state across threads.",
            "Derive Debug, Clone, PartialEq where needed.",
        ]
    },
    "go": {
        "paradigms": ["concurrent","procedural"],
        "typing": "static, strong",
        "best_practices": [
            "Always handle errors — never ignore return values.",
            "Use context.Context for cancellation and deadlines.",
            "Use sync.WaitGroup for goroutine coordination.",
            "Write table-driven tests.",
            "Use go vet and staticcheck in CI.",
        ]
    },
    "java": {
        "paradigms": ["object-oriented","functional (streams)"],
        "typing": "static, strong",
        "best_practices": [
            "Use records for immutable data carriers (Java 16+).",
            "Use Optional<T> instead of returning null.",
            "Use try-with-resources for AutoCloseable resources.",
            "Use Stream API for collection processing.",
            "Favour interfaces over abstract classes.",
        ]
    },
    "cpp": {
        "paradigms": ["object-oriented","generic","procedural"],
        "typing": "static, strong",
        "best_practices": [
            "Use unique_ptr/shared_ptr — never raw owning pointers.",
            "Prefer std::array over C-style arrays.",
            "Use std::string_view for read-only string params.",
            "Mark const everything that can be const.",
            "Enable compiler warnings: -Wall -Wextra -Werror.",
        ]
    },
    "sql": {
        "paradigms": ["declarative","set-based"],
        "variants": ["PostgreSQL","MySQL","SQLite","SQL Server","Oracle"],
        "best_practices": [
            "Always use parameterised queries — NEVER string concat.",
            "Use EXPLAIN ANALYZE to understand query plans.",
            "Index WHERE, JOIN, ORDER BY, GROUP BY columns.",
            "Use CTEs for readable complex queries.",
            "Use transactions for multi-step operations.",
            "Avoid SELECT * — name columns explicitly.",
            "Use connection pooling in applications.",
        ]
    },
    "bash": {
        "paradigms": ["scripting","procedural"],
        "best_practices": [
            "Start with: #!/bin/bash and set -euo pipefail",
            'Quote all variables: "$var" not $var.',
            "Use [[ ]] for conditionals — more robust than [ ].",
            "Use $() for command substitution, not backticks.",
            "Use shellcheck to lint scripts.",
            "Use trap to clean up on exit.",
        ]
    },
    "c": {
        "paradigms": ["procedural","systems"],
        "key_risks": ["buffer overflows","use-after-free","integer overflow","null dereference"],
        "best_practices": [
            "Always check malloc/calloc return value for NULL.",
            "Use strncpy/snprintf instead of strcpy/sprintf.",
            "Enable: -Wall -Wextra -Werror -fsanitize=address",
            "Use Valgrind for memory leak detection.",
            "Prefer size_t for sizes and indices.",
        ]
    },
    "php": {
        "paradigms": ["procedural","object-oriented"],
        "best_practices": [
            "Use prepared statements (PDO/MySQLi) — never concat SQL.",
            "Use password_hash() and password_verify().",
            "Validate and sanitise all $_GET/$_POST input.",
            "Use Composer for dependency management.",
            "Enable strict_types=1 at top of every file.",
        ]
    },
    "solidity": {
        "paradigms": ["contract-oriented"],
        "key_risks": ["reentrancy","integer overflow","tx.origin auth"],
        "best_practices": [
            "Use OpenZeppelin contracts for standard patterns.",
            "Checks-Effects-Interactions pattern to prevent reentrancy.",
            "Never use tx.origin for auth — use msg.sender.",
            "Audit with Slither or MythX before deployment.",
            "Use SafeMath or Solidity 0.8+ overflow checks.",
        ]
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 2 — DATA STRUCTURES
# ═══════════════════════════════════════════════════

DATA_STRUCTURES = {
    "Array":            {"access":"O(1)","search":"O(n)","insert":"O(n)","delete":"O(n)",
                         "use_when":"Random access, cache-friendly iteration."},
    "Linked_List":      {"access":"O(n)","search":"O(n)","insert":"O(1)","delete":"O(1)",
                         "use_when":"Frequent insertions/deletions, unknown size."},
    "Stack":            {"push":"O(1)","pop":"O(1)","peek":"O(1)",
                         "use_when":"Undo/redo, DFS, expression parsing. LIFO."},
    "Queue":            {"enqueue":"O(1)","dequeue":"O(1)",
                         "use_when":"BFS, task scheduling, buffering. FIFO."},
    "Hash_Table":       {"access":"O(1) avg","search":"O(1) avg","insert":"O(1) avg",
                         "use_when":"Fast lookup by key, counting, caching."},
    "BST":              {"search":"O(log n) avg","insert":"O(log n) avg",
                         "use_when":"Ordered data, range queries.",
                         "balanced_variants":["AVL","Red-Black","B-tree"]},
    "Heap":             {"insert":"O(log n)","extract":"O(log n)","peek":"O(1)",
                         "use_when":"Priority queues, heap sort, Dijkstra."},
    "Trie":             {"insert":"O(m)","search":"O(m)",
                         "use_when":"Autocomplete, spell check, prefix search. m=string length."},
    "Graph":            {"representations":["Adjacency list (sparse)","Adjacency matrix (dense)"],
                         "algorithms":["Dijkstra","BFS","DFS","Bellman-Ford","Kruskal","Prim"]},
    "Bloom_Filter":     {"description":"Probabilistic set — fast membership, possible false positives.",
                         "use_when":"Web crawlers, DB query optimisation, CDN cache checks."},
    "Skip_List":        {"search":"O(log n) avg","insert":"O(log n) avg",
                         "use_when":"Sorted data with fast insert — alternative to balanced BST."},
    "Segment_Tree":     {"query":"O(log n)","update":"O(log n)",
                         "use_when":"Range queries (sum, min, max) with point updates."},
    "Disjoint_Set":     {"find":"O(α(n))","union":"O(α(n))",
                         "use_when":"Connected components, Kruskal's MST, cycle detection."},
}

# ═══════════════════════════════════════════════════
#  SECTION 3 — ALGORITHMS WITH CODE
# ═══════════════════════════════════════════════════

ALGORITHMS = {
    "binary_search": {
        "complexity": "O(log n) time, O(1) space",
        "use_case":   "Find element in sorted array.",
        "python": """def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:   return mid
        elif arr[mid] < target:  lo = mid + 1
        else:                    hi = mid - 1
    return -1"""
    },
    "quicksort": {
        "complexity": "O(n log n) avg, O(n²) worst",
        "use_case":   "General-purpose in-place sorting.",
        "python": """def quicksort(arr):
    if len(arr) <= 1: return arr
    pivot = arr[len(arr) // 2]
    return (quicksort([x for x in arr if x < pivot]) +
            [x for x in arr if x == pivot] +
            quicksort([x for x in arr if x > pivot]))"""
    },
    "mergesort": {
        "complexity": "O(n log n) time, O(n) space — stable",
        "use_case":   "Stable sort, external sorting, linked lists.",
        "python": """def mergesort(arr):
    if len(arr) <= 1: return arr
    mid = len(arr) // 2
    L, R = mergesort(arr[:mid]), mergesort(arr[mid:])
    res, i, j = [], 0, 0
    while i < len(L) and j < len(R):
        if L[i] <= R[j]: res.append(L[i]); i += 1
        else:             res.append(R[j]); j += 1
    return res + L[i:] + R[j:]"""
    },
    "bfs": {
        "complexity": "O(V + E)",
        "use_case":   "Shortest path (unweighted), level-order traversal.",
        "python": """from collections import deque
def bfs(graph, start):
    visited, queue, order = {start}, deque([start]), []
    while queue:
        node = queue.popleft()
        order.append(node)
        for nb in graph.get(node, []):
            if nb not in visited:
                visited.add(nb); queue.append(nb)
    return order"""
    },
    "dfs": {
        "complexity": "O(V + E)",
        "use_case":   "Cycle detection, topological sort, path finding.",
        "python": """def dfs(graph, start, visited=None):
    if visited is None: visited = set()
    visited.add(start)
    for nb in graph.get(start, []):
        if nb not in visited:
            dfs(graph, nb, visited)
    return visited"""
    },
    "dijkstra": {
        "complexity": "O((V + E) log V)",
        "use_case":   "Shortest path in weighted graph (non-negative weights).",
        "python": """import heapq
def dijkstra(graph, start):
    dist = {start: 0}
    heap = [(0, start)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist.get(u, float('inf')): continue
        for v, w in graph.get(u, []):
            nd = d + w
            if nd < dist.get(v, float('inf')):
                dist[v] = nd; heapq.heappush(heap, (nd, v))
    return dist"""
    },
    "dynamic_programming": {
        "complexity": "Problem-dependent",
        "use_case":   "Overlapping subproblems: knapsack, LCS, coin change, edit distance.",
        "python": """# Fibonacci with memoisation
def fib(n, memo={}):
    if n <= 1: return n
    if n not in memo:
        memo[n] = fib(n-1, memo) + fib(n-2, memo)
    return memo[n]

# Coin change (minimum coins)
def coin_change(coins, amount):
    dp = [float('inf')] * (amount + 1)
    dp[0] = 0
    for coin in coins:
        for x in range(coin, amount + 1):
            dp[x] = min(dp[x], dp[x - coin] + 1)
    return dp[amount] if dp[amount] != float('inf') else -1"""
    },
    "two_pointers": {
        "complexity": "O(n) time, O(1) space",
        "use_case":   "Pair sum, reverse, remove duplicates from sorted array.",
        "python": """def two_sum_sorted(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo < hi:
        s = arr[lo] + arr[hi]
        if s == target:   return (lo, hi)
        elif s < target:  lo += 1
        else:             hi -= 1
    return None"""
    },
    "sliding_window": {
        "complexity": "O(n) time",
        "use_case":   "Max sum subarray of size k, longest substring without repeat.",
        "python": """def max_sum_window(arr, k):
    window = sum(arr[:k])
    best = window
    for i in range(k, len(arr)):
        window += arr[i] - arr[i - k]
        best = max(best, window)
    return best"""
    },
    "backtracking": {
        "complexity": "O(b^d) where b=branching factor, d=depth",
        "use_case":   "N-Queens, Sudoku, permutations, combinations, maze solving.",
        "python": """def permutations(nums):
    result = []
    def backtrack(current, remaining):
        if not remaining:
            result.append(current[:])
            return
        for i, n in enumerate(remaining):
            current.append(n)
            backtrack(current, remaining[:i] + remaining[i+1:])
            current.pop()
    backtrack([], nums)
    return result"""
    },
    "kadane": {
        "complexity": "O(n) time, O(1) space",
        "use_case":   "Maximum subarray sum (Kadane's algorithm).",
        "python": """def max_subarray(arr):
    max_sum = current = arr[0]
    for num in arr[1:]:
        current = max(num, current + num)
        max_sum = max(max_sum, current)
    return max_sum"""
    },
}

# ═══════════════════════════════════════════════════
#  SECTION 4 — DESIGN PATTERNS
# ═══════════════════════════════════════════════════

DESIGN_PATTERNS = {
    "Creational": {
        "Singleton":  {"intent":"One instance only.","use":"DB connections, config, loggers.",
                       "python":"class S:\n    _i=None\n    def __new__(cls):\n        if not cls._i: cls._i=super().__new__(cls)\n        return cls._i"},
        "Factory":    {"intent":"Create objects without specifying exact class.","use":"Plugin systems, UI components."},
        "Builder":    {"intent":"Construct complex objects step by step.","use":"Query builders, test data builders."},
        "Prototype":  {"intent":"Clone existing objects.","use":"Expensive object creation, config templates."},
        "Abstract_Factory": {"intent":"Create families of related objects.","use":"Cross-platform UI, database drivers."},
    },
    "Structural": {
        "Adapter":    {"intent":"Make incompatible interfaces work together.","use":"Legacy code, 3rd party integration."},
        "Decorator":  {"intent":"Add behaviour dynamically without subclassing.","use":"Logging, caching, auth middleware."},
        "Facade":     {"intent":"Simplified interface to complex subsystem.","use":"SDK design, service layers."},
        "Proxy":      {"intent":"Surrogate that controls access.","use":"Lazy loading, access control, caching."},
        "Composite":  {"intent":"Tree structure — treat single and groups uniformly.","use":"File systems, UI trees, org charts."},
        "Bridge":     {"intent":"Separate abstraction from implementation.","use":"Multiple platform support."},
        "Flyweight":  {"intent":"Share state to support large numbers of objects.","use":"Game entities, text rendering, icons."},
    },
    "Behavioural": {
        "Observer":   {"intent":"One-to-many notification.","use":"Events, MVC, reactive programming."},
        "Strategy":   {"intent":"Interchangeable algorithms.","use":"Sorting, payment, compression."},
        "Command":    {"intent":"Encapsulate request as object.","use":"Undo/redo, transactions, macros."},
        "Iterator":   {"intent":"Sequential access without exposing structure.","use":"Custom collections, lazy sequences."},
        "Template":   {"intent":"Algorithm skeleton with overridable steps.","use":"Frameworks, report generators."},
        "Chain":      {"intent":"Pass request along handler chain.","use":"Middleware, event bubbling, logging."},
        "State":      {"intent":"Object changes behaviour when state changes.","use":"Vending machines, order flow, auth."},
        "Mediator":   {"intent":"Central object coordinates components.","use":"Chat systems, air traffic control."},
        "Memento":    {"intent":"Capture and restore object state.","use":"Undo history, snapshots, checkpoints."},
        "Repository": {"intent":"Abstract data storage behind collection interface.","use":"Data access layers, testable persistence."},
    },
    "Architectural": {
        "MVC":              "Model-View-Controller — separates data, UI, and logic.",
        "MVVM":             "Model-View-ViewModel — data binding for reactive UIs.",
        "Clean_Arch":       "Dependency rule: outer layers depend inward, never outward.",
        "CQRS":             "Separate read (query) and write (command) models.",
        "Event_Sourcing":   "Store events not state — rebuild by replaying events.",
        "Microservices":    "Small, independently deployable services owning their data.",
        "Hexagonal":        "Ports and adapters — isolate core logic from I/O.",
        "Saga":             "Distributed transaction pattern — compensating transactions.",
        "BFF":              "Backend For Frontend — separate API layer per client type.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 5 — API DESIGN
# ═══════════════════════════════════════════════════

API_DESIGN = {
    "REST_Principles": [
        "Use nouns for resources, not verbs: /users not /getUsers",
        "Use HTTP methods semantically: GET/POST/PUT/PATCH/DELETE",
        "Return correct status codes — see HTTP_Status_Codes below",
        "Use plural resource names: /users, /orders",
        "Version your API: /api/v1/users",
        "Query params for filtering: /users?role=admin&sort=name",
        "Return consistent JSON — same shape even for errors",
        "Rate-limit and throttle all endpoints",
    ],
    "HTTP_Status_Codes": {
        "200":"OK","201":"Created","204":"No Content","301":"Moved Permanently",
        "304":"Not Modified","400":"Bad Request","401":"Unauthorized",
        "403":"Forbidden","404":"Not Found","409":"Conflict",
        "422":"Unprocessable Entity","429":"Too Many Requests",
        "500":"Internal Server Error","502":"Bad Gateway","503":"Service Unavailable",
    },
    "Security_Checklist": [
        "HTTPS only — never plain HTTP.",
        "Authenticate every non-public endpoint.",
        "Use short-lived JWT (15 min) + refresh tokens.",
        "Rate-limit all endpoints especially auth.",
        "Validate and sanitise all inputs.",
        "Never expose internal IDs — use UUIDs.",
        "Use CORS — restrict allowed origins.",
        "Never return passwords, keys, or stack traces.",
    ],
    "GraphQL_vs_REST": {
        "REST":    "Multiple endpoints, fixed structure, great for caching.",
        "GraphQL": "Single endpoint, client specifies data, avoids over-fetching.",
        "use_REST_when":    "Simple CRUD, public API, caching critical.",
        "use_GraphQL_when": "Complex nested data, mobile clients, multiple client types.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 6 — DATABASE KNOWLEDGE
# ═══════════════════════════════════════════════════

DATABASE_KNOWLEDGE = {
    "ACID": {
        "Atomicity":   "All or nothing.",
        "Consistency": "Always valid state.",
        "Isolation":   "Concurrent transactions don't interfere.",
        "Durability":  "Committed data persists after crash."
    },
    "Index_Types": {
        "B_Tree":     "Default — range queries, equality, sorting.",
        "Hash":       "Equality only — faster than B-tree for exact match.",
        "Full_Text":  "Text search (tsvector in PostgreSQL).",
        "Composite":  "Multiple columns — most selective column first.",
        "Covering":   "Includes all query columns — avoids table lookup.",
        "Partial":    "Index a subset of rows — WHERE condition on index.",
    },
    "Query_Optimisation": [
        "Use EXPLAIN ANALYZE to see execution plan.",
        "Avoid SELECT * — fetch only needed columns.",
        "Avoid N+1 queries — use JOINs or eager loading.",
        "Use cursor-based pagination, not OFFSET for large tables.",
        "Avoid functions on indexed columns in WHERE clauses.",
        "Use EXISTS instead of IN for existence checks.",
        "Cache frequent heavy queries with Redis.",
    ],
    "NoSQL_Types": {
        "Document":    "MongoDB, CouchDB — JSON docs, varied schemas.",
        "Key_Value":   "Redis, DynamoDB — fast lookup, cache, sessions.",
        "Wide_Column": "Cassandra — time-series, IoT, write-heavy.",
        "Graph":       "Neo4j — social networks, recommendations.",
        "Time_Series": "InfluxDB, TimescaleDB — metrics, monitoring.",
    },
    "Useful_SQL_Patterns": {
        "upsert":         "INSERT ... ON CONFLICT (id) DO UPDATE SET ...",
        "window_rank":    "RANK() OVER (PARTITION BY dept ORDER BY salary DESC)",
        "cte":            "WITH cte AS (SELECT ...) SELECT * FROM cte",
        "json_postgres":  "data->>'field' FROM table WHERE data->>'role' = 'admin'",
        "lateral_join":   "FROM orders, LATERAL (SELECT * FROM items WHERE order_id=orders.id LIMIT 3) i",
        "recursive_cte":  "WITH RECURSIVE tree AS (base_case UNION ALL recursive_step) SELECT ...",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 7 — TESTING
# ═══════════════════════════════════════════════════

TESTING = {
    "Pyramid": {
        "Unit":        "Fast, isolated, many. Test individual functions.",
        "Integration": "Test components together. Slower, fewer.",
        "E2E":         "Full user flows. Slowest, fewest.",
        "rule":        "More unit > more integration > fewest E2E."
    },
    "Principles": [
        "Tests should be FAST — slow tests get skipped.",
        "Tests should be INDEPENDENT — no shared mutable state.",
        "Tests should be REPEATABLE — same result every run.",
        "Test behaviour, not implementation details.",
        "One logical assertion per test case.",
        "Write tests first (TDD) or immediately after.",
        "Use property-based testing (hypothesis) for edge cases.",
    ],
    "Python_pytest": """
import pytest
from unittest.mock import patch

@pytest.fixture
def user(): return {"id": 1, "email": "a@b.com"}

@pytest.mark.parametrize("email,valid", [
    ("valid@example.com", True),
    ("not-email", False),
])
def test_email(email, valid):
    assert validate_email(email) == valid

def test_send_email(user):
    with patch("app.smtp.send") as mock:
        send_welcome(user)
        mock.assert_called_once()
""",
    "Coverage_Goals": {
        "Unit":        "Aim for 80%+ line coverage on business logic.",
        "Integration": "Cover all happy paths and main error paths.",
        "Security":    "Cover all auth paths, input validation, error handling.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 8 — DEVOPS & CI/CD
# ═══════════════════════════════════════════════════

DEVOPS = {
    "Pipeline_Stages": [
        "1. Source — git push triggers pipeline.",
        "2. Build — compile, package, Docker build.",
        "3. Test — unit, integration, SAST, SCA.",
        "4. Artifact — push to registry.",
        "5. Deploy Staging — automated.",
        "6. Integration Tests — against staging.",
        "7. Deploy Production — gated or automated.",
        "8. Monitor — metrics, logs, alerts.",
    ],
    "Docker_Best_Practices": [
        "Use official slim/alpine base images.",
        "Run as non-root user: USER 1001",
        "Use multi-stage builds to minimise image size.",
        "Never store secrets in Dockerfiles.",
        "Pin image versions — not :latest",
        "Use .dockerignore to exclude unnecessary files.",
        "One process per container.",
        "Use HEALTHCHECK instruction.",
    ],
    "Kubernetes_Concepts": {
        "Pod":          "Smallest unit — one or more containers.",
        "Deployment":   "Manages pod replicas, rolling updates, rollbacks.",
        "Service":      "Stable network endpoint for pods.",
        "ConfigMap":    "Non-sensitive config as key-value.",
        "Secret":       "Sensitive config — use external secrets manager.",
        "Ingress":      "HTTP routing rules — path/host based.",
        "HPA":          "Horizontal Pod Autoscaler — scale on metrics.",
        "NetworkPolicy":"Pod-to-pod firewall rules.",
        "PVC":          "Persistent Volume Claim — persistent storage.",
    },
    "Git_Commit_Rules": [
        "Meaningful messages: 'fix: null check in user auth' not 'fix bug'.",
        "Use conventional commits: feat/fix/docs/style/refactor/test/chore",
        "Never commit secrets, passwords, or API keys.",
        "Commit early and often — small logical units.",
        "Review with git diff HEAD before pushing.",
    ]
}

# ═══════════════════════════════════════════════════
#  SECTION 9 — PERFORMANCE
# ═══════════════════════════════════════════════════

PERFORMANCE = {
    "General": [
        "Measure before optimising — profile first.",
        "Optimise algorithms first — O(n log n) beats micro-opts.",
        "Cache expensive computations — memoisation, Redis, CDN.",
        "Reduce I/O — batch queries, use connection pools.",
        "Use appropriate data structures.",
        "Parallelise where possible — async for I/O, multiprocessing for CPU.",
    ],
    "Python": [
        "Use list comprehensions over for loops.",
        "Use generators for large sequences — saves memory.",
        "Use numpy for numerical computation — vectorised.",
        "Use asyncio for I/O-bound, multiprocessing for CPU-bound.",
        "Profile with cProfile, line_profiler, memory_profiler.",
    ],
    "Web": [
        "Serve static assets from CDN.",
        "Enable gzip/brotli compression.",
        "Use HTTP/2 or HTTP/3.",
        "Lazy-load images and non-critical JS.",
        "Use browser caching headers (Cache-Control, ETag).",
        "Reduce TTFB — time to first byte.",
    ]
}

# ═══════════════════════════════════════════════════
#  SECTION 10 — SECURITY SCANNER
# ═══════════════════════════════════════════════════

INSECURE_PATTERNS = [
    (r"eval\s*\(",                        "HIGH",   "eval() executes arbitrary code."),
    (r"exec\s*\(",                        "HIGH",   "exec() executes arbitrary code."),
    (r"pickle\.loads?\s*\(",              "HIGH",   "pickle.load() on untrusted data executes code."),
    (r"shell\s*=\s*True",                 "HIGH",   "shell=True enables command injection."),
    (r"os\.system\s*\(",                  "MEDIUM", "os.system() vulnerable to command injection."),
    (r"yaml\.load\s*\(",                  "HIGH",   "yaml.load() unsafe — use yaml.safe_load()."),
    (r"MD5|md5",                          "MEDIUM", "MD5 is broken — use SHA-256+."),
    (r"SHA1|sha1|SHA-1",                  "MEDIUM", "SHA-1 deprecated — use SHA-256+."),
    (r"\bDES\b",                          "HIGH",   "DES is broken — use AES-256."),
    (r"random\.",                         "LOW",    "random is not cryptographically secure — use secrets."),
    (r"password\s*=\s*['\"][^'\"]+['\"]", "HIGH",   "Hardcoded password."),
    (r"api_key\s*=\s*['\"][^'\"]+['\"]",  "HIGH",   "Hardcoded API key."),
    (r"secret\s*=\s*['\"][^'\"]+['\"]",   "HIGH",   "Hardcoded secret."),
    (r"token\s*=\s*['\"][^'\"]+['\"]",    "HIGH",   "Hardcoded token."),
    (r"http://",                          "LOW",    "Plain HTTP — use HTTPS."),
    (r"verify\s*=\s*False",               "MEDIUM", "SSL verification disabled."),
    (r"open\([^)]+\+[^)]+\)",             "LOW",    "Dynamic file path — directory traversal risk."),
    (r"assert\s+",                        "LOW",    "assert disabled in optimised Python. Use if/raise."),
    (r"except\s*:",                       "LOW",    "Bare except catches everything — be specific."),
    (r"print\s*\(",                       "LOW",    "print() in production — consider logging module."),
    (r"TODO|FIXME|HACK|XXX",             "LOW",    "Unresolved code comment."),
    (r"subprocess\.call\s*\(",            "MEDIUM", "subprocess.call — ensure no shell injection."),
    (r"request\.args\[",                  "MEDIUM", "Direct request arg use — validate before use."),
    (r"innerHTML\s*=",                    "HIGH",   "innerHTML with user data enables XSS."),
    (r"document\.write\s*\(",             "HIGH",   "document.write with user data enables XSS."),
]

def security_scan(code: str) -> list:
    findings = []
    for pattern, severity, advice in INSECURE_PATTERNS:
        if re.search(pattern, code, re.IGNORECASE):
            hits = len(re.findall(pattern, code, re.IGNORECASE))
            findings.append({"severity": severity, "advice": advice, "hits": hits})
    return findings

def detect_language(code: str) -> str:
    code = code.strip()
    checks = [
        ("python",     r"\bdef \w+\(|import \w+|print\(|elif\b"),
        ("javascript", r"function\s+\w+\s*\(|const |let |var |=>|\bawait\b"),
        ("typescript", r"interface\s+\w+|:\s*\w+\s*[{;]|<\w+>"),
        ("cpp",        r"#include|int main\s*\(|std::"),
        ("java",       r"public class|System\.out\.println|import java\."),
        ("rust",       r"fn \w+\s*\(|let mut|println!"),
        ("go",         r"func \w+\s*\(|:=|fmt\.Print"),
        ("sql",        r"SELECT|INSERT|UPDATE|DELETE|CREATE TABLE"),
        ("html",       r"<html|<div|<script"),
        ("bash",       r"#!/bin/bash|#!/bin/sh|\becho\b"),
        ("php",        r"\$\w+\s*=|function\s+\w+\s*\(|\becho\b"),
    ]
    for lang, pattern in checks:
        if re.search(pattern, code, re.IGNORECASE):
            return lang
    return "unknown"

def explain_code(code: str) -> dict:
    result = {
        "language": detect_language(code),
        "line_count": len(code.splitlines()),
        "functions": [], "classes": [], "imports": [], "issues": []
    }
    if result["language"] == "python":
        try:
            tree = ast.parse(code)
            for node in ast.walk(tree):
                if isinstance(node, ast.FunctionDef):   result["functions"].append(node.name)
                elif isinstance(node, ast.ClassDef):    result["classes"].append(node.name)
                elif isinstance(node, ast.Import):      result["imports"] += [a.name for a in node.names]
                elif isinstance(node, ast.ImportFrom):  result["imports"].append(node.module or "?")
        except SyntaxError as e:
            result["issues"].append(f"Syntax error: {e}")
    result["summary"] = (f"{result['language'].upper()} — {result['line_count']} lines, "
                         f"{len(result['functions'])} function(s), {len(result['classes'])} class(es).")
    return result

def get_algorithm(name: str) -> dict:
    return ALGORITHMS.get(name.lower(), {"error": f"Not found. Available: {list(ALGORITHMS.keys())}"})

def get_language_tips(language: str) -> list:
    return LANGUAGE_REFERENCE.get(language.lower(), {}).get("best_practices", ["No tips found."])

# ── Main run function ─────────────────────────────
def run(query: str) -> str:
    import json
    q = query.lower()

    if "scan" in q or ("security" in q and "code" in q):
        m = re.search(r"```[\w]*\n?(.*?)```", query, re.DOTALL)
        if m:
            f = security_scan(m.group(1))
            return "\n".join(f"  [{x['severity']}] {x['advice']}" for x in f) if f else "No issues found."
        return "Paste code in triple backticks to scan."

    if "explain" in q or "what does" in q:
        m = re.search(r"```[\w]*\n?(.*?)```", query, re.DOTALL)
        if m:
            info = explain_code(m.group(1))
            return (f"{info['summary']}\nFunctions: {info['functions']}\n"
                    f"Classes: {info['classes']}\nImports: {info['imports']}")
        return "Paste code in triple backticks to explain."

    for name in ALGORITHMS:
        if name.replace("_", " ") in q or name in q:
            algo = ALGORITHMS[name]
            return f"{name}  [{algo.get('complexity','')}]\n{algo.get('python','No code example.')}"

    for cat, patterns in DESIGN_PATTERNS.items():
        if isinstance(patterns, dict):
            for pname, pdata in patterns.items():
                if pname.lower() in q:
                    if isinstance(pdata, dict):
                        code = pdata.get("python","")
                        return (f"{pname}: {pdata.get('intent','')}\n"
                                f"Use: {pdata.get('use','')}\n{code}").strip()

    for ds in DATA_STRUCTURES:
        if ds.lower().replace("_"," ") in q:
            return json.dumps(DATA_STRUCTURES[ds], indent=2)

    if "http" in q and ("status" in q or "code" in q):
        return "\n".join(f"  {k}: {v}" for k,v in API_DESIGN["HTTP_Status_Codes"].items())

    if "rest" in q or "api design" in q:
        return "\n".join(f"  • {t}" for t in API_DESIGN["REST_Principles"])

    if "docker" in q:
        return "\n".join(f"  • {t}" for t in DEVOPS["Docker_Best_Practices"])

    if "kubernetes" in q or "k8s" in q:
        return "\n".join(f"  {k}: {v}" for k,v in DEVOPS["Kubernetes_Concepts"].items())

    if "test" in q:
        return "\n".join(f"  • {t}" for t in TESTING["Principles"])

    if "database" in q or "sql" in q or "index" in q:
        return "\n".join(f"  • {t}" for t in DATABASE_KNOWLEDGE["Query_Optimisation"])

    for lang in LANGUAGE_REFERENCE:
        if lang in q and ("tip" in q or "practice" in q or "how" in q):
            return f"{lang.upper()} best practices:\n" + "\n".join(
                f"  • {t}" for t in LANGUAGE_REFERENCE[lang]["best_practices"])

    if "performance" in q or "optimise" in q or "optimize" in q:
        return "\n".join(f"  • {t}" for t in PERFORMANCE["General"])

    return ("Coding assistant ready. Try:\n"
            "  • scan code: ```...```\n"
            "  • explain code: ```...```\n"
            "  • 'dijkstra algorithm'\n"
            "  • 'Singleton pattern'\n"
            "  • 'hash table data structure'\n"
            "  • 'python best practices'\n"
            "  • 'REST API design'\n"
            "  • 'HTTP status codes'\n"
            "  • 'docker best practices'\n"
            "  • 'database query optimisation'")


if __name__ == "__main__":
    print("Languages:", list(LANGUAGE_REFERENCE.keys()))
    print("Algorithms:", list(ALGORITHMS.keys()))
    sample = 'password = "admin123"\nimport pickle\ndata = pickle.loads(x)\nos.system("ping " + h)'
    print("\nScan:")
    for f in security_scan(sample):
        print(f"  [{f['severity']}] {f['advice']}")

# ═══════════════════════════════════════════════════
#  SECTION 11 — CONCURRENCY & ASYNC PATTERNS
# ═══════════════════════════════════════════════════

CONCURRENCY = {
    "Concepts": {
        "Concurrency":   "Multiple tasks making progress — not necessarily simultaneously.",
        "Parallelism":   "Multiple tasks executing simultaneously on multiple cores.",
        "Thread":        "Lightweight unit of execution sharing process memory.",
        "Process":       "Independent execution unit with own memory space.",
        "Coroutine":     "Cooperative multitasking — yields control voluntarily.",
        "Event_Loop":    "Continuously checks and dispatches events/tasks.",
        "GIL":           "Python Global Interpreter Lock — only one thread runs Python at a time.",
    },
    "Python_Async": {
        "asyncio":     "Built-in async framework. Use for I/O-bound tasks.",
        "threading":   "For I/O-bound tasks. GIL limits CPU parallelism.",
        "multiprocessing": "For CPU-bound tasks. True parallelism — bypasses GIL.",
        "concurrent.futures": "High-level API for both threads and processes.",
        "example_async": """
import asyncio

async def fetch(url: str) -> str:
    await asyncio.sleep(1)   # simulate I/O
    return f"data from {url}"

async def main():
    urls  = ["https://a.com", "https://b.com", "https://c.com"]
    tasks = [fetch(url) for url in urls]
    results = await asyncio.gather(*tasks)
    return results

asyncio.run(main())
""",
        "example_thread": """
from concurrent.futures import ThreadPoolExecutor

def download(url): return f"downloaded {url}"

with ThreadPoolExecutor(max_workers=5) as pool:
    results = list(pool.map(download, urls))
""",
        "example_process": """
from concurrent.futures import ProcessPoolExecutor

def cpu_task(n): return sum(i*i for i in range(n))

with ProcessPoolExecutor() as pool:
    results = list(pool.map(cpu_task, [10**6]*4))
"""
    },
    "Race_Conditions": {
        "definition": "Two threads read/modify shared state — result depends on timing.",
        "solution":   "Use locks (threading.Lock), queues, or immutable data.",
        "example": """
import threading
lock   = threading.Lock()
counter = 0

def safe_increment():
    global counter
    with lock:
        counter += 1
"""
    },
    "Deadlock_Prevention": [
        "Always acquire locks in the same order.",
        "Use timeouts on lock acquisition.",
        "Prefer message passing over shared state.",
        "Use asyncio instead of threads when possible.",
        "Use threading.RLock for re-entrant locking.",
    ]
}

# ═══════════════════════════════════════════════════
#  SECTION 12 — FUNCTIONAL PROGRAMMING
# ═══════════════════════════════════════════════════

FUNCTIONAL_PROGRAMMING = {
    "Core_Concepts": {
        "Pure_Functions":     "Same input always gives same output. No side effects.",
        "Immutability":       "Data never changed after creation — new copies created.",
        "First_Class_Fn":     "Functions are values — pass, return, store like any data.",
        "Higher_Order_Fn":    "Functions that take or return other functions.",
        "Composition":        "Combine small functions into larger ones: f(g(x)).",
        "Currying":           "Transform f(a,b) into f(a)(b) — partial application.",
        "Monads":             "Design pattern for chaining operations with context (Option, Result, IO).",
        "Referential_Transparency": "Expression can be replaced by its value without changing behaviour.",
    },
    "Python_FP_Tools": {
        "map":      "Apply function to every item: list(map(str, [1,2,3]))",
        "filter":   "Keep items matching predicate: list(filter(bool, items))",
        "reduce":   "Fold list to single value: reduce(lambda a,b: a+b, [1,2,3])",
        "lambda":   "Anonymous function: square = lambda x: x**2",
        "partial":  "from functools import partial; add5 = partial(add, 5)",
        "compose":  "from functools import reduce; compose = lambda *fns: reduce(lambda f,g: lambda x: f(g(x)), fns)",
        "lru_cache":"@functools.lru_cache(maxsize=None) — memoises pure functions",
    },
    "Benefits": [
        "Easier to test — pure functions have no hidden state.",
        "Easier to parallelise — no shared mutable state.",
        "Easier to reason about — predictable behaviour.",
        "Composable — small functions combined into complex behaviour.",
    ]
}

# ═══════════════════════════════════════════════════
#  SECTION 13 — REGULAR EXPRESSIONS REFERENCE
# ═══════════════════════════════════════════════════

REGEX_REFERENCE = {
    "Basics": {
        ".":    "Any character except newline.",
        "^":    "Start of string (or line in MULTILINE).",
        "$":    "End of string (or line in MULTILINE).",
        "*":    "Zero or more of preceding.",
        "+":    "One or more of preceding.",
        "?":    "Zero or one of preceding (also makes quantifiers lazy).",
        "{n}":  "Exactly n repetitions.",
        "{n,m}":"Between n and m repetitions.",
        "\\d":  "Digit [0-9].",
        "\\w":  "Word character [a-zA-Z0-9_].",
        "\\s":  "Whitespace [ \\t\\n\\r\\f\\v].",
        "\\b":  "Word boundary.",
        "[abc]":"Character class — a, b, or c.",
        "[^abc]":"Negated class — not a, b, or c.",
        "(abc)":"Capturing group.",
        "(?:abc)":"Non-capturing group.",
        "(?=abc)":"Lookahead — followed by abc.",
        "(?!abc)":"Negative lookahead.",
        "(?<=abc)":"Lookbehind — preceded by abc.",
        "a|b":  "Alternation — a or b.",
    },
    "Common_Patterns": {
        "email":       r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}",
        "ipv4":        r"\b(?:\d{1,3}\.){3}\d{1,3}\b",
        "ipv6":        r"([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}",
        "url":         r"https?://[^\s/$.?#].[^\s]*",
        "date_iso":    r"\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])",
        "phone_intl":  r"\+?[\d\s\-\(\)]{7,15}",
        "credit_card": r"\b(?:\d[ -]?){13,16}\b",
        "hex_color":   r"#(?:[0-9a-fA-F]{3}){1,2}\b",
        "jwt":         r"[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]*",
        "uuid":        r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}",
        "semver":      r"\d+\.\d+\.\d+(?:-[a-zA-Z0-9.]+)?(?:\+[a-zA-Z0-9.]+)?",
        "slug":        r"[a-z0-9]+(?:-[a-z0-9]+)*",
        "mac_address": r"([0-9A-Fa-f]{2}[:\-]){5}[0-9A-Fa-f]{2}",
    },
    "Python_Usage": """
import re

# Search, match, findall
re.search(r"pattern", text)      # first match anywhere
re.match(r"pattern", text)       # match at start only
re.findall(r"pattern", text)     # all matches as list
re.finditer(r"pattern", text)    # all matches as iterator

# Groups
m = re.search(r"(\\w+)@(\\w+\\.\\w+)", "user@example.com")
m.group(0)   # full match: user@example.com
m.group(1)   # first group: user
m.group(2)   # second group: example.com

# Named groups
m = re.search(r"(?P<user>\\w+)@(?P<domain>[\\w.]+)", email)
m.groupdict()  # {'user': '...', 'domain': '...'}

# Replace
re.sub(r"\\s+", " ", text)           # collapse whitespace
re.sub(r"(\\d{4})", r"****", ssn)    # redact

# Compile for reuse
pattern = re.compile(r"\\d+", re.IGNORECASE | re.MULTILINE)
"""
}

# ═══════════════════════════════════════════════════
#  SECTION 14 — SYSTEM DESIGN KNOWLEDGE
# ═══════════════════════════════════════════════════

SYSTEM_DESIGN = {
    "Scalability_Concepts": {
        "Vertical_Scaling":   "Add more CPU/RAM to existing server. Simple but limited.",
        "Horizontal_Scaling": "Add more servers. Requires stateless design.",
        "Load_Balancer":      "Distribute requests across servers. Round-robin, least-connections, IP-hash.",
        "CDN":                "Cache static content geographically close to users.",
        "Caching":            "Store expensive computations — Redis, Memcached, in-process.",
        "Sharding":           "Partition database by key — horizontal split.",
        "Replication":        "Copy data to multiple nodes — read replicas, failover.",
        "Partitioning":       "Divide data logically — by date, region, tenant.",
    },
    "CAP_Theorem": {
        "Consistency":    "All nodes see the same data at the same time.",
        "Availability":   "Every request gets a response.",
        "Partition_Tolerance": "System works despite network partitions.",
        "rule":           "Distributed systems can guarantee at most 2 of 3.",
        "CP_systems":     "HBase, MongoDB (strong consistency, may be unavailable).",
        "AP_systems":     "Cassandra, CouchDB (always available, eventual consistency).",
        "CA_systems":     "Traditional SQL databases — not partition tolerant.",
    },
    "Messaging_Patterns": {
        "Pub_Sub":         "Publisher sends to topic, subscribers receive — decoupled.",
        "Message_Queue":   "Producer puts message in queue, single consumer processes.",
        "Event_Streaming": "Kafka — durable, replayable, ordered event log.",
        "Request_Reply":   "Synchronous — caller waits for response.",
        "Fire_and_Forget": "Asynchronous — caller doesn't wait.",
        "Dead_Letter_Queue":"Failed messages routed here for inspection/retry.",
        "Saga_Pattern":    "Distributed transaction via sequence of local transactions + compensations.",
    },
    "API_Gateway_Features": [
        "Authentication and authorisation.",
        "Rate limiting and throttling.",
        "SSL termination.",
        "Request routing and load balancing.",
        "Response caching.",
        "Request/response transformation.",
        "Logging, monitoring, and tracing.",
        "Circuit breaking.",
    ],
    "Common_Interview_Problems": {
        "URL_Shortener":      "Hash + redirect. KV store. Handle collisions. Analytics.",
        "Rate_Limiter":       "Token bucket or sliding window. Redis INCR + TTL.",
        "Chat_System":        "WebSockets. Message fan-out. Presence indicators. Message storage.",
        "News_Feed":          "Fan-out on write vs read. Ranking algorithm. Pagination.",
        "Search_Autocomplete":"Trie or prefix index. Cache top queries. Ranking by frequency.",
        "File_Storage":       "Chunking. Deduplication. Metadata DB + object store.",
        "Distributed_Lock":   "Redis SET NX EX. Redlock algorithm for distributed.",
        "Job_Scheduler":      "Priority queue. Worker pool. Retry with backoff. Idempotency.",
    }
}

# ═══════════════════════════════════════════════════
#  SECTION 15 — CODE COMPLEXITY ANALYSIS
# ═══════════════════════════════════════════════════

def cyclomatic_complexity(code: str) -> dict:
    """
    Estimate cyclomatic complexity of Python code.
    Complexity = number of decision points + 1.
    1-10: Simple. 11-20: Moderate. 21+: Complex, refactor.
    """
    decision_keywords = [
        r'\bif\b', r'\belif\b', r'\belse\b', r'\bfor\b',
        r'\bwhile\b', r'\band\b', r'\bor\b', r'\bexcept\b',
        r'\bcase\b', r'\bwith\b', r'\bassert\b',
    ]
    count = 1
    for kw in decision_keywords:
        count += len(re.findall(kw, code))

    rating = (
        "Simple — easy to test."       if count <= 10 else
        "Moderate — consider splitting." if count <= 20 else
        "Complex — refactor recommended." if count <= 30 else
        "Very Complex — high bug risk."
    )
    return {
        "cyclomatic_complexity": count,
        "rating":   rating,
        "functions": len(re.findall(r'\bdef \w+\(', code)),
        "classes":   len(re.findall(r'\bclass \w+', code)),
        "lines":     len(code.splitlines()),
        "blank_lines": sum(1 for l in code.splitlines() if not l.strip()),
        "comment_lines": sum(1 for l in code.splitlines() if l.strip().startswith('#')),
    }

def find_code_smells(code: str) -> list:
    """Detect common code quality issues."""
    smells = []
    lines  = code.splitlines()

    # Long lines
    long = [i+1 for i,l in enumerate(lines) if len(l) > 120]
    if long: smells.append({"smell":"Long lines (>120 chars)","lines":long[:5],"fix":"Break into shorter lines."})

    # Long functions (heuristic)
    fn_starts = [i for i,l in enumerate(lines) if re.match(r'\s*def ', l)]
    for start in fn_starts:
        end = start + 1
        while end < len(lines) and (not lines[end].strip() or lines[end].startswith(' ') or lines[end].startswith('\t')):
            end += 1
        if end - start > 50:
            smells.append({"smell":f"Long function at line {start+1} ({end-start} lines)","fix":"Split into smaller functions."})

    # Too many parameters
    for m in re.finditer(r'def \w+\(([^)]*)\)', code):
        params = [p.strip() for p in m.group(1).split(',') if p.strip() and p.strip() != 'self']
        if len(params) > 5:
            smells.append({"smell":f"Too many parameters ({len(params)}) in '{m.group()[:40]}'","fix":"Use a config object or dataclass."})

    # Magic numbers
    magic = re.findall(r'\b(?<!\.)(?!0\b|1\b|2\b)\d{2,}\b(?!\s*[:\]])', code)
    if magic[:3]:
        smells.append({"smell":"Magic numbers","examples":magic[:3],"fix":"Replace with named constants."})

    # Nested ifs (deep nesting)
    max_indent = max((len(l) - len(l.lstrip()) for l in lines if l.strip()), default=0)
    if max_indent > 20:
        smells.append({"smell":f"Deep nesting (indent {max_indent} spaces)","fix":"Extract functions or use early returns."})

    # Duplicate import
    imports = re.findall(r'^import (\w+)|^from (\w+)', code, re.MULTILINE)
    flat    = [a or b for a,b in imports]
    seen, dupes = set(), set()
    for i in flat:
        if i in seen: dupes.add(i)
        seen.add(i)
    if dupes:
        smells.append({"smell":f"Duplicate imports: {dupes}","fix":"Remove duplicate import statements."})

    return smells

