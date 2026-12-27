#!/usr/bin/env bash
# Starts a real open foundation model for PERSONAL AI.
# The chat already calls this server through LLAMA_SERVER_URL.
# Compact on-device weights stay as a fallback; this does not replace them.
set -euo pipefail

MODEL_PATH="${LLAMA_MODEL_PATH:-./models/Qwen3-14B-Q5_K_M.gguf}"
HOST="${LLAMA_HOST:-127.0.0.1}"
PORT="${LLAMA_PORT:-8081}"
CTX="${LLAMA_CTX:-8192}"
THREADS="${LLAMA_THREADS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)}"

if [[ ! -f "$MODEL_PATH" ]]; then
  echo "Нет файла модели: $MODEL_PATH" >&2
  echo "Скачай GGUF, например Qwen3-14B-Q5_K_M, и положи в models/." >&2
  echo "Источник: https://huggingface.co/Qwen" >&2
  exit 1
fi

if ! command -v llama-server >/dev/null 2>&1; then
  echo "Не найден llama-server. Собери llama.cpp: https://github.com/ggml-org/llama.cpp" >&2
  exit 1
fi

echo "Модель: $MODEL_PATH"
echo "Адрес: http://$HOST:$PORT"
echo "В .env проекта: LLAMA_SERVER_URL=http://$HOST:$PORT"
exec llama-server \
  --model "$MODEL_PATH" \
  --host "$HOST" \
  --port "$PORT" \
  --ctx-size "$CTX" \
  --threads "$THREADS" \
  --n-gpu-layers "${LLAMA_GPU_LAYERS:-99}"
