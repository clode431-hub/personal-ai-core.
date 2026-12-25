#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> PERSONAL AI CORE — установка"
python3.12 -m venv .venv
source .venv/bin/activate
pip install -U pip
pip install -r requirements.txt

if [[ ! -f .env ]]; then
  cp .env.example .env
  SECRET=$(python -c "import secrets; print(secrets.token_urlsafe(48))")
  # Заменяем placeholder
  if grep -q "change-me" .env 2>/dev/null; then
    sed -i "s|change-me-to-a-long-random-secret-at-least-32-bytes|$SECRET|" .env
  else
    echo "PERSONAL_AI_SECRET=$SECRET" >> .env
  fi
  echo "Создан .env с новым секретом"
fi

mkdir -p data
echo "==> Готово. Активируйте окружение: source .venv/bin/activate"
echo "    Запуск:       ./scripts/run.sh"
echo "    Или:          uvicorn main:app --host 0.0.0.0 --port 8000 --workers 1"
