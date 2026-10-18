# ZEARN master goals

Last reviewed: 2026-10-18. This is the concise shared north star; detailed design and acceptance requirements remain in [the engineering roadmap](../ZEARN_VIBE_ENGINEERING_ROADMAP.md), [the research implementation map](ZEARN_RESEARCH_IMPLEMENTATION_MAP.md), and [the acceptance matrix](../ZEARN_ENGINEERING_ACCEPTANCE_TESTS.md).

## Mission

Build ZEARN into a dependable, transparent engineering and knowledge workspace that understands a user's project, plans observable outcomes, creates complete artifacts, verifies them with real tools, recovers safely, and improves from reviewed evidence. “Self-sufficient” means robust workflows, reusable open-source integrations, model-optional research, and attributable knowledge—not self-training, autonomous code mutation, or pretending a hosted model/runtime is unnecessary.

## Measurable outcomes

1. **Project output:** every deliverable has explicit acceptance criteria; files are complete, valid, packaged, and requirements remain unverified until measured evidence exists.
2. **Engineering loop:** supported projects run in a private, disposable, resource-bounded runtime; actual command status, logs, browser behavior, repair attempts, and cleanup are recorded.
3. **Safety:** owner isolation, approval gates, bounded resource use, secret redaction, and no production action without explicit approval are regression-tested.
4. **Continuity:** project/task/run state survives restarts with honest resumability; the next session can recover objectives, decisions, evidence and blockers from repository records.
5. **Learning:** retained facts have attributable HTTPS evidence, provenance, deduplication/review, and measured usefulness; failed/empty research is visible and never counted as learning.
6. **User experience:** chat, vision, project workspaces, documents and presentations are responsive, accessible and tested at target viewports using actual browser behavior.
7. **Release integrity:** a release is not called deployed until the host confirms the expected source revision, relevant acceptance checks pass, and health checks pass.

## Honesty and safety constraints

- Do not equate generated source, static validation, mocked adapters, or a green unit suite with a working full-stack project.
- Never execute untrusted project code in the ZEARN application process or expose local model ports without a reviewed authentication boundary.
- Do not call model-free extraction “self-training”; unreviewed crawled content must not rewrite ZEARN code or system policy.

The overall mission remains open until critical scenarios in the acceptance matrix have evidence-backed PASS results or an explicitly accepted scope boundary.
