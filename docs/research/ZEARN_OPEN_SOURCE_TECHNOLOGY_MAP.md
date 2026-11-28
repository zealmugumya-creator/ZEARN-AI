# ZEARN Open-Source Technology Map and Acquisition Plan

**Review date:** 2026-11-21
**Scope:** Node.js/Express, PostgreSQL, static HTML client, project execution adapters and local Ollama gateway.
**Status:** Phase 0 source review; no third-party runtime framework is adopted. Activity, releases and license references were checked against upstream GitHub pages on the review date. Recheck exact revisions, nested licenses and dependencies before production use.

## Executive decision

ZEARN already has custom implementations of its main control-plane capabilities. The immediate gap is measured quality and safe, resumable, cross-instance operation, not a lack of frameworks. Keep the current Express control plane and project-run coordinator. Benchmark external components behind narrow contracts. Avoid a second executive orchestrator, a second memory/knowledge store, and a wholesale replacement of the coding workflow.

## A. Existing ZEARN architecture and maturity

| Area | Existing foundation in this checkout | Assessment |
|---|---|---|
| Server and state | Node 20, Express, shared PostgreSQL pool, idempotent startup schema creation | Real; inspect migration and recovery behavior before broadening |
| Model access | Provider adapters/router, diagnostics, authenticated local Ollama gateway | Real; quality and availability need live evidence |
| Agents/workflows | orchestrator.js, agentRouter.js, taskRouter.js, projectRunStore.js, lease recovery and pause/cancel/resume | Custom coordinator and persistent workflow already exist; benchmark instead of replacing |
| Project coding | projectBuilder.js, criteria extraction, validation/repair, artifact packaging, source routes | Custom generation path; no full terminal coding agent by default |
| Execution | Static preview and opt-in E2B/Daytona runtime adapters and checks | Isolation direction exists; live execution acceptance remains opt-in and budgeted |
| Memory and RAG | Postgres memory, consent, conversation history, retrieval/reranking, knowledge facts and held-out fixtures | Substantial custom path; retrieval coverage and memory isolation remain priorities |
| Repository intelligence | File ingestion/inspection, archive parsing, source routes, JS text checks | No semantic multi-language project index or symbol graph found in reviewed paths |
| Tools | Custom MCP gateway, registry, grants, approval and audit concepts | Benchmark protocol conformance and tool security |
| Evaluation | Node suite, retrieval fixtures, vision evaluator, browser acceptance tests | Strong custom test surface; add stable fixtures and provider comparisons |
| Browser automation | Browser acceptance and project preview | Playwright is direct fit for owned-app tests; no general browser agent found |
| Sensory | Vision routes/benchmarks and browser voice/gesture | Prototype/provider adapters; no measured need for another framework |
| Simulation | Seeded marketplace Monte Carlo model and owner-scoped saved runs underway | Narrow illustrative model; not validated against real data |

This is a checkout source inspection, not a production deployment audit. “Not found” does not prove absence outside reviewed paths.

## B. Capability-to-technology matrix

| Capability | Existing ZEARN foundation | Candidates; source-level notes | Recommendation | Priority / effort |
|---|---|---|---|---|
| Agent orchestration | Custom Node coordinator and persistent project-run lifecycle | [LangGraph](https://github.com/langchain-ai/langgraph): MIT, active 1.x with upstream LTS policy. [Mastra](https://github.com/mastra-ai/mastra): TypeScript, mostly Apache-2.0; directories named ee are separately enterprise-licensed. [AutoGen](https://github.com/microsoft/autogen): official repository is archived. | Benchmark persistence, resume/fencing, approvals and tenant scopes on one ZEARN task. Keep one executive coordinator. No AutoGen adoption. | High / M benchmark |
| Coding agents | Project builder, validation/repair, artifacts and isolated runtime gates | [OpenHands](https://github.com/All-Hands-AI/OpenHands): MIT metadata, large Python/container stack. [SWE-agent](https://github.com/SWE-agent/SWE-agent): issue-solving agent. [Aider](https://github.com/Aider-AI/aider): terminal pair-programming. [OpenCode](https://github.com/anomalyco/opencode): MIT. [Cline](https://github.com/cline/cline): Apache-2.0 per ACP registry. | Extract workflows and acceptance patterns, not a competing product. Prototype repository exploration and patch/test loops inside existing sandbox boundary. | High / M benchmark, L integration |
| Knowledge/memory | Postgres memory, conversation history, evidence-backed retrieval | [Cognee](https://github.com/topoteretes/cognee): fast-moving Python graph/memory stack and broad dependencies. [Graphiti](https://github.com/getzep/graphiti): temporal graph, Python/Neo4j-oriented. [Hindsight](https://github.com/hindsight-ai/hindsight-ai): memory-service concept; verify exact license and deployment dependencies before staging. | Compare recall, contradiction/provenance, tenant deletion, write amplification and cost on ZEARN's frozen set. No parallel production store before a win. | High / M benchmark |
| Repository intelligence | Archive/file reading and source inspection | [Tree-sitter](https://github.com/tree-sitter/tree-sitter): MIT incremental parsers, active release stream. [SCIP](https://github.com/sourcegraph/scip) and [scip-typescript](https://github.com/sourcegraph/scip-typescript): symbol index format and TS/JS indexer; reviewed current indexer package requires Node >=22.23.4. LSP is a protocol ecosystem. | Prototype syntax-aware chunking/symbol extraction; compare SCIP cross-reference navigation. The current indexer cannot run as a direct dependency under ZEARN's Node 20 runtime. Keep indexing workspace-scoped and bounded. | High / M prototype |
| Evaluation/observability | Node tests, retrieval fixtures, provider traces and vision evaluator | [Promptfoo](https://github.com/promptfoo/promptfoo): MIT, active releases; reviewed root package requires Node >=22.22.0. [DeepEval](https://github.com/confident-ai/deepeval): Apache-2.0 Python SDK. [Ragas](https://github.com/vibrantlabsai/ragas): Apache-2.0 Python evaluator. | Import/export fixture formats and CI reporting first; Node-major requirement prevents direct use in current Node 20 server. Do not run remote model judges by default. Deterministic checks stay authoritative. | High / S |
| Skills/procedures | Local skills/task prompts; no governed public import registry identified | [Agent Skills specification](https://agentskills.io/specification) defines portable SKILL.md directory. [MCP Skills extension](https://github.com/modelcontextprotocol/ext-skills) is an optional official transport. | Build review-before-enable registry with hashes, version/provenance, permissions, static scan and isolated tests. Never execute imported scripts automatically. | High / M |
| MCP/tools | ZEARN gateway, user-scoped integrations | [Official TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk): active 2.x, Skills extension present; some extension API experimental. External servers require individual review. | Conformance-test current gateway; benchmark an adapter to official SDK. ZEARN keeps owner identity, grants, approvals and audit. | High / M |
| Browser/computer use | Browser acceptance and previews | [Playwright](https://github.com/microsoft/playwright): Apache-2.0 and maintained browser automation. Agents add planning/policy risk. | Use for deterministic owned-app tests; only expose approved isolated browser tools for an actual product use case. | Medium / S |
| Voice/speech | Browser speech/voice and existing sensory adapters | [Whisper](https://github.com/openai/whisper): MIT, PyTorch dependency. [whisper.cpp](https://github.com/ggml-org/whisper.cpp): MIT CPU/GPU inference. [Bark](https://github.com/suno-ai/bark): MIT, generative audio with high variance and substantial memory need. | Benchmark transcription latency/quality including Uganda accents. Defer Bark absent a concrete need. | Medium / M |
| Model serving/adaptation | Hosted APIs and local Ollama gateway; no training framework in runtime | [Ollama](https://github.com/ollama/ollama): MIT and matches local path. [llama.cpp](https://github.com/ggml-org/llama.cpp): MIT. [vLLM](https://github.com/vllm-project/vllm): Apache-2.0, accelerator-oriented stack. Transformers/PEFT/TRL/Unsloth are later training options. | Keep Ollama on current PC. Benchmark llama.cpp only for a measured gap. vLLM/fine-tuning need a hardware and spend plan beyond current 16 GB PC. | Medium / S adapters; low training |
| Simulation/robotics | Seeded marketplace model in progress; MicroDuck reuse audit exists | [MicroDuck](https://github.com/pollen-robotics/microduck): active Rust robot with MuJoCo simulator and separate PPO policy repo. [FlyWire tools](https://github.com/flyconnectome/flywire-tools) are scientific data tooling. [NeuroMechFly](https://github.com/NeLy-EPFL/NeuroMechFly) and [FlyBody](https://github.com/NeLy-EPFL/FlyBody) are specialized science/biomechanics. | Reuse service-contract, reproducibility and simulator-validation ideas only. Keep robotics research behind core software work. | Later / M research |

## C. Shortlist and isolated acquisition workspace

Initial source review set:

1. modelcontextprotocol/typescript-sdk — compare official transport/schema/tests with ZEARN gateway.
2. tree-sitter/tree-sitter — evaluate syntax parsing for TS/JS indexing.
3. sourcegraph/scip-typescript — inspect symbol indexing and navigation.
4. promptfoo/promptfoo — inspect evaluation fixture format without remote model providers.
5. langchain-ai/langgraph — review persistence and interrupt semantics; defer dependency decision.

Pristine shallow, blob-filtered checkouts for the five shortlist candidates have been staged under [.research/upstream](../../.research/upstream) with selected source, package metadata and license paths materialized. This directory is Git-ignored and is not part of app builds, deploy artifacts, dependencies or source packages. The exact source URLs, fetched commits, license observations, paths and limitations are recorded in [the acquisition manifest](ZEARN_UPSTREAM_RESEARCH_MANIFEST.json). Static inspection only: no repository code, install hooks, scripts, containers or binaries were run. Filtered checkouts do not include every upstream dependency, submodule, model or asset.

The acquisition workflow is repeatable with `cd server && npm run research:acquire -- --list`, then `npm run research:acquire -- --dry-run owner__repo` to inspect the exact commands. Running `npm run research:acquire -- owner__repo` stages only a manifest-listed canonical GitHub URL at its pinned commit, with manifest-listed sparse paths, under `.research/upstream`. It refuses to overwrite a different existing checkout and never installs or runs upstream code. Extend the reviewed manifest before acquiring a new repository.

The production page copier now preserves every differing existing client HTML page until it is reconciled with its server counterpart. Service-worker build IDs are derived from the source assets, so rerunning a build on the same inputs is reproducible. These guards prevent the previous content-loss warnings and endless build-stamp diffs; they do not replace the full production test and deployment gates.

### Reject or defer

- Do not adopt Microsoft AutoGen as a new dependency; upstream is archived.
- Do not add LangGraph, Mastra or another graph runner beside ZEARN coordinator without benchmark evidence. Mastra ee paths have separate terms.
- Do not install Cognee, Graphiti or Hindsight as another live knowledge store before a tenant-aware frozen-set comparison and deletion/retention audit.
- Do not trust imported MCP servers or skill scripts. Repository popularity is not a security signal.
- Do not move current PC inference to vLLM without accelerator resources and an approved cost plan.
- Do not copy MicroDuck code, weights or robot assets as general AI capability; the previous reuse audit found task-specific boundaries.

## D. Reusable integration contract

Each adapter declares capability ID; upstream project and pinned version/commit; license/attribution; input/output schema; permissions/scopes; resource limits; health evidence timestamp; tests; redacted observability; fallback; disable/rollback. Upstream code never decides ZEARN owner identity, data retention, tool approval or project scope.

## E. Acquisition and acceptance checklist

Verify canonical organization/repository; inspect README, security policy, license including nested code/assets/model weights, release and commit; review install hooks/transitive dependencies; scan licenses and vulnerabilities; pin commit; test in disposable no-secret environment; benchmark on frozen ZEARN fixtures; document egress, hardware, CPU/RAM/disk/time, isolation and rollback. A star count or successful installation proves neither safety nor suitability.

## F. Roadmap, cost and first milestone

| Phase | Deliverable | Effort/resources | Exit condition |
|---|---|---|---|
| 0 | This architecture/candidate map and shortlist | Complete initial source review; no compute cost | Benchmark questions explicit; no unreviewed runtime code |
| 1 | Benchmark adapters for MCP SDK, Tree-sitter/SCIP, Promptfoo, orchestration and memory candidates | M–L; developer time, isolated disk, no hosted calls by default | Frozen tasks and quality/latency/resource figures; adopt/adapt/reject decision |
| 2 | First winning low-risk adapter (likely Tree-sitter or fixture export) | M; add dependency only after review | Feature gate, pinned version, regression tests, provenance, rollback |
| 3 | Improve current project builder with sandboxed repository edit/test loop | L; sandbox minutes, explicit per-run cap | Persisted acceptance and failure evidence |
| 4 | Reviewed skills catalog and MCP integrations | L; isolated scanners/test runtime | Import never executes; versions and permissions reviewed |
| 5 | Optional graph memory, multimodal runtime or cloud serving | L–XL; may need paid GPU/cloud | Measured win and approved resource/data-transfer budget |

**First recommended milestone:** benchmark the official MCP SDK and Tree-sitter in disposable no-secret harnesses. Compare protocol/schema conformance and repository symbol/requirement coverage using ZEARN fixtures. Add neither to runtime until a benchmark shows a gap closed and dependency/license/security review passes.

## G. Primary upstream sources checked

- LangGraph [releases](https://github.com/langchain-ai/langgraph/releases), [package/license metadata](https://github.com/langchain-ai/langgraph/blob/main/libs/langgraph/pyproject.toml), [release policy](https://docs.langchain.com/oss/python/release-policy).
- Mastra [license map](https://github.com/mastra-ai/mastra/blob/main/LICENSE.md), [EE license](https://github.com/mastra-ai/mastra/blob/main/ee/LICENSE); Microsoft [AutoGen archived repository](https://github.com/microsoft/autogen).
- [OpenHands source manifest](https://github.com/All-Hands-AI/OpenHands/blob/main/pyproject.toml); [SWE-agent](https://github.com/SWE-agent/SWE-agent); [Aider](https://github.com/Aider-AI/aider); [OpenCode](https://github.com/anomalyco/opencode); Cline [ACP registry](https://github.com/agentclientprotocol/registry/blob/main/cline/agent.json).
- [Cognee releases](https://github.com/topoteretes/cognee/releases); [Graphiti releases](https://github.com/getzep/graphiti/releases); [Hindsight](https://github.com/hindsight-ai/hindsight-ai).
- Tree-sitter [releases](https://github.com/tree-sitter/tree-sitter/releases) and [license](https://github.com/tree-sitter/tree-sitter/blob/master/LICENSE); [SCIP](https://github.com/sourcegraph/scip); [scip-typescript](https://github.com/sourcegraph/scip-typescript).
- Promptfoo [releases](https://github.com/promptfoo/promptfoo/releases) and [repository/license](https://github.com/promptfoo/promptfoo); DeepEval [license](https://github.com/confident-ai/deepeval/blob/main/LICENSE.md); [Ragas](https://github.com/vibrantlabsai/ragas).
- [Agent Skills specification](https://agentskills.io/specification); [MCP Skills specification](https://github.com/modelcontextprotocol/ext-skills); [official TypeScript SDK releases](https://github.com/modelcontextprotocol/typescript-sdk/releases).
- Playwright [releases](https://github.com/microsoft/playwright/releases) and [license](https://github.com/microsoft/playwright/blob/main/LICENSE).
- Whisper [license/dependencies](https://github.com/openai/whisper/blob/main/pyproject.toml); whisper.cpp [releases](https://github.com/ggml-org/whisper.cpp/releases); Bark [README/resources](https://github.com/suno-ai/bark).
- [Ollama](https://github.com/ollama/ollama); llama.cpp [MIT license](https://github.com/ggml-org/llama.cpp/blob/master/LICENSE); vLLM [license](https://github.com/vllm-project/vllm/blob/main/LICENSE) and [releases/requirements](https://github.com/vllm-project/vllm/releases).
- MicroDuck [architecture](https://github.com/pollen-robotics/microduck); [NeuroMechFly](https://github.com/NeLy-EPFL/NeuroMechFly); [FlyBody](https://github.com/NeLy-EPFL/FlyBody); [FlyWire tools](https://github.com/flyconnectome/flywire-tools).

This is an engineering shortlist, not exhaustive market research, a full security audit, legal advice or third-party endorsement. Recheck every claim at the exact candidate commit.
