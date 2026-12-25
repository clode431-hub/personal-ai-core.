#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -f .venv/bin/activate ]]; then
  source .venv/bin/activate
fi
if [[ ! -f .env ]]; then
  echo "Нет .env — сначала запустите ./scripts/install.sh"
  exit 1
fi
exec uvicorn main:app --host "${HOST:-127.0.0.1}" --port "${PORT:-8000}" --workers 1
