#!/bin/sh
# Fine-tunes an open base model on a reviewed dataset.
# Does not rewrite base weights and does not claim Claude/Astra/Grok quality.
set -eu
cd "$(dirname "$0")/.."
TRAINER="scripts/training/finetune-qwen.py"
DATASET="${1:-data/train.jsonl}"
if [ ! -f "$TRAINER" ]; then
  echo "Training is unavailable: $TRAINER is missing." >&2
  echo "No weights were changed." >&2
  exit 2
fi
if [ ! -f "$DATASET" ]; then
  echo "Dataset not found: $DATASET" >&2
  echo "Copy data/train.example.jsonl to data/train.jsonl and add approved pairs." >&2
  exit 2
fi
python3 "$TRAINER" "$DATASET"
