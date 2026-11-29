# ZEARN realtime voice architecture

## Decision
Phase 1 keeps the browser's Web Speech API as the speech provider (free, no keys, no server cost) but replaces the "record, send, read aloud" flow with a streaming conversation engine: `client/voice/engine.js`. Providers sit behind two small adapters (recognition factory, speech synthesis) so a server provider can replace them without changing the conversation logic.

## Components (all in `client/voice/engine.js`)
- **Turn taker**: collects speech and ends the turn only after a configurable pause (Quick 0.9 s, Normal 1.4 s, Patient 2.5 s). Pauses shorter than that extend the turn.
- **Sentence stream**: splits the streaming reply into sentences (abbreviation and decimal safe), skips code blocks, says "I've put the code on screen" once.
- **Speech queue**: speaks one short chunk at a time (max 180 chars), cancels instantly, remembers what it said.
- **Echo guard / barge-in**: speech with at least 3 words that is not mostly ZEARN's own recent words stops playback and becomes the next turn.
- **Conversation orchestrator**: continuous recognition with auto-restart, states (listening, thinking, speaking, muted, denied, error), speech during "thinking" merges into one corrected turn, typed text joins the same session, phone commands are tried before chat.
- **Metrics hooks**: time to first audio, interruption stop time, restarts, failed sessions. Collected in the browser only; nothing is invented or sent.

## Provider evaluation (not benchmarked here)
| Option | Cost | Notes |
|---|---|---|
| Browser Web Speech (chosen for phase 1) | free | Best browser support in Chrome/Edge; recogniser may be cloud-based by the browser vendor; quality varies by device; echo from speakers is possible. |
| Server STT (e.g. Whisper family) + server TTS (e.g. Piper) | compute cost on a host with enough CPU/GPU | Needs a host; Render free tier is too small for real-time models. Fits behind the same adapters. |
| Hosted realtime audio APIs over WebRTC | paid per minute | Lowest latency, needs keys held on the server and spend limits. Not enabled. |
No provider is assumed to understand audio natively; text models still receive text.

## Security and privacy
- No raw audio is stored or sent by ZEARN code. No provider keys in the frontend.
- Same authenticated session and project context as typing; the voice path calls the same chat endpoint.
- Consequential phone actions keep their own approval (confirm in-app; dangerous ones need the code typed on the PC).

## Limits of this design
Barge-in relies on text comparison, not acoustic echo cancellation. With loud speakers the guard can mis-judge; headphones are recommended and the setting can be turned off.
