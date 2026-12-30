#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODEL_DIR="${WHISPER_MODEL_DIR:-$ROOT/models}"
BIN_DIR="${WHISPER_BIN_DIR:-$ROOT/.local/bin}"
BUILD_DIR="${WHISPER_BUILD_DIR:-$ROOT/.cache/whisper.cpp}"
MODEL_NAME="ggml-base.bin"
MODEL_URL="https://huggingface.co/ggerganov/whisper.cpp/resolve/0b364b566045a405be7225ee1e415a073e04da77/$MODEL_NAME"
MODEL_SHA256="60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe"
WHISPER_COMMIT="96ec4d9823e9d0211944172da35f9f29134af990"

for tool in curl sha256sum git cmake; do
  command -v "$tool" >/dev/null 2>&1 || { echo "$tool is required" >&2; exit 1; }
done
if ! command -v c++ >/dev/null 2>&1 && ! command -v clang++ >/dev/null 2>&1; then
  echo "A C++ compiler is required" >&2
  exit 1
fi

mkdir -p "$MODEL_DIR" "$BIN_DIR" "$(dirname "$BUILD_DIR")"

MODEL_PATH="$MODEL_DIR/$MODEL_NAME"
if [[ -f "$MODEL_PATH" ]]; then
  printf '%s  %s\n' "$MODEL_SHA256" "$MODEL_PATH" | sha256sum --check --status || {
    echo "Existing Whisper model checksum mismatch: $MODEL_PATH" >&2
    exit 1
  }
else
  TEMP_MODEL="$MODEL_PATH.part"
  trap 'rm -f "$TEMP_MODEL"' EXIT
  echo "Downloading pinned Whisper base model..."
  curl --fail --location --retry 3 --output "$TEMP_MODEL" "$MODEL_URL"
  printf '%s  %s\n' "$MODEL_SHA256" "$TEMP_MODEL" | sha256sum --check
  mv "$TEMP_MODEL" "$MODEL_PATH"
  trap - EXIT
fi

if [[ ! -x "$BIN_DIR/whisper-cli" ]]; then
  if [[ ! -d "$BUILD_DIR/.git" ]]; then
    rm -rf "$BUILD_DIR"
    git init "$BUILD_DIR"
    git -C "$BUILD_DIR" remote add origin https://github.com/ggml-org/whisper.cpp.git
  fi
  git -C "$BUILD_DIR" fetch --depth 1 origin "$WHISPER_COMMIT"
  git -C "$BUILD_DIR" checkout --detach FETCH_HEAD
  cmake -S "$BUILD_DIR" -B "$BUILD_DIR/build" \
    -DCMAKE_BUILD_TYPE=Release \
    -DWHISPER_BUILD_TESTS=OFF \
    -DWHISPER_BUILD_EXAMPLES=ON
  cmake --build "$BUILD_DIR/build" --config Release --target whisper-cli --parallel
  install -m 0755 "$BUILD_DIR/build/bin/whisper-cli" "$BIN_DIR/whisper-cli"
fi

"$BIN_DIR/whisper-cli" --help >/dev/null
echo "Whisper installed."
echo "Binary: $BIN_DIR/whisper-cli"
echo "Model:  $MODEL_PATH"
echo "Set WHISPER_CPP_BIN=$BIN_DIR/whisper-cli if the project root is not the process working directory."
