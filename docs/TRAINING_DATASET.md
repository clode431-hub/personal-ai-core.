# Reviewed training dataset

This repository does not currently contain a verified base model, tokenizer, or compatible trainer. This specification prepares a safe, auditable dataset; it does not train weights.

## JSONL record format

One JSON object per line:

```json
{"id":"example-0001","prompt":"User task without private data","target":"Reviewed correct answer","source":"human-reviewed","reviewer":"owner","status":"approved","split":"train","created_at":"2026-12-27T00:00:00Z","dataset_version":"v1","labels":["reasoning"]}
```

Required fields: `id`, `prompt`, `target`, `source`, `reviewer`, `status`, and `split`.

- Only `status: "approved"` records are accepted.
- `split` must be `train`, `validation`, or `test`.
- Keep the same or near-identical prompts in only one split. The validator detects exact normalized prompt leakage.
- Never add passwords, API keys, session cookies, private keys, or personal records that are not necessary for the task.
- A mentor-generated answer is a candidate until checked against reliable evidence or deterministic tests.
- Keep the test split immutable. Do not train on it or tune prompts against it.

## Validate

Run:

```bash
npm run dataset:check -- ./data/approved.jsonl
```

The validator checks JSONL syntax, required fields, approval status, duplicate IDs, split coverage, exact prompt leakage, and common credential patterns. It is a guardrail, not a guarantee that an answer is correct or that all secrets are detected.

## Training implementation

The LoRA trainer uses the tokenizer's native chat template. It masks user-prompt tokens with label value `-100`, so the loss is calculated on assistant response tokens only. It uses approved `train` records for gradients and approved `validation` records for checkpoint selection. The `test` split is not loaded by the trainer.

Minimums: 32 approved training pairs and 4 approved validation pairs. A CUDA GPU is required by the current training profile. The trainer refuses to proceed when the tokenizer has no chat template or when an answer cannot fit within `MAX_LENGTH`.

Example configuration:

```bash
BASE_MODEL=Qwen/Qwen3-1.7B \
OUTPUT_DIR=adapters/personal-lora \
MAX_LENGTH=2048 \
./scripts/train.sh ./data/approved.jsonl
```

Install training dependencies on the GPU machine:

```bash
python3 -m pip install torch transformers peft accelerate
```

The example dataset in this repository is deliberately too small to train. It is a schema example, not a training corpus.

## Training gate

Do not start a training run until all of these are available and verified:

1. Exact base-model artifact and SHA-256 checksum.
2. Matching tokenizer and architecture metadata.
3. Trainer implementation compatible with that architecture.
4. Approved dataset and immutable validation/test sets.
5. Baseline evaluation report and rollback copy of the current adapter.

A successful dataset check is not evidence of model improvement. Promote weights only after held-out evaluation shows improvement without critical regressions.
