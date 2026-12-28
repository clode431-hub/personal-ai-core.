#!/usr/bin/env bash
# Start the model downloaded by scripts/models/bootstrap-local-ai.sh.
set -Eeuo pipefail

MODEL_PATH="${LLAMA_MODEL_PATH:-}"
if [ -z "$MODEL_PATH" ]; then
  for candidate in ./models/qwen3-1.7b/*.gguf ./models/qwen3-4b/*.gguf ./models/qwen3-8b/*.gguf ./models/qwen3-0.6b/*.gguf; do
    if [ -f "$candidate" ]; then MODEL_PATH="$candidate"; break; fi
  done
fi
if [ -z "$MODEL_PATH" ] || [ ! -f "$MODEL_PATH" ]; then
  echo "GGUF model not found. Run: MODEL_PROFILE=1.7b sh scripts/models/bootstrap-local-ai.sh" >&2
  exit 2
fi
if ! command -v llama-server >/dev/null 2>&1; then
  echo "llama-server not found. Run scripts/models/bootstrap-local-ai.sh or set LLAMA_SERVER_BIN." >&2
  exit 2
fi

export MODEL_PATH
export LLAMA_CTX_SIZE="${LLAMA_CTX_SIZE:-2048}"
export LLAMA_HOST="${LLAMA_HOST:-127.0.0.1}"
export LLAMA_PORT="${LLAMA_PORT:-8081}"
export LLAMA_THREADS="${LLAMA_THREADS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 2)}"
exec "$(dirname "$0")/../models/run-llama-server.sh"
