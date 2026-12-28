# Capability evaluation

PERSONAL AI CORE has two different kinds of evaluation. They must not be conflated.

## 1. Deterministic contract checks

Run the static capability contract suite with:

```bash
node --experimental-strip-types --test src/lib/personal/capability-eval.test.ts
```

The suite checks:
- routing of ordinary dialogue, web research, forecasting, hardware/RTL, programming languages, infrastructure stacks and game engines;
- language-specific engineering guidance for representative languages and toolchains;
- required prompt contracts for tests, source quality, uncertainty, media honesty, context handling, ecosystem architecture and hardware verification.
- per-domain scores for routing, language guidance and prompt contracts, so one strong category cannot hide a weak one.

These checks verify routing and instruction presence only. They do **not** measure model intelligence, factual accuracy, code execution success, visual understanding, search quality or forecast calibration.

## 2. Model behavior evaluation

A real model benchmark must call the configured inference endpoint with a held-out prompt set and score the generated answers against explicit rubrics. At minimum, maintain separate datasets for:
- Russian and multilingual dialogue, context retention and instruction following;
- source-grounded research, freshness, citation correctness and resistance to prompt injection;
- code generation across languages, compilation, unit tests, security and repair;
- app/game project completeness and reproducible builds;
- quantitative reasoning, forecasting accuracy and calibration;
- image, audio and video tasks, but only where the deployed model and tools actually support those modalities.

Record model ID, quantization, runtime parameters, prompt version, dataset version, hardware, latency, token usage, pass rate and failure categories. Keep validation and test prompts out of training. Report per-domain scores and confidence intervals; do not hide weak domains behind one aggregate score.

## Training gate

Do not claim a model has improved from LoRA training merely because training completed. Compare the base model and adapter on the same held-out benchmark, with identical inference settings. Reject an adapter that regresses safety, instruction following, language coverage or any critical domain beyond predeclared tolerances.

No model weights are trained by the deterministic contract suite. A real training run requires an approved dataset and a CUDA-capable runner.
