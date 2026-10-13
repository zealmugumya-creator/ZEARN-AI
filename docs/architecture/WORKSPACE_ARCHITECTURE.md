# ZEARN Workspace Architecture

**Status:** current-state plus incremental target architecture; not a claim that all target components exist.

## Current system

```text
Browser client (static HTML + separate Vite scaffold)
        │ HTTPS / authenticated API
        ▼
Express backend (Render) ── model/provider adapters
        │                         └─ external inference/search as configured
        ├── PostgreSQL: accounts/chat/projects/tasks/ZIP artifacts
        ├── bounded source generation + static validation
        └── ephemeral static preview map (per process, RAM, 1h TTL)
                    │ GET /preview/:opaque-id/*
                    ▼
           sandboxed browser iframe
```

`POST /api/agent/build` currently handles project generation, file validation and ZIP persistence. A dependency-free website containing root `index.html` can additionally be served as the actual generated files. The `sandbox="allow-scripts"` iframe permits site interactions while withholding same-origin privileges; preview CSP denies connections, forms, external frames and workers. Preview resources are limited to supported static file types, 50 files and 3 MiB. The in-memory session is capped at 20 globally and 3 per owner and expires after one hour. The user may stop it using an authenticated, owner-checked DELETE route.

Important consequences: a server restart clears all preview sessions; multiple backend instances do not share them; preview URL possession is a bearer capability; no preview code runs in Node. Apps requiring dependencies, API servers, databases or other services receive `preview_status: unsupported` rather than a simulated success.

## Incremental target architecture

```text
User request
   │
   ▼
Project specification + acceptance criteria ── persisted, owner-scoped
   │
   ▼
Task DAG / checkpoints / approvals ── canonical durable project state
   │
   ▼
Orchestrator + capability-aware model router
   │ structured tool calls, least privilege, bounded logs
   ▼
Runtime adapter ── disposable isolated workspace/container per run
   ├── filesystem and Git workspace
   ├── dependency/build/test tools with CPU/RAM/disk/time/network policy
   └── process supervision + health/logs
        │
        ├── evidence: command result, build/test report, screenshots
        ├── secure project-scoped preview proxy/session
        └── validated artifact manifest + ZIP + deployment preparation
```

The orchestration/control plane must not share a process or filesystem privileges with untrusted generated code. Runtime adapters advertise explicit capabilities (languages, SDKs, package policy, ports, test tools and limits). Unsupported capabilities are reported as unavailable. Tools have schemas, owner/workspace binding, permission policy, timeouts, bounded output, cancellation and audit records. Secrets are injected only when specifically authorized and never included in project artifacts or model-visible logs by default.

## Persistent state boundaries

The existing PostgreSQL project/task/artifact foundation should be extended additively. A future run model should persist: versioned project requirements/criteria and decisions; runtime profile; task DAG and transitions; run/checkpoint/cancellation state; tool invocation metadata and sanitized results; build/test/security results; preview session metadata; artifact manifests; approvals and deployment references. Store only what recovery/audit requires. Avoid durable raw secret values and unnecessary source/prompt retention. Use owner predicates on every read, write, stop and artifact link.

Preview process state must move to a shared store or be pinned to an owning runtime service before enabling multiple instances. Preview proxy tickets should be short-lived and scoped to project/run/port; never expose arbitrary runtime ports directly. Cleanup must be reliable on stop, expiry, owner deletion, run cancellation and runtime failure.

## Delivery evidence model

Report separate fields for `generated`, `static_validation`, `build`, `tests`, `runtime`, `preview`, `interactive_checks`, `security_review`, `artifact`, and `deployment`. Each field carries status, timestamp, runtime/tool version and evidence reference as applicable. A successful static parse cannot imply build/test success. Deployment requires a provider-confirmed result and any configured health check.

## Reference decisions

- OpenHands suggests a distinct isolated runtime/control-plane boundary.
- Deep Agents suggests reusable harness patterns (planning, tools/filesystem, memory, subagents and interrupts), but not automatic adoption of its code.
- Mistral Vibe suggests explicit tool contracts, session/permission modes and sandbox integration.
- Aider suggests bounded repository maps and reversible Git-backed changes.
- SWE-agent suggests selectable runtime backends and resource limits.
- God's Eye View is an optional spatial/geospatial MCP capability, not general vision or a coding runtime.

No code was copied from these projects in this change. Recheck exact source, dependency, model, weights and data licenses/terms before adopting; licenses are not interchangeable.

## Operational limits and rollback

The first preview slice is additive: stop preview, remove its code/UI wiring, or revert the associated commit to restore the previous single-HTML preview behavior. Do not remove existing database records or migrations as a rollback shortcut. The preview itself is ephemeral and naturally expires; process restart also clears it. Before promoting beyond a static preview, add HTTP/browser tests, shared-session semantics, deployment configuration verification, and explicit rollback tests.
