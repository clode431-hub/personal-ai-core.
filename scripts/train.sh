#!/bin/sh
# Training entry point. The trainer must be present before any model file can be changed.
set -eu
cd "$(dirname "$0")/.."
TRAINER="scripts/ultra_train.py"
if [ ! -f "$TRAINER" ]; then
  echo "Training is unavailable: $TRAINER is not present in this repository." >&2
  echo "No weights were changed. Restore the reviewed trainer and dataset before training." >&2
  exit 2
fi
python3 "$TRAINER" "${1:-400}" "${2:-0.003}"
