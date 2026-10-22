# ZEARN engineering decisions

This file records current durable decisions, not every historical implementation detail. See [runtime decision](architecture/PROJECT_RUNTIME_DECISION.md), [workspace architecture](architecture/WORKSPACE_ARCHITECTURE.md), [research map](ZEARN_RESEARCH_IMPLEMENTATION_MAP.md), and [roadmap](../ZEARN_VIBE_ENGINEERING_ROADMAP.md) for rationale and design detail.

Updated: 2026-10-22. This checkpoint supersedes older conflicting runtime/deployment status below; keep older entries as historical notes.

## Provider diagnostics and privacy routing (2026-10-22)

- A provider key/model being configured is not evidence of service health. Status must remain `not-tested` until a bounded, provider-pinned inference succeeds; failures are categorized without exposing prompts, credentials, auth headers, or raw upstream errors.
- `AI_LOCAL_ONLY=true` is an explicit backend policy to prevent text/image data from falling through to hosted providers. A local-only request returns an actionable offline response when local inference is unavailable. Per-request `localOnly: true` is supported for internal callers.
- Gateway request timeout must abort upstream inference and return only sanitized errors. Test-only timeout injection is bounded to 1–180 seconds; production default remains 180 seconds.
- Current implementation and automated suites pass locally, but live Ollama inference and production/deployed behavior are unverified in this session. No production configuration or deployment changed.

## Current connectivity decision update (2026-10-18)

Use the owner's local Ollama as the preferred inference provider through a bearer-authenticated, rate-limited gateway bound to loopback, reached through explicitly approved Tailscale Funnel. Never expose the raw Ollama port. Funnel is publicly routable, so credentials must remain in masked Render settings and process environment, not source, chat, logs, or screenshots. Text inference is verified live; vision and gateway reboot/sleep resilience are not. Cloudflare remains deferred.

| Decision | Rationale / boundary | Status |
|---|---|---|
| Preserve ZEARN's existing workflow and add adapters only for measured gaps. | Avoid multiplying orchestration frameworks/providers without evidence. | Active |
| Generated code runs only in explicitly opted-in isolated runtimes; static iframe preview is not a server/runtime sandbox. | Protect host secrets and avoid executing generated shell in Express. | Active; live provider run unverified |
| E2B/Daytona remain disabled unless operator configuration and per-run opt-in satisfy safety gates. | Provider costs and source transfer must be visible and intentional. | Active |
| Local model gateway must remain authenticated and bound to loopback Ollama; never expose raw Ollama publicly. | Minimize attack surface and keep gateway credentials out of source/chat. | Implemented; fake-upstream tests and a real local ZEARN → gateway → Ollama text test passed. Public remote connectivity is not configured. |
| Cloudflare Tunnel provisioning is deferred at the owner's direction. | Avoid persistent DNS/access changes while alternatives are explored. | Deferred |
| The local Ollama bridge is verified only on the PC; remote Render access requires a separate approved protected ingress. | Render localhost cannot reach the PC; a public URL creates an external attack surface even when token-protected. | Tailscale Funnel is the candidate; user previously approved only after being shown setup. Not installed/configured/tested remotely yet. |
| Provider diagnostics may disclose variable names and configuration presence, never credential values. | Help the owner correct missing server configuration without leaking secrets or claiming key health. | Implemented locally; not deployed |
| Curiosity may store only bounded, sourced and deduplicated evidence; evidence is not instructions and is not model training. | Preserve attribution and resist prompt injection or unsupported claims. | Active |
| Deployment status needs provider-confirmed source revision and health evidence. | A healthy endpoint alone does not prove which commit is running. | Active; current deployed SHA unknown |
| Production deploy, spending, access-control changes and destructive operations require explicit owner approval. | Keep consequential external actions governed. | Active |
# Decision — MicroDuck reuse boundary (2026-10-22)

- **Decision:** reuse MicroDuck's engineering patterns (explicit sensor/model contracts, preflight artifact validation, simulator/fixture evaluation, versioning and provenance), not its robot-specific 50 Hz motor-control policy or task detector as ZEARN's general vision model.
- **Rationale:** the inspected README says the robot policies are trained separately with MuJoCo/PPO and exported to ONNX. The camera/detector code serves bounded robot-specific workloads. ZEARN needs scene understanding and web/app knowledge workflows, a different task contract.
- **License:** source ZIP declares Apache-2.0. No code, weights, data, or docs were copied; direct future reuse requires required attribution/license notices and changed-file notices.
- **Consequence:** prioritize a ZEARN-held-out vision evaluation and a reviewed, versioned skill-learning lifecycle. No online self-modifying production code or model weights.
