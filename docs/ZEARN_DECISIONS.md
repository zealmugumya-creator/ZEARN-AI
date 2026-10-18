# ZEARN engineering decisions

This file records current durable decisions, not every historical implementation detail. See [runtime decision](architecture/PROJECT_RUNTIME_DECISION.md), [workspace architecture](architecture/WORKSPACE_ARCHITECTURE.md), [research map](ZEARN_RESEARCH_IMPLEMENTATION_MAP.md), and [roadmap](../ZEARN_VIBE_ENGINEERING_ROADMAP.md) for rationale and design detail.

Updated: 2026-10-18.

| Decision | Rationale / boundary | Status |
|---|---|---|
| Preserve ZEARN's existing workflow and add adapters only for measured gaps. | Avoid multiplying orchestration frameworks/providers without evidence. | Active |
| Generated code runs only in explicitly opted-in isolated runtimes; static iframe preview is not a server/runtime sandbox. | Protect host secrets and avoid executing generated shell in Express. | Active; live provider run unverified |
| E2B/Daytona remain disabled unless operator configuration and per-run opt-in satisfy safety gates. | Provider costs and source transfer must be visible and intentional. | Active |
| Local model gateway must remain authenticated and bound to loopback Ollama; never expose raw Ollama publicly. | Minimize attack surface and keep gateway credentials out of source/chat. | Implemented and mock-tested; remote connectivity is not configured |
| Cloudflare Tunnel provisioning is deferred at the owner's direction. | Avoid persistent DNS/access changes while alternatives are explored. | Deferred |
| Curiosity may store only bounded, sourced and deduplicated evidence; evidence is not instructions and is not model training. | Preserve attribution and resist prompt injection or unsupported claims. | Active |
| Deployment status needs provider-confirmed source revision and health evidence. | A healthy endpoint alone does not prove which commit is running. | Active; current deployed SHA unknown |
| Production deploy, spending, access-control changes and destructive operations require explicit owner approval. | Keep consequential external actions governed. | Active |
