#!/usr/bin/env bash
set -euo pipefail

# Setup Piper TTS for Personal AI Core
# Usage: ./scripts/setup-piper.sh

VOICE_DIR="${PIPER_VOICE_DIR:-/workspace/voices}"
VOICE_FILE="${VOICE_DIR}/ru_RU-irina-medium.onnx"
VOICE_URL="https://huggingface.co/rhasspy/piper-voices/resolve/main/ru/ru_RU/irina/medium/ru_RU-irina-medium.onnx"

echo "Setting up Piper TTS..."

# Install piper-tts if not present
if ! python3 -c "import piper" 2>/dev/null; then
  echo "Installing piper-tts..."
  pip3 install piper-tts
fi

# Download voice model if not present
if [[ ! -f "$VOICE_FILE" ]]; then
  echo "Downloading voice model..."
  mkdir -p "$VOICE_DIR"
  curl -L -o "$VOICE_FILE" "$VOICE_URL"
  curl -L -o "${VOICE_FILE}.json" "${VOICE_URL}.json"
fi

echo "Piper setup complete."
echo "Voice model: $VOICE_FILE"
echo "Set PIPER_VOICE=$VOICE_FILE to use."
