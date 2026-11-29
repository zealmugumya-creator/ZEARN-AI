# ZEARN Affective Intelligence System — phase execution

**Updated:** 2026-11-30  
**Baseline:** `main` after PR #40; implementation is on `codex/phase1-cognitive-foundation`.

This register tracks the ten phases in the human-inspired cognitive personality brief. A prototype is not considered device-validated or production-ready. Facial movement coefficients describe model outputs, not a person's emotions or traits.

| Phase | Current state | Work completed in this branch | Remaining gate |
|---|---|---|---|
| 1. Architecture and policy | **Complete for design; platform foundation awaiting production migration** | Repository inventory, boundaries, proposed expiring observation shape, phase roadmap; redacted run records and global action pause | Production DB migration and staged deployment are not approved/applied; see `docs/plan/PHASE1_RUN_EVENTS_ACTION_PAUSE.md` |
| 2. Facial movement signals | **Local prototype; not validated on a real device** | Opt-in panel reuses an existing camera stream, samples one face, exposes six allowlisted movement coefficients, shows an active state and clears temporary data on stop/mode exit | Verify pinned SDK/model compatibility, each asset's redistribution terms and telemetry, supported browsers, CPU/memory/latency, poor light and occlusion on owned devices |
| 3. Voice and conversational signals | **Text-only conversational signals implemented** | First-person self-reports, explicit corrections and user-stated urgency become short-lived current-turn cues. No microphone or prosody analysis was added | Voice remains browser transcription/playback only; add optional acoustic features only after separate permission, local-processing and device tests |
| 4. Multimodal interpretation | **Not started** | Common policy metadata labels text source, basis, expiry and turn-only retention | No face/audio fusion. Require consented calibration/abstention evaluation before combining modalities |
| 5. Social response and empathy | **Initial deterministic response policy implemented** | Cautious acknowledgement, correction-first and urgency-first guidance; serious modes suppress humor | Add a reviewed response case set for distress, ambiguity, concentration, disagreement and user corrections |
| 6. Personality and humor | **Base communication contract implemented** | Versioned `zearn-communication.v1`: clear, respectful, warm, candid and proportional; current-turn style requests remain in user text | No persistent per-user style profile or separate humor preference controls |
| 7. Memory | **Affect retention restricted by default** | Observations are not written to durable event/memory stores; rolling summaries redact explicit self-reports, remove common inferred feeling labels from retrieved summaries, and are instructed to remove inferred feelings/traits | Review remaining historical summary forms and the explicit-memory extraction path; user review/deletion and preference controls remain incomplete |
| 8. Self-reflection | **Not started** | No self-modification or automatic policy/personality changes were introduced | Define a minimal review-only quality signal and evaluation workflow; no production code, policy, model weights or core personality auto-edits |
| 9. Cross-device integration | **Not started for affective signals** | Existing device permission architecture is documented for reuse | Add camera/microphone capability scopes, visible status and revocation only after owned-device testing and migration-safe rollout |
| 10. Validation and deployment | **Unit coverage added; staged validation pending** | 43 focused tests passed across face controller, text policy, memory boundary, vision regression and page-pair synchronization | No real-camera browser run, user evaluation, production migration, or deployment of this branch |

## Implementation boundary

`client/vision-face.js` uses the existing `@mediapipe/tasks-vision` loading pattern and the official Face Landmarker task shape. The upstream web documentation describes landmarks and blendshape coefficients and shows a single-face video configuration; this branch emits only six allowlisted coefficient names to the local page. It disables facial transformation matrices and never uploads video or derived values. The external SDK/WASM/model assets are downloaded when the user starts the feature, so asset terms, network behavior and telemetry still need review. See the [official Face Landmarker documentation](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker?tab=Web) and the [MediaPipe repository license](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE); repository license coverage should not be assumed to settle model-asset terms.

`server/socialResponsePolicy.js` accepts text only. It uses a small allowlist of explicit first-person language, avoids diagnosis and stable-trait inference, and marks cues turn-only. `server/memorySystem.js` removes directly stated current feelings from default rolling summaries and filters common feeling labels from summaries when retrieved. This does not establish a validated emotion detector or replace review of other persistence paths.

## Deployment gate

The platform milestone in Phase 1 is not deployed. The server changes in that commit fail closed if the additive migration is absent. Do not deploy the branch until `services/database/migrations/20261129_001_run_events.sql` has been applied through the guarded migration procedure and the resulting service is verified. No production database was inspected or changed during this work.
