# PERSONAL AI CORE — GPT-6 mentor workflow and development roadmap

Status: working plan for branch `improve/runtime-contract`.
Date: 2026-12-27.

## 1. Operating model

GPT-6 is an external development mentor used through the ChatGPT conversation. It can help design modules, review code, generate candidate examples, explain failures, and design evaluations. It is not embedded in this repository, does not run inside the user's server, and does not transfer GPT-6 model weights.

The repository remains the source of truth for the user's code, model artifacts, datasets, and test results. Until a separately authorized integration exists, mentor contributions are transferred into the project deliberately by reviewed commits or manually curated training records. No paid model API is required for this workflow.

## 2. Current repository audit

The default branch is `main`. The current application is a Vite/TanStack React application with a browser-side inference engine under `src/lib/ultra`.

Observed facts in the current branch:

- `src/components/ultra/studio.tsx` loads `/ultra/tokenizer.json` and `/ultra/core.bin`, then performs local generation through `stepGenerate`.
- `src/lib/ultra/engine.ts` defines a compact Transformer inference path and a low-rank personal adapter.
- `src/lib/ultra/mind.ts` routes some requests to deterministic tools and a local answer library, and sends other prompts to the local neural engine.
- `trainOnChat()` currently collects adjacent user/assistant messages and trains the personal adapter on them. This is not a quality-controlled training dataset: an incorrect assistant answer can become a target.
- `src/lib/personal/runtime.ts` was a stub while the existing runtime test expected `solve`, `verifyMath`, and `findConflicts`. The branch restores that runtime contract and delegates intent planning to `planReply`.
- The current GitHub tree does not contain `public/ultra/core.bin` or `public/ultra/tokenizer.json`, although the UI requests them. A local/archive-only artifact may exist, but this repository snapshot alone cannot prove it. Do not claim that the on-device model loads until both artifacts are recovered and checksum-verified.
- `docs/ULTIMATE.md` describes a 760,960-parameter, 4-layer, 128-dimensional model. That is a useful compact prototype, not a model at GPT-6 capability.

## 3. Training data policy

Do not train on every conversation automatically.

Each candidate example must have:
- `prompt`: the user task, with secrets and unnecessary personal data removed;
- `target`: a reviewed, correct answer;
- `source`: human-reviewed, deterministic tool, documentation, or mentor-assisted;
- `status`: `candidate`, `approved`, or `rejected`;
- `reviewer`: who or what verified it;
- `created_at`: timestamp;
- `dataset_version`: immutable dataset version;
- optional task labels and evaluation notes.

Only `approved` records may enter a training run. Mentor-generated answers are candidates, not automatically ground truth. User corrections should be retained as feedback, but must be reviewed before they become training targets.

Keep train, validation, and test partitions separate. Deduplicate near-identical examples and prevent test examples from leaking into training. Never include API keys, passwords, session cookies, private keys, or raw authentication tokens in a dataset.

## 4. Evaluation gates

Every model or adapter change must be compared against a fixed baseline.

Minimum evaluation suite:
1. Runtime unit tests and type checking.
2. Held-out language and instruction-following examples.
3. Arithmetic/tool correctness tests.
4. Memory retrieval and contradictory-memory tests.
5. Hallucination/abstention tests for unsupported questions.
6. Regression tests for previously solved tasks.
7. Model artifact checksum and tokenizer compatibility checks.

Do not promote a new adapter just because training loss decreased. Promote only if held-out quality improves and critical regression tests do not deteriorate. Keep the previous adapter and a rollback path.

## 5. Development sequence

### Phase A — restore a trustworthy baseline
- Make the runtime API and tests agree.
- Recover the exact model and tokenizer artifacts used by the app.
- Run `npm run typecheck`, `npm test`, and `npm run lint` in the same environment used to build the app.
- Record baseline evaluation results.

### Phase B — separate runtime, memory, and learning
- Keep inference separate from memory retrieval and deterministic tools.
- Add an explicit feedback/approval step before a chat answer becomes a training target.
- Version adapters and datasets; preserve rollback artifacts.
- Make the UI report whether a reply came from a tool, memory, local model, or a mentor-assisted candidate.

### Phase C — improve model capability
- Measure the current model before selecting a larger open-weight model.
- Select a model compatible with available compute, license, language coverage, and deployment format.
- Use LoRA/QLoRA only when the hardware and model architecture support it.
- Distill reviewed examples and tool traces; do not represent this as copying GPT-6 weights.

### Phase D — reduce mentor dependence
- Build an evaluation set for each skill.
- Let the local model answer first.
- Route only low-confidence or unsupported tasks to a human/mentor review workflow.
- Promote improvements only after held-out evaluation.
- Keep the system fully usable without a mentor connection.

## 6. Non-goals and constraints

- No attempt to place third-party code or model weights inside GPT-6 infrastructure.
- No hidden or automatic external API calls.
- No automatic training on unreviewed private conversations.
- No claim of GPT-level capability based only on parameter count, training loss, or a successful demo.
- Preserve existing user data and working components; use feature branches and reversible commits.

## 7. Immediate next action

Recover the exact `core.bin` and `tokenizer.json` that match the metadata and checksum expected by `studio.tsx`. Then run the existing tests and typecheck in the project environment before changing the model or training pipeline.
