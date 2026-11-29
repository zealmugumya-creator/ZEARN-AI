# ZEARN Command HUD (`client/ultron.html`)

Stage 1 (done): lock screen, animated core, gesture unlock (two-hand pinch-and-pull, or open palm), press-and-hold fallback, live brain/self-knowledge panels.
Stage 2 (done): hands-free voice with wake word ("Ultron …" / "Zearn …"), spoken replies, follow-up window, "stop" barge-in, "lock the system".
Stage 3 (not started): controlling spare Android phones over USB (ADB) with approval gates.

Safety rules (tested):
- The gesture lock hides the screen only. It is not authentication.
- A spoken coding task is never run directly. It is shown on screen and runs only after "confirm" (voice or button) within 20 s. Denied or expired proposals never run.
- Code and long text are not read aloud. Model output is rendered with `textContent`, never as HTML.
- Hand tracking and speech recognition run in the browser; no camera video is uploaded. (Chrome/Edge speech recognition may send audio to the browser vendor's service — that is browser behaviour, not ZEARN's.)
- The HUD reads the Workspace login (`z_token`, `z_sid`); it never creates an identity itself.

Verified: unit tests for gesture/voice logic; headless-browser run with a fake microphone and fake backend.
Not verified: real webcam hand tracking, real microphone/Ugandan-English recognition accuracy, real backend, real brain runs. Wake-word matching on recognised text is exact-word, so mis-recognitions of "Ultron" will be missed; add aliases in `WAKE_WORDS` as you observe them.
Known gap: the older `zearn-voice.html` sends no auth headers; not changed here.
