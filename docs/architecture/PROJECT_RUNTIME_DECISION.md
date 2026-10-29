# Project Execution Runtime Decision

**Status:** multi-provider architecture authorized by the owner; no provider account, sandbox, or paid workload has been created.
**Date:** 2026-10-13

## Context

ZEARN currently generates bounded project files, validates some static syntax/metadata, stores ZIP artifacts, and can preview eligible dependency-free sites in a sandboxed browser iframe. It does not install project dependencies or execute generated shell commands. Project files and model output are untrusted input; executing them in the Express/Render process or mounting service secrets into a worker would cross the existing security boundary.

Render supports Docker-based service deployments and private services. That is useful for hosting a separate adapter, but does not by itself provide a per-project sandbox or justify giving generated code access to a shared host/container runtime. ZEARN's backend should remain the control plane; build execution belongs in a separate, short-lived runtime with an API boundary.

## Review of user-supplied source archives

The five supplied ZIP files are source trees, not preconfigured production services. Their top-level license files identify:

| Archive | Top-level code license | Relevant role | Not a substitute for |
|---|---|---|---|
| `OpenHands-main.zip` | MIT | Agent framework/runtime implementation; current docs describe an agent-server sandbox and Docker-based local execution. | A managed, tenant-isolated runtime reachable from ZEARN on Render. Local Docker operation needs an independently secured host. |
| `opencode-dev.zip` | MIT | Coding-agent application/tooling. | A per-run isolation boundary or production runtime service. |
| `frigate-dev.zip` | MIT | NVR and local camera/object-detection system. | General code execution; keep as a separate future Vision/IP-camera evaluation. |
| `transformers-main.zip` | Apache-2.0 | Model/inference library. | A hosted sandbox. Individual model weights, datasets, and add-on packages may have separate terms. |
| `ollama-main.zip` | MIT | Local model server/runtime. | A remote project build sandbox; model licenses remain model-specific. |

These are top-level repository licenses only. Before distributing modified code, preserve notices and inspect nested directories, bundled assets, dependencies, model cards, and model/dataset terms. No source archive was extracted into the application by this decision.

## Candidates

### Daytona managed VM

Daytona documents Linux VM sandboxes with dedicated resources, lifecycle controls, and Docker support inside a VM. Its API can be called from ZEARN while the project executes outside the Render web process. The sandbox should use an ephemeral Linux VM class, explicit TTL, strict resource limits, and a restricted egress policy; the default container class is not the recommended boundary for hostile code.

Current public billing documentation describes pay-as-you-go resource billing. The published homepage rates observed on 2026-10-13 were $0.0504 per vCPU-hour and $0.0162 per GiB-hour of RAM; disk is separately priced, with the first 5 GiB shown as free. A 1-vCPU/1-GiB active sandbox is therefore roughly $0.0666/hour before applicable disk/tax/plan details, or about $66.60 per 1,000 active hours. Actual billing and eligibility must be reconfirmed in the provider account before use. The documented tier table also indicates higher resource limits require a credit-card link and top-up; no such account action has been taken.

### E2B managed microVM

E2B documents a Firecracker microVM boundary per sandbox. Its current pricing page lists a free Hobby tier with a one-time $100 usage credit, sessions up to one hour, and 20 concurrent sandboxes; Pro is listed at $150/month plus usage. That is convenient for a bounded pilot, but code/files leave ZEARN's provider and any usage beyond credits can bill. E2B Embed is a different self-hosted product; its published setup requires a dedicated Linux x86-64 host with KVM and Docker, so it is not something to assume can run inside the existing Render Node service or the user's Windows desktop deployment.

### OpenHands local Docker runtime

OpenHands' current runtime docs describe its agent-server container and local Docker sandbox. The supplied archive has a top-level MIT license; do not infer that separately distributed Enterprise products or code share that license. Only components present in the archive with clear notices should be considered. Integrating the whole application would duplicate ZEARN's existing project workflow and still require an independently operated Docker host. It is not selected as ZEARN's production sandbox provider.

## Owner direction and routing policy

The owner selected support for all three options—Daytona, E2B, and a local isolated runner—so ZEARN can choose the suitable configured runtime per project. This does not mean fan-out: a project is sent to at most one selected provider. Provider keys, credentials, network connectivity, budget, and concurrency limits are not yet verified in Render; therefore no project code has been sent to any provider.

Routing policy for the first implementation slice:

- Ordinary untrusted Linux build: prefer E2B when configured; otherwise Daytona; local runner only as an explicitly isolated final option.
- Windows or nested-Docker requirement: prefer Daytona; fail closed if no compatible configured runtime is available.
- Local-only data policy: local runner only. Never fall back to a hosted provider.
- Explicit provider request: use that provider only; do not silently fail over.
- All execution stays disabled until the ZEARN feature flag, positive monthly budget, positive concurrency cap, and provider-specific credentials/configuration are present.

The authenticated `GET /api/project-runtime/status` endpoint reports configuration without exposing secrets. The composer displays live readiness and sends `executeChecks: true` only after the user checks an explicit control that warns generated source will be sent to Daytona and provider usage may be charged. The owner-scoped project build flow persists that preference across retries. Auto selection uses Daytona when the API key and reviewed snapshot are configured; E2B and local remain unimplemented and fail closed. The Daytona adapter creates a private `linux-vm`, requests `networkBlockAll`, enforces a 30-minute TTL and one-minute auto-delete, accepts bounded UTF-8 text files and a fixed command allowlist, limits output/time, and attempts immediate deletion. Active execution concurrency is capped per backend process. All provider tests are mocked; no live request or execution is verified. The declared monthly amount is not a ZEARN-enforced spend cap; provider account spending limits are separately required. The official SDK install failed on a local certificate error, so native fetch uses the documented REST/Toolbox APIs. Next code stages: implement/test E2B and a genuinely isolated local adapter, then verify one harmless disposable project, output and cleanup before enabling production use. A live proof can incur charges; see [Daytona billing](https://www.daytona.io/docs/billing) and [E2B pricing](https://e2b.dev/pricing).

## Required adapter contract and controls

1. Create one sandbox per owner-scoped project run; store only the provider's opaque sandbox ID and bounded status metadata in ZEARN.
2. Upload only the selected project files and explicit build instructions. Never mount the Render filesystem, database credentials, provider API keys, model API keys, or unrelated user files.
3. Execute only a bounded build/test plan with an allowlisted runtime profile; no arbitrary production deployment, privileged operations, or host command execution.
4. Enforce CPU, RAM, disk, wall-clock timeout, maximum output, file count/bytes, concurrency, retry budget, and automatic TTL cleanup outside the model.
5. Default egress to denied. If dependency downloads are needed, allow only configured package registries and block private, loopback, link-local, and cloud-metadata destinations. Do not pass user secrets into the sandbox.
6. Use signed, short-lived, owner-scoped preview ingress; never expose raw sandbox ports publicly. Return actual exit codes, bounded logs, test statuses, and limitations.
7. Add cancellation, cleanup-on-error, provider timeout/backoff, duplicate-request protection, spend caps, and audit events before enabling execution.
8. Keep the existing static iframe preview as a no-provider fallback. If no runtime credential is configured, report execution as unavailable rather than pretending a build/test ran.

## Remaining gate

Implement and test the provider adapters; keep live execution disabled by default. Before a live proof, configure the chosen provider credentials and limits directly in Render (never in chat), confirm the budget, and explicitly enable the feature. Then create one sandbox, transfer a harmless sample project, run explicit checks, collect actual output/exit status, and verify sandbox deletion. Do not report code execution as available until that proof passes.

## Official references

- [Render Docker deployments](https://render.com/docs/docker) and [Render private services](https://render.com/docs/private-services)
- [OpenHands current custom sandbox guide](https://docs.all-hands.dev/openhands/usage/advanced/custom-sandbox-guide) and [runtime architecture](https://github.com/OpenHands/docs/blob/main/openhands/usage/architecture/runtime.mdx)
- [Daytona TypeScript SDK](https://www.daytona.io/docs/en/typescript-sdk/), [sandbox lifecycle](https://www.daytona.io/docs/sandboxes), [file system](https://www.daytona.io/docs/en/typescript-sdk/file-system/), [process execution](https://www.daytona.io/docs/en/typescript-sdk/process/), and [billing](https://www.daytona.io/docs/billing)
- [E2B JavaScript SDK sandbox reference](https://e2b.dev/docs/sdk-reference/js-sdk/v2.6.2/sandbox), [security](https://changelog.e2b.dev/security), and [pricing](https://e2b.dev/pricing)

## Implementation update (2026-10-14)

The later implementation supersedes the earlier adapter roadmap above: both Daytona and E2B adapters now exist in ZEARN with private, short-lived sandboxes, blocked outbound networking, bounded text-file upload and approved commands, output/time limits, cleanup attempts, and process-level concurrency enforcement. Auto selection prefers E2B for ordinary Linux builds and Daytona for Windows/nested-Docker needs when credentials and reviewed template/snapshot are configured; explicit provider selection fails closed without fallback. The local runner remains only a guarded adapter contract and must be operated separately. All runtime tests are mocked; no live provider request, generated-project execution, or cleanup has been verified. A harmless disposable provider proof remains a release gate. Provider budget values configured in ZEARN are declarations, not hard spend caps; set spending limits with the provider before enabling a live run.
