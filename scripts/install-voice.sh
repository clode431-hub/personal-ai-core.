#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VOICE_DIR="${PIPER_VOICE_DIR:-$ROOT/voices}"
VENV_DIR="${PIPER_VENV_DIR:-$ROOT/.venv-voice}"
MODEL_NAME="ru_RU-irina-medium.onnx"
MODEL_URL="https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/ru/ru_RU/irina/medium/$MODEL_NAME"
CONFIG_URL="${MODEL_URL}.json"
EXPECTED_SHA256="8ff38212d23da300bbe3705c645e6e5b9475f0bfde01558eb17813e22acaaaaa"

command -v python3 >/dev/null 2>&1 || { echo "python3 is required" >&2; exit 1; }
command -v curl >/dev/null 2>&1 || { echo "curl is required" >&2; exit 1; }
command -v sha256sum >/dev/null 2>&1 || { echo "sha256sum is required" >&2; exit 1; }

mkdir -p "$VOICE_DIR"
python3 -m venv "$VENV_DIR"
"$VENV_DIR/bin/python" -m pip install --upgrade pip
"$VENV_DIR/bin/python" -m pip install -r "$ROOT/requirements-voice.txt"

MODEL_TMP="$VOICE_DIR/$MODEL_NAME.tmp"
CONFIG_TMP="$VOICE_DIR/$MODEL_NAME.json.tmp"
trap 'rm -f "$MODEL_TMP" "$CONFIG_TMP"' EXIT

curl --fail --location --retry 3 --output "$MODEL_TMP" "$MODEL_URL"
printf '%s  %s\n' "$EXPECTED_SHA256" "$MODEL_TMP" | sha256sum --check --status || {
  echo "Piper voice model SHA-256 mismatch" >&2
  exit 1
}
curl --fail --location --retry 3 --output "$CONFIG_TMP" "$CONFIG_URL"
python3 -m json.tool "$CONFIG_TMP" >/dev/null

mv "$MODEL_TMP" "$VOICE_DIR/$MODEL_NAME"
mv "$CONFIG_TMP" "$VOICE_DIR/$MODEL_NAME.json"
echo "Piper runtime installed."
echo "PIPER_PYTHON=$VENV_DIR/bin/python"
echo "PIPER_VOICE=$VOICE_DIR/$MODEL_NAME"
