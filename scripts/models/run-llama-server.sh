#!/bin/sh
# Run a local llama.cpp OpenAI-compatible inference server.
# Usage: MODEL_PATH=/absolute/path/model.gguf sh scripts/models/run-llama-server.sh
set -eu

if [ -z "${MODEL_PATH:-}" ]; then
  echo "MODEL_PATH is required (path to a verified .gguf file)." >&2
  exit 2
fi
if [ ! -f "$MODEL_PATH" ]; then
  echo "Model file not found: $MODEL_PATH" >&2
  exit 2
fi

LLAMA_SERVER_BIN="${LLAMA_SERVER_BIN:-llama-server}"
if ! command -v "$LLAMA_SERVER_BIN" >/dev/null 2>&1; then
  echo "llama-server not found. Build/install llama.cpp and set LLAMA_SERVER_BIN." >&2
  exit 2
fi

LLAMA_HOST="${LLAMA_HOST:-127.0.0.1}"
LLAMA_PORT="${LLAMA_PORT:-8081}"
LLAMA_CTX_SIZE="${LLAMA_CTX_SIZE:-2048}"
LLAMA_PARALLEL="${LLAMA_PARALLEL:-1}"
LLAMA_BATCH_SIZE="${LLAMA_BATCH_SIZE:-256}"
LLAMA_UBATCH_SIZE="${LLAMA_UBATCH_SIZE:-128}"
LLAMA_THREADS="${LLAMA_THREADS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 2)}"

case "$LLAMA_PORT" in
  ''|*[!0-9]*) echo "LLAMA_PORT must be numeric." >&2; exit 2 ;;
esac
case "$LLAMA_CTX_SIZE" in
  ''|*[!0-9]*) echo "LLAMA_CTX_SIZE must be numeric." >&2; exit 2 ;;
esac
case "$LLAMA_THREADS" in
  ''|*[!0-9]*) echo "LLAMA_THREADS must be numeric." >&2; exit 2 ;;
esac
case "$LLAMA_PARALLEL" in
  ''|*[!0-9]*) echo "LLAMA_PARALLEL must be numeric." >&2; exit 2 ;;
esac
case "$LLAMA_BATCH_SIZE" in
  ''|*[!0-9]*) echo "LLAMA_BATCH_SIZE must be numeric." >&2; exit 2 ;;
esac
case "$LLAMA_UBATCH_SIZE" in
  ''|*[!0-9]*) echo "LLAMA_UBATCH_SIZE must be numeric." >&2; exit 2 ;;
esac
if [ "$LLAMA_PORT" -lt 1 ] || [ "$LLAMA_PORT" -gt 65535 ] || [ "$LLAMA_CTX_SIZE" -lt 512 ] || [ "$LLAMA_THREADS" -lt 1 ] || [ "$LLAMA_PARALLEL" -lt 1 ] || [ "$LLAMA_BATCH_SIZE" -lt 1 ] || [ "$LLAMA_UBATCH_SIZE" -lt 1 ]; then
  echo "Port, context size, or thread count is outside the supported range." >&2
  exit 2
fi

set -- --model "$MODEL_PATH" --host "$LLAMA_HOST" --port "$LLAMA_PORT" --ctx-size "$LLAMA_CTX_SIZE" --threads "$LLAMA_THREADS" --parallel "$LLAMA_PARALLEL" --batch-size "$LLAMA_BATCH_SIZE" --ubatch-size "$LLAMA_UBATCH_SIZE" --jinja
if [ -n "${LLAMA_API_KEY:-}" ]; then
  set -- "$@" --api-key "$LLAMA_API_KEY"
fi

echo "Starting llama.cpp at http://$LLAMA_HOST:$LLAMA_PORT"
echo "Model: $MODEL_PATH"
echo "Context: $LLAMA_CTX_SIZE; threads: $LLAMA_THREADS; parallel slots: $LLAMA_PARALLEL"
if [ "$LLAMA_HOST" = "0.0.0.0" ]; then
  echo "WARNING: public interface binding requested; place behind TLS and authentication." >&2
fi
exec "$LLAMA_SERVER_BIN" "$@"
