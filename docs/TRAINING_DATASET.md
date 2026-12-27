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

## Training gate

Do not start a training run until all of these are available and verified:

1. Exact base-model artifact and SHA-256 checksum.
2. Matching tokenizer and architecture metadata.
3. Trainer implementation compatible with that architecture.
4. Approved dataset and immutable validation/test sets.
5. Baseline evaluation report and rollback copy of the current adapter.

A successful dataset check is not evidence of model improvement. Promote weights only after held-out evaluation shows improvement without critical regressions.
