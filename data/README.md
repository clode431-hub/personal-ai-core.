# Training corpus for PERSONAL AI CORE

Only reviewed, non-sensitive examples belong in this directory.

- `train.example.jsonl` is a format demonstration only. It is intentionally too small to train.
- Create `approved.jsonl` locally or in a private dataset store; do not commit personal conversations or secrets.
- Minimum gate: 32 approved train pairs and 4 approved validation pairs. This is only a technical minimum, not a quality target.
- For a useful assistant adapter, build a substantially larger, balanced corpus (for example 1,000–10,000 carefully reviewed examples) across Russian dialogue, instruction following, reasoning, coding, tool use, refusal/safety, and uncertainty calibration. Quality and coverage matter more than raw volume.
- Keep test examples held out and never pass them to the trainer.
- Keep source provenance, reviewer, dataset version and split on every record.

Run validation:

```bash
npm run dataset:check -- ./data/approved.jsonl
```

Run LoRA training on a CUDA-capable machine:

```bash
BASE_MODEL=Qwen/Qwen3-1.7B \
OUTPUT_DIR=adapters/personal-lora \
MAX_LENGTH=2048 \
NUM_EPOCHS=2 \
GRAD_ACCUM=8 \
LORA_RANK=16 \
LEARNING_RATE=0.0001 \
./scripts/train.sh ./data/approved.jsonl
```

The manually triggered GitHub Actions workflow `.github/workflows/train-adapter.yml` requires an owner-managed self-hosted runner labelled `gpu`. It does not run on ordinary GitHub-hosted free runners. The resulting adapter is an Actions artifact, not merged into base model weights.

Never claim that the model has been trained until the workflow completed successfully and the held-out evaluation passed.
