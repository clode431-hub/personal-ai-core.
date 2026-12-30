#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODEL_DIR="${WHISPER_MODEL_DIR:-$ROOT/models}"
MODEL_NAME="ggml-base.bin"
MODEL_URL="https://huggingface.co/ggerganov/whisper.cpp/resolve/main/$MODEL_NAME"

command -v curl >/dev/null 2>&1 || { echo "curl is required" >&2; exit 1; }

mkdir -p "$MODEL_DIR"

if [[ -f "$MODEL_DIR/$MODEL_NAME" ]]; then
  echo "Whisper model already exists: $MODEL_DIR/$MODEL_NAME"
  exit 0
fi

echo "Downloading Whisper model..."
curl --fail --location --retry 3 --output "$MODEL_DIR/$MODEL_NAME" "$MODEL_URL"
echo "Whisper model installed: $MODEL_DIR/$MODEL_NAME"
