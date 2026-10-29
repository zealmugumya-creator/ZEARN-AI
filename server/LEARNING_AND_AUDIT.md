# Continuous learning and self-audit

ZEARN's curiosity worker runs one bounded research cycle on startup and then at `ZEARN_LEARNING_INTERVAL_MS` (default 30 minutes; minimum 5 minutes). It is deliberately not a request every second: each cycle may call external search and AI providers, and second-by-second polling wastes quota and can overwhelm services. `ZEARN_LEARNING_DAILY_LIMIT` defaults to 24 cycles. Set `ZEARN_LEARNING_ENABLED=false` to pause it.

Learned facts are accepted only when the extractor returns a URL that appeared in the fetched evidence. The evidence is marked untrusted in the extraction prompt, the URL is stored as the knowledge source, confidence is bounded, and duplicate facts are ignored. This helps traceability, but generated summaries can still be mistaken; use citations and human review for important decisions.

## Local-first answering

When the backend and Ollama run on the same machine, configure `LOCAL_LLM_URL=http://127.0.0.1:11434/v1` and optionally `LOCAL_LLM_MODEL=qwen2.5:7b`. ZEARN now tries this local model before hosted providers; configured hosted providers are fallbacks if local inference is unavailable. The default local text model is `qwen2.5:7b`.

Important: `127.0.0.1` means the machine/container running the backend. For the Render-hosted backend it does not mean your Windows PC. Do not expose Ollama's unauthenticated port directly to the internet. To use a PC-hosted model from the public app requires a deliberately secured private connection or a separately hosted inference service; no tunnel or GPU service is created automatically.

## Privacy and reuse

Personal conversation memories remain scoped to the signed-in account. Private chat text is not copied into the shared knowledge base. Cross-user reusable knowledge is learned from source-backed research and retains its source URL. If no model is reachable, ZEARN can show relevant high-confidence HTTPS-sourced facts, with sources, while clearly stating that this is not a generated answer. Unsourced notes are not presented as verified fallback answers.

The source self-audit runs fixed `node --check` syntax checks against an explicit list of ZEARN backend files on startup and every six hours by default. It stores its latest report in PostgreSQL. An authenticated administrator can inspect it with `GET /api/admin/self-audit` or run it immediately with `POST /api/admin/self-audit`. `ZEARN_SELF_AUDIT_ENABLED=false` disables scheduled checks. The audit does not execute project scripts, accept file paths or commands from requests, edit files, or deploy code. Improvements must go through a reviewed change and the normal test/deploy process.
