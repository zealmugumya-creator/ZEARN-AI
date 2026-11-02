# ZEARN voice roadmap

| Phase | Item | Status |
|---|---|---|
| 1 | Audit of existing voice | Done (`ZEARN_VOICE_AUDIT.md`) |
| 1 | Streaming conversation engine in the TALK panel (pause-based turns, sentence-streamed speech, barge-in, restart, typed text, phone commands) | Built, unit and browser tested with fakes; not yet tested on real phone/desktop audio |
| 1 | Settings: speed, pause length, interrupt on/off, voice | Built |
| 2 | Manual device test pass (phone portrait/landscape, desktop Chrome/Edge, Bluetooth, slow network) | Needs the owner's devices |
| 2 | Measure first-audio latency and interruption stop time on real devices | Instrumented, not measured |
| 2 | Fold the Ultron HUD voice into the same engine (one voice system) | Not started |
| 3 | Server STT/TTS adapter (self-hosted) and fallback when browser speech is unavailable | Not started (needs a host) |
| 3 | WebRTC streaming transport and server VAD | Not started |
| 3 | Voice-to-agent tool execution with per-action permission prompts | Phone actions done; project/file actions not started |
| 3 | Usage limits, consent controls, retention settings for any server audio | Not started (no server audio yet) |
