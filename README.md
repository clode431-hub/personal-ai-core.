# PERSONAL AI CORE — единая сборка

Один проект, одна точка входа FastAPI и одна основная модель.

## Статус без преувеличений

- Основная модель: `runs/first_corpus_v1/best.npz`.
- Токенизатор: `runs/first_corpus_v1/tokenizer.json` (`vocab_size=2000`).
- Архитектура: decoder-only Transformer на NumPy: RMSNorm, RoPE, GQA, SwiGLU, weight tying, KV-cache.
- API: авторизация JWT/Argon2, диалоги, память, rate limit.
- Обучение: Trainer с checkpoint/resume, оценкой и LR schedule.
- На сервере до этой финальной упаковки прошли 20 unit/API тестов.
- Проверенная генерация технически работает, но выдаёт бессвязный текст. Это экспериментальная маленькая модель, не готовый разговорный ассистент и не аналог ChatGPT/Claude.

## Установка на Ubuntu 24.04 / Python 3.12

```bash
cd PERSONAL_AI_CORE
./scripts/install.sh
```

Установщик создаёт `.venv` и `.env` с новым JWT-секретом, если `.env` ещё нет.

## Запуск

По умолчанию сервер слушает только localhost:

```bash
./scripts/run.sh
```

Проверка:

```bash
curl http://127.0.0.1:8000/health
curl http://127.0.0.1:8000/
```

Для доступа извне задавайте `HOST=0.0.0.0` только при настроенном firewall и HTTPS/reverse proxy:

```bash
HOST=0.0.0.0 PORT=8000 ./scripts/run.sh
```

Не открывайте API напрямую в интернет без TLS, firewall и дополнительных мер защиты.

## Переменные окружения

- `PERSONAL_AI_SECRET` — обязательный JWT-секрет длиной не менее 32 байт.
- `PERSONAL_AI_MODEL` — путь к checkpoint; по умолчанию `runs/first_corpus_v1/best.npz`.
- `PERSONAL_AI_TOKENIZER` — путь к токенизатору; по умолчанию `runs/first_corpus_v1/tokenizer.json`.
- `PERSONAL_AI_DB` — путь к SQLite; по умолчанию `data/personal_ai.db`.
- `PERSONAL_AI_ALLOW_REGISTRATION=1` — временно включает публичную регистрацию. По умолчанию регистрация закрыта.
- `HOST` — адрес привязки; по умолчанию `127.0.0.1`.
- `PORT` — порт; по умолчанию `8000`.

`.env` не включён в архив. Не публикуйте секреты, базы с пользовательскими данными и SSH-ключи.

## Проверки

```bash
.venv/bin/python -m unittest discover -s tests -v
```

Для проверки фактической загрузки основной модели:

```bash
.venv/bin/python -c "from app.ai.service import load_ai; m,t=load_ai(); print(m.cfg); print(t.vocab_size)"
```

Для генерации:

```bash
.venv/bin/python -c "from app.ai.service import generate_reply; print(generate_reply('Привет! Расскажи о себе.'))"
```

`/health` проверяет API-процесс, а не качество модели.

## Обучение

Сначала подготовьте достаточно большой, проверенный по правам корпус. Не запускайте обучение на 5 документах из `science_clean.jsonl` как на полноценном обучении.

Новый прогон всегда пишите в новую папку:

```bash
.venv/bin/python -m app.ai.core.trainer \
  --corpus data/corpus/merged/corpus_v1.jsonl \
  --out runs/experiment_001 \
  --vocab-size 2000 --dim 128 --layers 3 --heads 4 \
  --kv-heads 2 --hidden 352 --max-len 128 \
  --steps 500 --batch 2 --block 64 --lr 6e-4 --warmup 50
```

Это только технический эксперимент, не рецепт качественного обучения. Для resume используйте ту же папку и те же параметры, затем добавьте `--resume` и увеличьте `--steps` согласно интерфейсу Trainer. Никогда не указывайте `runs/first_corpus_v1` как `--out` для нового обучения.

## API

- `POST /auth/register` — регистрация (только если `PERSONAL_AI_ALLOW_REGISTRATION=1`).
- `POST /auth/login` — получение JWT.
- `GET /auth/me` — текущий пользователь.
- `POST /conversations`, `GET /conversations`.
- `POST /conversations/{id}/messages`.
- `GET /conversations/{id}/messages`.
- `POST /memory`, `GET /memory`, `DELETE /memory/{id}`.

Все операции, кроме входа и регистрации, требуют `Authorization: Bearer <token>`.

## Данные и лицензии

Включён исходный merged JSONL-корпус из 14 документов, бинарные train/validation данные и индексы границ документов. Отчёт показывает, что у всех 14 записей отсутствует `license_status`; у 7 не указан язык. Поэтому корпус нельзя считать юридически проверенным или достаточным для серьёзного обучения. Сохраните происхождение данных и подтвердите права/условия каждого источника перед масштабированием.

## Архитектура

`main.py` — точка входа. Основная реализация находится в `app/ai/core/model.py`; старый модульный Transformer и старый tokenizer-wrapper, не используемые активным кодом, исключены из этой сборки. Stage1 checkpoint сохранён только как диагностический fallback, а не как вторая основная модель.

Подробные выводы аудита — в `REPORT.md`.
