# ZEARN Affective Intelligence System: architecture assessment

**Assessment date:** 2026-11-29
**Repository baseline:** `main` after PR #40 (`5b73fec`)
**Scope:** Read-only inventory for the human-inspired cognitive personality brief. This document distinguishes capabilities present in code from capabilities that have not been validated in production.

## Executive summary

ZEARN already has reusable sensory, conversation, memory, cognitive-contract, model-routing, and device-permission components. It does not yet have an integrated affective/social-intelligence system. Camera capture and local hand gestures are not facial analysis; browser speech recognition is not paralinguistic analysis; a neural model router is not a personality model.

The safest path is to begin with a text-and-context response layer that represents social cues as uncertain, short-lived hypotheses. Camera and audio signal features should arrive later as opt-in observations with their own provenance and confidence, and must never silently become facts about a person. No raw video/audio or inferred emotional profile should enter durable memory by default.

## Existing architecture to reuse

| Concern | Existing implementation | Current boundary |
|---|---|---|
| Camera capture | `client/vision-panel.html`, `client/vision-page.js`, `client/ultron/hud.js` | Explicit browser camera invocation is available. No general facial-identity or emotion system was found. |
| Local visual processing | `client/vision-gesture.js` uses MediaPipe Tasks Vision gesture recognition; OCR is in `client/vision-ocr.js` | Gesture classes describe hand poses. They are not facial action units, gaze, or emotion. |
| Server vision | `server/zearnVision.js`, `server/visionChat.js`, `server/visionSecurity.js`, `server/visionScanStore.js` | User-requested image analysis and consent/security checks exist. Stored scans need a separate review before adding derived social signals. |
| Microphone and speech | `client/voice/engine.js`, `client/ultron/voice.js`, browser `SpeechRecognition` and `speechSynthesis` in `client/index.html` | Browser-dependent recognition/synthesis and turn helpers exist. ZEARN has no verified server-side Whisper pipeline or calibrated pitch/prosody interpretation. |
| Conversation context | `/api/chat/:conversationId`, `conversationHistory.js`, `contextEngine.js`, `retrieval.js`, `promptBudget.js` | The live chat assembles context and calls the existing provider path. This is the natural first integration point; the model call itself remains authoritative for language understanding. |
| Cognitive contracts and state | `server/cognitiveContracts.js`, `server/workspace.js`, `server/turnTrace.js` | Typed task context, evidence references, in-memory execution events and traces exist. A durable, cross-subsystem event bus/workspace is not complete. |
| Memory | `server/memorySystem.js`, `server/memoryConsent.js`, `server/neural/episodicMemory.js`, `server/Agents/memoryAgent.js` | Consent-aware conversational memory exists. It needs explicit policy before any emotional/social observations could be retained. |
| Neural routing and sandboxed reasoning | `server/neuralRouter.js`, `server/neuralGate.js`, `server/brainRoutes.js`, `server/brainOrchestrator.js` | Advisory model/provider selection and a separate sandboxed brain path exist. Neither is a personality engine or a general executive for chat. |
| Device trust and permissions | `server/devices/deviceRoutes.js`, `server/devices/devicePolicy.js`, `server/devices/deviceCrypto.js` | Paired devices, expiring tokens, revocation, per-capability grants and approvals exist. There is no unified camera/microphone permission state shared with the web UI. |

## Architectural gaps and integration conflicts

1. **No face perception contract.** There is no verified face detector, facial-landmark/action-unit pipeline, gaze estimator, or tracking API. MediaPipe hand gestures must not be relabelled as facial understanding.
2. **No affect representation.** Signals do not currently flow into a typed object that separates an observable measurement, a tentative interpretation, its confidence, evidence, expiry, and user correction.
3. **No prosody feature service.** Browser speech APIs expose transcript and playback but not a stable cross-browser set of acoustic measurements. Whisper would provide transcription, not reliable emotion proof.
4. **No stable personality profile.** The application has prompt and tone choices, but no versioned, bounded personality dimensions or user-controlled communication preferences.
5. **No social-response policy.** Chat has no dedicated step that weighs uncertainty, seriousness, conversational timing, humor suitability, and whether to ask before responding to a possible emotional cue.
6. **Durable memory is risky for inferred states.** Existing memory systems persist interaction-derived content. Affective hypotheses must not be written there as enduring user traits; explicit user corrections/preferences need a separately scoped consent design.
7. **Sensory permissions are fragmented.** Browser permission prompts, vision consent, device capability grants and operating-system indicators are separate. Do not add background capture or silently start a stream.
8. **Provider routing is not a substitute for affect reasoning.** Neural routing selects an advisory provider; it should receive a structured request only after deterministic privacy and consent gates.
9. **Evaluation corpus is absent.** There is no consented, representative, culturally appropriate dataset or validated benchmark for emotional/social interpretation. Do not publish accuracy claims until that exists.

## Proposed contracts

The AIS should pass **observations**, not claims about internal feelings:

```json
{
  "schemaVersion": "zearn.affect-observation.v1",
  "source": "conversation_text",
  "observedAt": "2026-11-29T00:00:00.000Z",
  "expiresAt": "2026-11-29T00:02:00.000Z",
  "observation": { "kind": "possible_frustration_cue", "evidence": ["user correction", "repeated failure"] },
  "interpretations": [
    { "label": "frustration", "confidence": 0.42 },
    { "label": "urgency", "confidence": 0.37 },
    { "label": "unknown", "confidence": 0.21 }
  ],
  "uncertainty": "high",
  "consent": { "modality": "text", "granted": true },
  "retention": "turn_only"
}
```

This is a shape proposal, not a claim that the current app already produces this data. Image/audio observations must additionally include an explicit capability grant, device/session scope, processing location, and an auditable consent revocation path. Emotion labels remain optional hypotheses; user feedback can correct or dismiss them.

## Recommended implementation sequence

The supplied ten phases are retained, with gates that avoid building unvalidated affect claims:

| Phase | Work | Exit gate |
|---|---|---|
| 1. Architecture and policy | This inventory; consent/threat model; schema contracts; baseline latency and resource measurements | Existing interfaces and gaps reviewed; no duplicate camera, voice, memory or device service introduced |
| 2. Facial movement signals | Research and select a maintained face-landmark option; on-device, user-initiated capture; expose landmarks/movements only | Permission, visible-active state, stop/revoke, low-light/occlusion handling, local processing and CPU/memory/latency checks pass; no identity recognition |
| 3. Voice and conversational signals | Reuse the current voice engine; separately measure transcription and optional acoustic features; never treat transcript/prosody as emotional truth | No background microphone use; unsupported browsers degrade cleanly; latency and retention measured |
| 4. Multimodal interpretation | Fuse expiring, source-labelled observations with conversational context; keep multiple hypotheses and contradictions | Calibration/abstention tests pass on consented data; users can correct; no sensitive attribute inference |
| 5. Social response and empathy | Add a small response policy for listening, clarification, acknowledgement, de-escalation and seriousness | Golden cases cover ambiguity, humor, distress, concentration and user correction; no forced emotion-mirroring |
| 6. Personality and humor | Versioned base principles plus scoped communication preferences; humor is optional and suppressible in serious context | Deterministic invariants remain stable; user preference changes are reversible and do not change security policy |
| 7. Memory | Store only explicit preferences or user-approved events with expiry, provenance, review and deletion | No inferred emotional labels become long-lived identity facts; per-user isolation and deletion tests pass |
| 8. Self-reflection | Record minimal quality signals and proposed improvements; route suggestions to review/evaluation | Reflection cannot edit production code, policy, model weights or core personality automatically |
| 9. Cross-device integration | Extend existing device capability grants to explicit camera/microphone scopes and revocation | Device indicator, expiry, revoke and pause behavior work on real owned devices |
| 10. Validation and deployment | Run consented evaluation, performance/security checks and staged deployment | Existing regression suite remains green; limitations and measured results are documented honestly |

## Non-negotiable safety and privacy boundaries

- Camera and microphone remain off until the user explicitly starts them; show a persistent active indicator and a one-action stop.
- Never perform face identification or infer sensitive attributes, medical conditions or stable personality from appearance or voice.
- Never describe a model inference as a known or true emotion. Prefer “I may be reading this wrong—does this feel frustrating?” when a cue is relevant.
- Process raw frames/audio locally where possible, discard them after the requested operation, and do not put them in chat, analytics, run-event or long-term memory records.
- Keep derived cues short-lived and scoped to their source. Require separate opt-in before any cross-session retention.
- Do not use affect outputs for high-stakes eligibility or enforcement decisions.
- Keep inference asynchronous and optional so a slow or unavailable perception component cannot hold up ordinary chat.
- Self-reflection may recommend evaluation work; it cannot rewrite code, security boundaries or the base personality.

## Phase 1 status

This assessment and integration sequence satisfy the architecture-design deliverable for Phase 1. They do not implement facial, emotional, vocal or personality inference and make no accuracy claim. The independent platform milestone in `PHASE1_RUN_EVENTS_ACTION_PAUSE.md` adds foundational operational records and a global execution pause; that work is a prerequisite for safe AIS experimentation, not an AIS implementation.

## Next technical research

Before selecting a face-landmark model or paralinguistic package, check current upstream documentation, licence, maintenance, browser/Windows support, network behavior, model size and measured resource use. In particular, compare local MediaPipe face-landmark options against the already-used MediaPipe Tasks Vision dependency, and treat Whisper as speech transcription only unless a separate, validated acoustic-feature method is selected.
