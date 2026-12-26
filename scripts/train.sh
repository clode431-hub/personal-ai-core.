#!/bin/sh
# Retrain the on-device transformer from scratch. Copies the previous core.bin aside.
# Usage: sh scripts/train.sh [steps] [learning_rate]
set -e
cd "$(dirname "$0")/.."
python3 scripts/ultra_train.py "${1:-400}" "${2:-0.003}"
