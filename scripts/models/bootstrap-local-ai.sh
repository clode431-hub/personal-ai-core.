#!/usr/bin/env bash
# Bootstrap a real local foundation model for PERSONAL AI CORE.
# Default is deliberately conservative; choose a larger profile only on suitable hardware.
set -Eeuo pipefail

PROFILE="${MODEL_PROFILE:-1.7b}"
MODEL_ROOT="${MODEL_ROOT:-$PWD/models}"
LLAMA_CPP_DIR="${LLAMA_CPP_DIR:-$HOME/llama.cpp}"
MODEL_DIR="$MODEL_ROOT/qwen3-$PROFILE"
CTX_SIZE="${LLAMA_CTX_SIZE:-2048}"
PORT="${LLAMA_PORT:-8081}"
HOST="${LLAMA_HOST:-127.0.0.1}"
THREADS="${LLAMA_THREADS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 2)}"

case "$PROFILE" in
  0.6b) REPO="Qwen/Qwen3-0.6B-GGUF"; EXPECT="*Q4_K_M.gguf" ;;
  1.7b) REPO="Qwen/Qwen3-1.7B-GGUF"; EXPECT="*Q4_K_M.gguf" ;;
  4b)   REPO="Qwen/Qwen3-4B-GGUF"; EXPECT="*Q4_K_M.gguf" ;;
  8b)   REPO="Qwen/Qwen3-8B-GGUF"; EXPECT="*Q4_K_M.gguf" ;;
  14b)  REPO="Qwen/Qwen3-14B-GGUF"; EXPECT="*Q4_K_M.gguf" ;;
  32b)  REPO="Qwen/Qwen3-32B-GGUF"; EXPECT="*Q4_K_M.gguf" ;;
  *) echo "Unsupported MODEL_PROFILE=$PROFILE (use 0.6b, 1.7b, 4b, 8b, 14b or 32b)." >&2; exit 2 ;;
esac

for cmd in git cmake c++ python3; do
  command -v "$cmd" >/dev/null 2>&1 || {
    echo "Missing dependency: $cmd. Install git, cmake, a C++ compiler and Python 3." >&2
    exit 2
  }
done

if ! command -v hf >/dev/null 2>&1; then
  python3 -m pip install --user -U huggingface_hub
  export PATH="$HOME/.local/bin:$PATH"
fi
command -v hf >/dev/null 2>&1 || { echo "Hugging Face CLI (hf) is unavailable on PATH." >&2; exit 2; }

mkdir -p "$MODEL_DIR"
set -- "$MODEL_DIR"/*.gguf
if [ "$#" -eq 1 ] && [ -f "$1" ]; then
  MODEL_PATH="$1"
else
  echo "Downloading $REPO Q4_K_M into $MODEL_DIR"
  hf download "$REPO" --include "$EXPECT" --local-dir "$MODEL_DIR"
  set -- "$MODEL_DIR"/*.gguf
  [ "$#" -eq 1 ] && [ -f "$1" ] || {
    echo "Expected exactly one GGUF file after download; inspect $MODEL_DIR." >&2
    exit 2
  }
  MODEL_PATH="$1"
fi

if [ ! -x "$LLAMA_CPP_DIR/build/bin/llama-server" ]; then
  if [ ! -d "$LLAMA_CPP_DIR/.git" ]; then
    git clone https://github.com/ggml-org/llama.cpp "$LLAMA_CPP_DIR"
  else
    git -C "$LLAMA_CPP_DIR" pull --ff-only
  fi
  cmake -S "$LLAMA_CPP_DIR" -B "$LLAMA_CPP_DIR/build" -DCMAKE_BUILD_TYPE=Release
  cmake --build "$LLAMA_CPP_DIR/build" --config Release -j "$THREADS" --target llama-server
fi

echo "Model file:"
if command -v sha256sum >/dev/null 2>&1; then sha256sum "$MODEL_PATH"; else shasum -a 256 "$MODEL_PATH"; fi
echo "Launching local inference. Keep this process running."
export MODEL_PATH LLAMA_HOST="$HOST" LLAMA_PORT="$PORT" LLAMA_CTX_SIZE="$CTX_SIZE" LLAMA_THREADS="$THREADS"
export LLAMA_SERVER_BIN="$LLAMA_CPP_DIR/build/bin/llama-server"
exec "$(dirname "$0")/run-llama-server.sh"
