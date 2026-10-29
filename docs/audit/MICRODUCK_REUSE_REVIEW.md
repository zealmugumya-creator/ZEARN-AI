# MicroDuck reuse review for ZEARN

**Reviewed:** 2026-10-22
**Source:** user-provided `F:\microduck-main.zip` and upstream `pollen-robotics/microduck` documentation/issues.
**Disposition:** transfer engineering patterns; do not transplant robot-specific control or claim the detector is a general vision model.

## What the source actually does

- MicroDuck's main repository describes a small biped robot. Its movement policies are trained in the separate `microduck_rl` project with MuJoCo/PPO and exported to ONNX. They are sensor-to-action controllers, not conversational or general image-captioning models.
- The camera detector (`duck-detect`) is specifically a **one-class detector for finding other Microducks**, with 320×320 input and 2,100 candidate boxes, using an RKNN/NPU path (plus an ONNX path). `pet-detect` is an audio classifier for detecting head-scratching from microphone log-mel windows, not a camera model. Neither is a general-purpose ZEARN VLM. The README points to a separate repository for the RL policies.
- The source repository declares Apache License 2.0. This review did not copy source, models, datasets, weights, or documentation into ZEARN; therefore no third-party notice was added. Any future direct reuse must retain the license/attribution and identify changed files.
- The upstream issues page showed 18 open issues at review time. Relevant examples included skills not receiving live commands / phase information (#387, #388), fallback policy manifests not repairing after a failed fetch (#350), source timestamps for WebRTC streams (#220), and daemon token readability (#229). These are upstream project issues, not proof that ZEARN has the same bugs.

## Applicable patterns for ZEARN

1. Define an explicit sensor/model input-output contract, including frame timestamps/freshness, supported modalities, shape/limits, and the exact policy/model version. MicroDuck's detector comments specifically warn that RGB/BGR, letterboxing, and orientation must match training or accuracy degrades silently.
2. Validate model artifacts and declared input/output shape before activating a candidate; report incompatibility rather than quietly feeding data into a mismatched model.
3. Separate sensor capture, inference, and downstream actions. For ZEARN, image interpretation stays advisory; it must not imply identity recognition or trigger a consequential action without an explicit, separately authorized workflow.
4. Test a candidate against a repeatable fixture/simulator or held-out benchmark before promoting it. A successful inference/HTTP status is not an accuracy result.
5. Version and provenance-tag learned knowledge and skills; distinguish source-backed factual retrieval from model-weight training. ZEARN's current curiosity loop stores cited evidence but does not train or update model weights.

## ZEARN increment implemented from this review

Model-generated curiosity questions now pass through one bounded queue helper: only strings 3–200 characters long without control characters are accepted, duplicates are case-insensitive, additions per generation are capped, and the total queue remains at most 50. This reduces malformed or runaway queue growth. It does **not** validate factual correctness or create self-training; source citation/extractive checks remain the factual admission gate.

## Remaining adaptation work

- Build a vision fixture benchmark with known objects/scenes, required/forbidden claims, refusal cases, model ID, latency and resource measures. Compare ZEARN's compatible local models on-device; do not substitute the robot's task detector for a VLM without a demonstrated task fit.
- Introduce a versioned, evidence-backed reusable-skill candidate lifecycle with held-out evaluation and human promotion. No automatic source-code or production-model self-modification.
- If ZEARN later gains physical robot hardware, first design a separate simulated adapter and safety boundary. MicroDuck's 50 Hz motor-control loop, servo policy, and sim-to-real assumptions cannot safely be applied to ZEARN's web/server stack as-is.

## References

- [MicroDuck repository](https://github.com/pollen-robotics/microduck)
- [MicroDuck policy training repository](https://github.com/pollen-robotics/microduck_rl)
- [MicroDuck policy manifest](https://github.com/pollen-robotics/microduck/blob/main/docs/policy-manifest.md)
- [MicroDuck simulation design](https://github.com/pollen-robotics/microduck/blob/main/docs/design/simulation.md)
- [MicroDuck open issues](https://github.com/pollen-robotics/microduck/issues)
