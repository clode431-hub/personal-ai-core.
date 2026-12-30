#!/usr/bin/env bash
set -euo pipefail

IMAGE_NAME="personal-ai-toolchain"
DOCKERFILE_DIR="$(cd "$(dirname "$0")" && pwd)"

if ! command -v docker &>/dev/null || ! docker info &>/dev/null; then
  echo "Error: Docker unavailable." >&2
  exit 1
fi

echo "Building ${IMAGE_NAME}..."
docker build --tag "${IMAGE_NAME}" --file "${DOCKERFILE_DIR}/Dockerfile" "${DOCKERFILE_DIR}"
echo "Image ${IMAGE_NAME} built."
