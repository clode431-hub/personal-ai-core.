#!/usr/bin/env bash
# Короткий демо-прогон на имеющемся корпусе (для проверки pipeline)
set -euo pipefail
cd "$(dirname "$0")/.."
source .venv/bin/activate 2>/dev/null || true

CORPUS="${1:-data/corpus/clean/science_clean.jsonl}"
OUT="${2:-runs/demo_$(date +%Y%m%d_%H%M%S)}"

python -m app.ai.core.trainer \
  --corpus "$CORPUS" \
  --out "$OUT" \
  --vocab-size 800 \
  --dim 64 --layers 2 --heads 4 --kv-heads 2 --hidden 176 \
  --max-len 64 \
  --steps 200 --batch 2 --block 32 \
  --lr 6e-4 --warmup 20 \
  --eval-every 50 --eval-batches 5

echo "Прогон завершён: $OUT"
echo "Лучший checkpoint: $OUT/best.npz"
