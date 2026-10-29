# ZEARN research-to-implementation map

Last reviewed: 2026-10-18

## Product direction

ZEARN should become a dependable engineering workspace: understand a project, plan observable outcomes, edit complete source, run tools in a bounded workspace, collect verifiable test/browser/build evidence, and package the result with honest limitations. “Self-sufficient” means ZEARN can improve its workflow and retain reviewed, attributable knowledge; it does not mean claiming that a language model has trained itself or that unverified generated work is complete.

## Decisions from the supplied research links

| Reference | What it contributes | ZEARN decision |
| --- | --- | --- |
| [OpenHands SDK](https://github.com/OpenHands/software-agent-sdk) and [SDK docs](https://docs.openhands.dev/sdk) | Agent/workspace separation and support for controlled execution environments | Use as a comparison for a later isolated-worker adapter. Do not replace ZEARN's existing project runtime adapters until a measured capability or reliability gap is demonstrated. |
| [LangGraph](https://github.com/langchain-ai/langgraph), [docs](https://langchain-ai.github.io/langgraph/), and [durable execution](https://langchain-ai.github.io/langgraph/concepts/durable_execution/) | Explicit state/checkpoint patterns for long-running workflows | Apply the pattern to ZEARN's existing persisted runs. Avoid adding a second orchestration framework while project runs already have versioned state, lifecycle controls, and checkpoints. |
| [MCP specification](https://modelcontextprotocol.io/) and [MCP repositories](https://github.com/modelcontextprotocol) | Standard tool interoperability | Current `server/mcpGateway.js` is ZEARN's own tool catalog/approval layer, not a verified MCP wire-protocol implementation. Add the official SDK only in a separately scoped interoperability stage with protocol conformance and security tests. |
| [Aider](https://github.com/Aider-AI/aider) and [Aider site](https://aider.chat/) | Repository mapping, git-aware editing, and lint/test feedback loops | Preserve user changes and use repository-aware context; prefer bounded diffs and execution evidence. Do not embed Aider as another model-dependent code agent. |
| [Playwright](https://github.com/microsoft/playwright), [intro](https://playwright.dev/docs/intro), and [docs](https://playwright.dev/) | Reproducible browser tests, traces, and browser/device coverage | ZEARN already has a real-browser acceptance test. Evaluate Playwright as a test-harness improvement if traces/cross-browser coverage justify the additional browser downloads. |
| [LiteLLM](https://github.com/BerriAI/litellm) and [routing docs](https://docs.litellm.ai/docs/routing) | Provider pooling, retries, health/cost-aware routing | ZEARN already has provider normalization, priority/fallback, and model health. Do not add a Python proxy without evidence it fills a gap; security review and upstream advisory checks are mandatory first. |
| [SWE-bench](https://github.com/SWE-bench/SWE-bench) and [site](https://www.swebench.com/) | External issue-resolution benchmark | Useful later for evaluation, but its Docker dataset/runtime footprint is unsuitable as an unplanned local install. Start with a small curated ZEARN regression benchmark and publish exact scores/limits. |
| [DORA AI capabilities](https://dora.dev/ai/capabilities-model/report/) and [2025 report](https://dora.dev/research/2025/dora-report/) | Organizational/system capability framing and delivery bottlenecks | Optimize the whole delivery loop—quality, testing, review, deployment, feedback—not token volume or generated-file count. |
| [GitHub Actions runner](https://github.com/actions/runner) | CI execution and extensible runner model | Do not install a persistent self-hosted runner on the owner's PC for untrusted generated code. Consider ephemeral isolated CI later; GitHub warns self-hosted runners can be compromised by untrusted workflows. |
| [Moby](https://github.com/moby/moby) and [Docker security](https://docs.docker.com/engine/security/) | Container building blocks and isolation controls | Use hardened, least-privilege ephemeral containers as one candidate for execution, subject to host/runtime support. A container or Docker socket is not automatically a sufficient security boundary. |
| [KiCad](https://github.com/KiCad/kicad-source-mirror) | PCB design domain | Treat as an optional engineering toolchain profile, not core chat/build dependency. Requires scoped artifact formats and domain-specific validation. |
| [ESP-IDF](https://github.com/espressif/esp-idf) and [official guide](https://docs.espressif.com/projects/esp-idf/en/latest/esp32/) | Embedded firmware build/flash/debug workflow | Optional embedded profile; do not install toolchains on the production web service. Flashing hardware requires an explicit local user action. |
| [FreeCAD](https://github.com/FreeCAD/FreeCAD) and [official getting started](https://github.com/FreeCAD/FreeCAD-documentation/blob/main/wiki/Getting_started.md) | Parametric CAD and scripting | Optional CAD profile behind a separate worker; use file/build/geometry checks instead of generic chat claims. |
| [OpenSCAD](https://github.com/openscad/openscad) and [documentation](https://openscad.org/documentation.html) | Source-driven 3D CAD suitable for reproducible CLI rendering | Good later candidate for a low-risk engineering tool profile because source is textual and output can be rendered/validated. |
| [OpenCV](https://github.com/opencv/opencv) and [docs](https://docs.opencv.org/) | Computer vision library | Optional vision/tool integration; not a substitute for a vision-capable model or correct image routing. |
| [MediaPipe](https://github.com/google-ai-edge/mediapipe) | On-device perception/gesture/vision pipelines | Optional device-side profile; model/task assets and target-platform constraints must be reviewed before adoption. |

The supplied Google favicon URLs are decorative site icons, not implementation or engineering references, so they were not treated as software to install. The official project pages and relevant docs were inspected; this review did **not** clone every entire source repository. Large or unrelated repositories (for example OpenCV, FreeCAD, KiCad, Moby, and SWE-bench) will only be downloaded in a narrowly scoped, isolated checkout when a specific ZEARN integration is approved and sized.

## Implemented from this review

The project builder now extracts a bounded list from the planner's explicit `Acceptance Criteria:` section, persists each item as `unverified`, sends it to implementation context, and displays it during the build. If the planner does not produce a readable list, ZEARN reports that state instead of inventing criteria. Criteria are not called “passed” merely because static validation succeeded; execution/browser evidence remains separately reported.

## Next measured stages

1. Add an in-house benchmark of representative user requests and expected artifacts/checks; record quality, run time, provider, and failure mode.
2. Make project run stages independently resumable with persisted bounded outputs and evidence, preserving owner scoping and cancellation semantics.
3. Add standards-compliant MCP interoperability only after protocol tests; retain ZEARN's approval/audit policy around tool calls.
4. Expand execution profiles only behind isolated, least-privilege workers and explicit user opt-in; begin with ordinary web projects, then add OpenSCAD/ESP-IDF/CAD as separate profiles.
5. Treat knowledge as learned only when sourced, deduplicated, reviewed, and shown useful by regression evaluation. Never rewrite ZEARN's core code from an unreviewed curiosity crawl.
