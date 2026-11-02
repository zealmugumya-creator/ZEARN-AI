# ZEARN voice test report

## Automated (run in this repository)
`server/tests/voiceEngine.test.js` (14 tests) and a headless-browser run with a fake microphone and speaker. These use fake recognisers and a fake speaker, so they prove the logic, not real audio quality.

| Requirement | Evidence |
|---|---|
| Continuous listening, restart after browser end | test: recognition restarts; stops restarting after permission denial |
| Long pause while thinking | test: 1.0 s pause does not end the turn; 1.5 s does |
| Interrupt during speech | test: real interruption cancels playback and becomes next turn; own-voice echo is ignored |
| Correction / topic change | test: speech while thinking merges into one corrected turn |
| Text and voice in one session | test and browser run: typed message joins the same conversation |
| Microphone permission denial | test: state becomes `denied` with a clear label |
| Sentence-streamed speech | test: first sentence is spoken before the reply finishes streaming |
| Code not read aloud | test: code blocks skipped with a single notice |
| Phone command short-circuits chat | test |

## Not tested yet (needs real devices or a server provider)
Mobile portrait/landscape on real phones, desktop browser matrix, Bluetooth/headphone changes, slow or interrupted networks, provider failure and fallback, voice-to-agent file actions.

## Measurements
No latency, accuracy or reconnection figures are reported because none have been measured. The engine records time-to-first-audio and interruption-stop time in the browser so they can be measured on real devices.
