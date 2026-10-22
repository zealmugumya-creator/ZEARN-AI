# ZEARN-AI Target Architecture

**Purpose:** incremental target derived from the repository audit. This document is a recommendation, not a claim that these components already exist.

## Design goals

1. Every user-visible “ready” state is backed by a recent, scoped health test.
2. A user can distinguish generated, validated, built, tested, previewed, and deployed artifacts.
3. Untrusted generated code and external tools stay outside the control-plane trust boundary.
4. Memory and sensory data are consented, owner-scoped, inspectable, and deletable.
5. Local and hosted models share capability-aware contracts; failures are explicit and recoverable.
6. Learning adds traceable evidence to retrieval, not unreviewed model/code mutation.

## Proposed planes

```text
Web/mobile clients
  └─ typed API client + capability/status UI; no secrets in browser
       │
       ▼
Control plane (Express initially; split only when a real scaling need exists)
  ├─ Auth / tenant policy / consent / audit
  ├─ Conversation and project state machine (Postgres canonical state)
  ├─ Model gateway (capability discovery → policy routing → adapter → fallback)
  ├─ Agent coordinator (one task graph, delegated scoped workers, explicit approvals)
  ├─ Sensory broker (consent, source pairing, freshness, metadata, retention)
  └─ Artifact and evidence registry
       │
       ├─ Model plane: hosted API adapters OR outbound-authenticated local bridge
       ├─ Execution plane: disposable E2B/Daytona/local microVM per project run
       ├─ Tool plane: typed MCP adapters, per-user grants, approvals and audit
       └─ Data plane: Postgres + object storage + optional vector index
```

### Model gateway contract

Standardize each adapter on: `providerId`, supported task/capability set (text, vision, tools, JSON, streaming), supported model IDs, configuration presence, health evidence timestamp, call timeout, retry policy, error category and resolved model metadata. Keep configuration separate from health. No key material is returned to clients or stored in traces. Router chooses one primary and a bounded fallback sequence, filtered by requested capability, privacy policy, latency/cost ceiling and user-selected local-only requirements. A successful response is recorded with the exact provider/model, latency, stage, and request ID. Avoid `openrouter/auto` for cases where exact model reproducibility is required; record its resolved model.

Local inference uses a Windows service/bridge that initiates outbound authenticated connectivity to a controlled relay. Ollama stays bound to loopback. Bridge grants only approved model IDs and chat/vision methods; key rotation, short-lived credentials, concurrency limits, strict request size, allowlisted origins/routes, health probes and revocation are independent of Ollama. Network/tunnel health must never be reported as model health.

### Project workflow state machine

Persist a versioned project spec and explicit acceptance criteria, then a DAG/run checkpoint. Proposed stages:

`queued → planning → implementing → reviewing → static_validation → sandbox_setup → dependencies → build → tests → preview → artifact_ready → complete`

Each stage may instead transition to `blocked`, `failed`, `cancelled`, or `unsupported`. Retries are bounded and stage-local. Store evidence per stage: tool/provider version, command or validation set, exit status, bounded logs, hashes, timestamps, and owning project/run. Never infer downstream success from an upstream stage. Require owner-scoped cancel/resume and idempotency. Deployment is a separate, explicitly approved action with provider confirmation and post-deploy health check.

The execution plane owns a disposable microVM per run, with network denied by default, narrowly allowed package registry egress, explicit CPU/RAM/disk/time/file/output ceilings, no host mounts or control-plane secrets, and cleanup on every terminal path. Preview ingress uses a short-lived scoped ticket and allowlisted port; never publish raw sandbox ports. Browser static previews may remain a separate no-server-code fast path.

### Agent/tool design

Use one coordinator to create a persisted task graph. Delegate only explicit tasks with an immutable input snapshot, capability allowlist, scoped filesystem branch/worktree, deadline, and output contract. A coordinator validates outputs and resolves conflicting patches before merging. Every tool call uses a typed schema, policy decision, owner/project/run binding, timeout, bounded output, idempotency key, and audit result. High-impact external side effects require approval. Agents are not independent authorities to deploy, change secrets, or widen permissions.

### Memory and “learning” boundaries

Keep separate stores/types for:

- conversation transcript and summaries (retention controlled),
- user preferences (account-scoped, explicit consent/edit/delete),
- project decisions and facts (project-scoped, provenance, version),
- task/run checkpoints (execution state, not model memory),
- reusable skills (versioned, reviewed workflow templates with evaluations),
- external knowledge (claim, exact source, timestamp, confidence, dedup and correction history).

Every read/write includes tenant and scope predicates. Provide inspect/export/delete behavior and test guest-to-account linking. Retrieval uses semantic and lexical search with citation/provenance. Curiosity cycles may ingest cited claims only after source and duplication rules; newly ingested facts enter a benchmark/review pipeline. Do not let generated code, prompts, or knowledge directly alter executable policy or model weights. A skill improvement is promotable only after held-out regression results and human approval.

### Sensory service architecture (Microduck-inspired)

Use independent, supervised source daemons/adapters that publish normalized events over a versioned RPC/event contract; devices can fail without taking chat down. Each event carries source ID, owner, consent scope, timestamp, freshness deadline, media hash/reference and capabilities. An adapter performs pairing, capture and local preprocessing; the vision/audio service performs inference; a policy layer controls retention and any action. Start with user-triggered still images and on-device OCR/gesture, then add explicitly paired sources and bounded periodic snapshots. Continuous observation, multi-frame tracking, audio recording, CCTV and actuator-like responses need separate privacy, safety and reliability review.

The Microduck analogy is service boundaries and a stable RPC contract, not copying robot motor-control code. Its repository describes independent daemons using one JSON-RPC contract over Unix sockets and a health-gated, reversible update path ([Microduck README](https://github.com/pollen-robotics/microduck#readme)). Adapt only those service-contract and health-gated lifecycle ideas; do not copy robot-specific motor-control code. See `docs/architecture/WORKSPACE_ARCHITECTURE.md` for other previously reviewed references.

### Observability and readiness

Publish `/health` for process liveness only and a protected `/ready`/diagnostics view for database, model capabilities, queues, storage, execution adapters and sensory relays. A provider status object distinguishes `configured`, `probe_status`, `last_success_at`, `last_error_category`, `capabilities`, `selected_model`, and `resolved_model`. Traces use opaque IDs and redact prompt/image contents, keys, authorization headers, raw query strings and user data. Use centralized persistent rate limiting when scaling to multiple instances.

## Migration order

1. Provider status/error contract and safe live probe.
2. Project evidence/state schema and readiness gates, without enabling new execution.
3. Cross-tenant and memory lifecycle audit; migrate to normalized user/project foreign keys additively.
4. Sandbox proof and cleanup acceptance; then full project browser acceptance.
5. Agent/tool contract consolidation.
6. Sensory broker + source adapters, initially still images only.
7. Retrieval/skill evaluation and optional model improvements.

Avoid a broad microservice rewrite. Keep Express as control plane until measured bottlenecks or isolation requirements justify splitting a service.
