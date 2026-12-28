#!/bin/sh
# Download official Qwen3-1.7B Q4_K_M GGUF outside the Git repository.
set -eu

MODEL_DIR="${MODEL_DIR:-/opt/personal-ai/models/qwen3-1.7b}"
mkdir -p "$MODEL_DIR"

if ! command -v hf >/dev/null 2>&1; then
  echo "Hugging Face CLI not found. Install with: python3 -m pip install -U huggingface_hub" >&2
  exit 2
fi

hf download Qwen/Qwen3-1.7B-GGUF --include "*Q4_K_M.gguf" --local-dir "$MODEL_DIR"

set -- "$MODEL_DIR"/*Q4_K_M.gguf
if [ "$#" -ne 1 ] || [ ! -f "$1" ]; then
  echo "Expected exactly one Q4_K_M GGUF file in $MODEL_DIR." >&2
  exit 2
fi

echo "Model downloaded: $1"
if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "$1"
else
  shasum -a 256 "$1"
fi
echo "Keep the printed SHA-256 in your private deployment inventory; do not commit model weights."
