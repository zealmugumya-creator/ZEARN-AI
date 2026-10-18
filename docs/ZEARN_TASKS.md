# ZEARN prioritized tasks

Updated: 2026-10-18. See the [acceptance matrix](../ZEARN_ENGINEERING_ACCEPTANCE_TESTS.md) for scenario definitions and the [roadmap](../ZEARN_VIBE_ENGINEERING_ROADMAP.md) for stage exit criteria.

## P0 — Release evidence and safe live runtime proof

1. Verify exact Render backend and Pages frontend source revisions using a read-only provider source that exposes commit SHA. If unavailable, retain **NOT VERIFIED**; do not trigger a deployment.
2. Review runtime configuration without exposing secret values. Confirm E2B enablement, reviewed template, quota/billing guardrails, and source-transfer notice before any real run.
3. With explicit per-run owner approval for source transfer/provider charges, run one harmless synthetic Vite project in the disposable E2B preview. Capture actual build/readiness/error status and prove stop/expiry cleanup. Keep global execution disabled.
4. Add production-like PostgreSQL integration for run owner isolation, migration verification, restart/lease behavior and recovery, using a disposable test database.

## P1 — Project output quality and verification loop

5. Add a curated project-generation benchmark covering representative web app, document and presentation requests; score acceptance criteria, complete file sets, build/test outcome, responsiveness, and failure messaging. Never fabricate pass status.
6. Expand browser acceptance from synthetic static markup to model-produced projects and screenshot/visual review; keep static preview distinct from dependency-backed runtime.
7. Implement bounded observed-error repair/retest in the isolated runtime only after actual logs are persisted and approvals/resource caps are enforced.

## P2 — Self-sustaining knowledge and secure tools

8. Measure research source availability, evidence relevance, deduplication, persistence and usefulness; never claim new learning when zero new facts were saved.
9. Revisit secure local Ollama connectivity only after choosing a maintained private-network option and reviewing authentication, availability and operations. Cloudflare is deferred; never expose a raw model endpoint.
10. Add MCP wire-protocol support only as a separate interoperability stage with official conformance/security tests; ZEARN's current gateway is not verified as wire-compatible MCP.

Dependencies: runtime/provider configuration precedes live sandbox proof; durable DB integration requires an isolated test DB; deployment verification must be read-only and must not trigger a deploy.
