# ZEARN voice audit (2026-11-02)

Scope: what voice code exists in this repository before the new engine, what works, what is incomplete, what is missing. Findings come from reading the code; nothing here is a measured benchmark.

## Inventory
| Area | Where | What it does |
|---|---|---|
| Speech-to-text | `client/index.html` (`avToggleMic`, `toggleVoiceInput`), `client/zearn-voice.html`, `client/ultron/hud.js` | Browser Web Speech API (`SpeechRecognition`), language `en-UG`. No server STT. |
| Text-to-speech | `client/index.html` (`speakText`, `avSendMsg`) | Browser `speechSynthesis`. No server TTS. |
| Providers / routing | none for voice | There is no `/api/voice`, `/api/tts` or `/api/stt` endpoint. Voice uses the normal text chat endpoint (`/api/chat/:id`, SSE). |
| Conversation memory | server conversation id | Voice shares the text conversation (`convId`), so project/user context is the same as typing. |
| Streaming | chat reply streams over SSE | The page waited for the whole reply before speaking. |
| Wake-word hands-free | `client/ultron/voice.js` (HUD) | Separate system with wake word and confirm gate. |

## Works
- Mic permission prompt, one spoken turn, spoken reply, mute button, voice picker.
- Voice and text share one conversation and one authenticated session.
- HUD voice has a confirm gate before consequential actions.

## Incomplete / broken
1. **Reply spoken as one long utterance** (up to 4000 characters). Chrome is known to stop long utterances part-way, so replies could cut off. Likely cause of "audio problems".
2. **Nothing spoken until the whole reply arrived**: first audio waited for the full answer.
3. **Turn ends at the browser's first pause** (`continuous=false`): a thinking pause cut the user off.
4. **No interruption**: ZEARN could not be stopped by talking; the mic only restarted after speech ended.
5. **No pause configuration, no speed control, no live transcript.**
6. **Markdown cleaning was shallow**: lists, numbers, emoji and links were read out.
7. The older flow sent no turn history itself (it relied on the server conversation, which is fine) and kept a client `avHistory` that was never used.
8. Two separate voice systems (workspace TALK and the Ultron HUD) with different behaviour.

## Missing
- Server-side or streaming-audio provider (WebRTC/WebSocket), VAD beyond the browser's own, server STT/TTS fallback.
- Measured latency, recognition accuracy, reconnection success (no instrumentation existed).
- Mobile-specific handling beyond the responsive panel (keyboard/Bluetooth/route changes).
- Usage limits and consent controls for server audio (not applicable until server audio exists).

## Security notes
- Recognition and synthesis run in the browser; no audio is sent by ZEARN's code to ZEARN servers. (Chrome's Web Speech may send audio to the browser vendor's recogniser; this is the browser's behaviour, not ZEARN's.)
- No provider keys exist in the frontend for voice.
- Phone commands go to a local helper on the user's PC, never to Render.
