# Open-source study: what ZEARN can adopt (checked, not assumed)

Source of the list: a ChatGPT transcript Zeal shared on 2026-12-14. That transcript gave
no licences, versions or evidence, so every row below is marked **verified** (read from the
project's own page on the date shown) or **unverified**. Nothing here has been installed or
copied into ZEARN. Rules: no code is copied without a verified licence; no heavy service is
added without Zeal's approval; ZEARN stays Node/Express, so Python projects can only be used
as a separate service or as a design reference, never as an import.

## Verified (page read 2026-12-14; stored copies dated Oct–Dec 2026 by the fetch tool)

| Project | Licence | Language | Finding | Verdict |
|---|---|---|---|---|
| Browser Use | MIT | Python 3.11+ (TS version mentioned) | Agent drives a real browser via Chrome DevTools Protocol. | Design reference for AETHER milestone D (browser). Running it needs a Python sidecar; not now. |
| Aider | Apache-2.0 | Python | Last push on the copy read: 5 Oct 2025. Git-aware edits. | Borrow ideas only: repo map, edit-as-diff, auto-commit per change. Check activity before relying on it. |
| Graphiti | Apache-2.0 | Python 3.10+ | Needs a graph database you supply: Neo4j 5.26, FalkorDB or Neptune. | Too heavy for the 16 GB laptop and Render free tier today. Borrow the idea (facts with valid-from/valid-to) into Postgres instead. |
| Letta | Apache-2.0 | not shown | Stateful agents with memory; 25.4k stars. | Idea reference for working / episodic / semantic memory split. Do not adopt the runtime. |
| AutoGen | MIT (code), CC-BY-4.0 (docs) | Python/.NET | **Archived: no bug or security fixes, page warns against production use; replaced by Microsoft Agent Framework.** | **Do not use.** The transcript's recommendation was out of date. |
| OpenAgent (the-open-agent) | Apache-2.0 | **Go** | Described as an enterprise AI cloud platform (knowledge bases, MCP/A2A, admin UI, SSO). Last push 2026-04-26. | It is a platform, not the personal computer-use assistant the transcript implied. Read-only reference for MCP/knowledge-base design. |

## Unverified (could not be read in this session; do not rely on the transcript)

OpenHands, OpenClaw, Open Interpreter, Cline, SWE-agent, Continue, Bytebot, Agent S, Skyvern,
LangGraph. Open Interpreter in particular must have its licence checked before anything else:
if it is AGPL, using its code would force ZEARN under AGPL. OpenHands' licence must also be
read for each directory, not just the top level.

## ZEARN's own licence

The ZEARN-AI repository is public but has **no LICENSE file**. Before any third-party code is
merged, Zeal chooses ZEARN's licence (this decides which projects are compatible).

## What we actually do with this (in order)

1. **Stage 3-4 of ZEARN_STAGES.md (verification loop):** copy the *discipline* the transcript
   describes (understand repo → small steps → run commands → read errors → change → run tests
   → check the outcome), taking OpenHands/Aider as references once their licences are read.
   ZEARN already has pieces: acceptance reports, runtime sandbox adapters, run events.
2. **Memory (NEUROCORE):** add validity dates to stored facts and split memory kinds, in Postgres.
   No new database.
3. **Browser/desktop control (AETHER D/E):** design from Browser Use's approach; all actions
   still need on-screen approval, and web content never issues trusted commands.
4. **Skip:** AutoGen (archived). Graph databases until hardware or hosting allows.

## Still needed from Zeal

- Which licence ZEARN should have (MIT, Apache-2.0, or all-rights-reserved).
- Permission to read the unverified projects once the fetch tool is available again.
