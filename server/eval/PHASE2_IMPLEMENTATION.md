# Phase 2 — Token accounting and context budgets

Branch: `codex/tokenisation-knowledge`  
Status: implemented locally; deployment verification pending.

## Implemented

- Added `tokenAccounting.js` with one `countTokens(input, model)` interface, a bounded in-memory cache, a conservative local fallback, and default plus known-model context/output/reserve profiles. Deployments can override model limits with the non-secret `ZEARN_MODEL_TOKEN_LIMITS_JSON` environment setting.
- Registered the official Gemini `countTokens` and Anthropic `messages/count_tokens` APIs. They run against the exact text messages, system instruction, and role sequence already headed to that provider; a successful provider count is included in the request trace. Other providers use the local estimator. If a provider count cannot be obtained, prompt preparation continues with the local estimate.
- Replaced prompt-section allocation with token estimates. The budget reserves 4,096 output tokens and 4,096 additional context tokens under the conservative 32,768-token default. Per-section limits and dropped/truncated section information are returned for request telemetry.
- Preserved the complete system-rule section. If rules exceed the entire system-prompt budget, composition fails visibly instead of clipping them. User messages are kept intact and rejected with HTTP 413 / an explicit budget response when they exceed the conservative input budget.
- History is measured in estimated tokens, keeps recent turns, and trims oldest turns first. Knowledge admission now uses a token limit and prioritizes higher-ranked claims; excluded claims retain a `budget` reason in the trace.
- Output-token limits in provider requests now use the resolved provider model profile, capped by remaining estimated context. Removed the old 30,000-character system prompt ceiling.

## Verification

- `npm run check` — passed.
- Focused tests covering prompt allocation, model/provider configuration, local provider behavior, token caching/fallback, oversized user requests, and workspace knowledge admission — **45 passed, 0 failed**.
- Full `npm test` was started but produced no test output for several minutes; it was interrupted. No full-suite pass is claimed.
- Live Gemini/Anthropic count calls and a 20-prompt provider-vs-fallback error report have not been run in this environment. The counters use the documented API request shapes; successful provider counts are estimates and keep the configured safety reserve.

## Risks and limits

- The local fallback is deliberately identified as an estimator; its error has not yet been calibrated against the provider for 20 prompts.
- Only Gemini and Anthropic offer registered preflight provider counters. Other configured provider families remain on the local estimate until a supported counter/tokenizer is added.
- Context-window numbers are configurable defaults. Confirm each deployed model's current limits in its provider account before raising them.
- Vision requests skip text-only preflight counting because image-token totals are not represented by the text payload; the conservative context reserve still applies.

Official counter references: [Gemini token-count API](https://ai.google.dev/api/tokens), [Anthropic token-counting documentation](https://docs.anthropic.com/en/docs/build-with-claude/token-counting).
