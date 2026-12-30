# PERSONAL AI

Личный AI-проект с интерфейсом для браузера и iPhone. Репозиторий содержит приложение, локальные инструменты, память, голосовой интерфейс и компактный экспериментальный inference engine.

**Статус модели:** подтверждённые базовые веса и токенизатор компактного ULTRA-ядра сейчас отсутствуют в Git-репозитории. Поэтому нельзя считать, что текущая сборка уже запускает полноценную языковую модель. Не путай экспериментальное ядро с foundation model уровня современных ассистентов.

## Запуск приложения

1. Node.js 22
2. `npm install`
3. `npm run dev`
4. Открыть http://127.0.0.1:8080

Голосовой dev-сервер использует `scripts/voice_server.py` и Piper. Если Piper недоступен, приложение использует браузерный запасной голос.

Для установки воспроизводимого серверного Piper runtime и русской модели Irina см. [docs/VOICE_DEPLOYMENT.md](docs/VOICE_DEPLOYMENT.md). Установка: `bash scripts/install-voice.sh`. Голосовая модель не хранится в Git.

## iOS IPA (неподписанный для sideload)

GitHub Actions автоматически собирает неподписанный IPA при пуше в main (если затронуты релевантные файлы) или по ручному запуску.

1. Перейди во вкладку **Actions** репозитория.
2. Выбери workflow **iOS unsigned IPA**.
3. Дождись успешного завершения (обычно 10–20 минут на macos-15 runner).
4. Открой run → внизу **Artifacts** → скачай `PERSONAL_AI_unsigned_IPA`.
5. Распакуй и установи IPA через Sideloadly, AltStore или аналогичный инструмент (требуется Apple ID, платный Developer аккаунт не нужен).

Приложение — нативная обёртка WKWebView вокруг статической сборки веб-интерфейса. Подпись не требуется для сборки; для установки на устройство используй sideloading инструмент.

Ручной запуск: Actions → iOS unsigned IPA → Run workflow.

## Аккаунты и авторизация

Настройка регистрации по email, подтверждения адреса, PostgreSQL и SMTP описана в [docs/AUTH_SETUP.md](docs/AUTH_SETUP.md). Страница входа доступна по адресу `/login`. Без серверных переменных авторизация остаётся закрытой, локальный режим не превращается в фиктивный аккаунт.

## Независимость AI Core

Архитектурный контракт независимости, ограничения внешних AI-провайдеров и критерии автономной работы описаны в [docs/INDEPENDENCE_ARCHITECTURE.md](docs/INDEPENDENCE_ARCHITECTURE.md). Этот документ фиксирует целевую архитектуру и отдельно указывает, что ещё не подтверждено реализацией.

## Более мощная серверная модель

Для отдельного серверного профиля подготовлена инструкция по Qwen3-4B GGUF и llama.cpp:

- [Установка и запуск Qwen3 / llama.cpp](docs/LLAMA_CPP_SETUP.md) — для текущего CPU-сервера сначала Qwen3-1.7B Q4; Qwen3-4B требует более мощной машины
- [Архитектура и дорожная карта](docs/GPT6_MENTORING_AND_ROADMAP.md)
- [Правила подготовки датасета](docs/TRAINING_DATASET.md)

GGUF не совместим с текущим кастомным форматом `core.bin`. Серверная модель запускается отдельно; чат подключается к ней через аутентифицированный серверный шлюз `src/lib/personal/model-gateway.ts`, если на сервере приложения задан `LLAMA_SERVER_URL`. Без доступного сервера используется резервный режим. Не переименовывай GGUF в `core.bin`.

## Изолированное выполнение кода

Для инженерных задач добавлен отдельный Docker toolchain (Node.js, Python, Java, C/C++, CMake, Icarus Verilog и Verilator). Сборка и запуск описаны в [ENGINEERING_SANDBOX.md](docs/ENGINEERING_SANDBOX.md). Это не включает автоматический запуск кода из web-процесса: in-app runner остаётся fail-closed до появления серверной очереди задач и отдельной VM/microVM границы.

## Исследование веб-страниц

Добавлен аутентифицированный HTML reader с лимитом размера, обработкой редиректов и предварительной DNS/IP-проверкой. Ограничения SSRF и необходимость egress proxy описаны в [RESEARCH_READER.md](docs/RESEARCH_READER.md). Это не headless browser и пока не обрабатывает PDF/Office.

## Community Compute Network (CCN)

Подготовлена архитектура добровольной распределённой сети вычислений:
[docs/DISTRIBUTED_COMPUTE_NETWORK.md](docs/DISTRIBUTED_COMPUTE_NETWORK.md).
Добавлены consent-first policy primitives, worker runtime с фиксированными обработчиками,
проверки безопасности и bootstrap для скачивания опубликованного bundle через BitTorrent
(aria2) либо HTTPS с обязательной проверкой SHA-256. Worker пока требует внешний
совместимый coordinator API и локальный файл согласия; сам координатор и torrent-релиз
ещё не развёрнуты. См. [инструкцию запуска CCN](docs/CCN_BOOTSTRAP.md).

## CCN Companion torrent release

An opt-in Companion package and prerelease workflow are now prepared:
[participant terms](docs/CCN_PARTICIPANT_TERMS.md),
[Companion quick start](docs/CCN_COMPANION_README.md), and
[release workflow](.github/workflows/ccn-release.yml). The package contains
only the foreground worker, enrollment and stop commands. It does not install
or start a background service. Create a tagged `ccn-v*` release to build the
archive, torrent metadata and SHA-256 checksum. No public torrent is available
until that release workflow succeeds. A live coordinator is still required
before devices can enroll or receive tasks.

## Yandex Cloud GPU deployment\n\nПодготовлен runbook для переноса приложения и локальной модели на Linux VM с GPU, шаблоны systemd, пример серверных переменных и read-only preflight: [docs/YANDEX_CLOUD_DEPLOYMENT.md](docs/YANDEX_CLOUD_DEPLOYMENT.md). Это подготовка, а не уже развёрнутая инфраструктура: GPU quota, ресурсы, домен, секреты и фактическая сборка проверяются в целевом аккаунте.\n\n## Обучение

Обучение базовой модели не выполняется из приложения. Для него нужны проверенная базовая модель, совместимый trainer, утверждённый датасет и измерения качества. Персональный адаптер — не обучение foundation model.


## CCN coordinator pilot

A standalone opt-in coordinator prototype and Postgres schema are available. See [CCN coordinator deployment](docs/CCN_COORDINATOR.md). It is not deployed publicly; it requires operator-managed secrets, PostgreSQL and HTTPS termination. Participant registration requires explicit acceptance of the current terms.

## CCN torrent-client integration

A local qBittorrent bridge now detects every newly added torrent job, regardless of content type, without modifying the torrent or downloaded files. Monitoring requires an explicit local confirmation; joining CCN remains a separate opt-in. See [CCN Torrent Bridge](docs/CCN_TORRENT_BRIDGE.md). Run with `npm run ccn:torrent-bridge` after configuring qBittorrent Web UI credentials.

## Deploy the CCN coordinator

A Docker Compose deployment bundle for PostgreSQL, the coordinator and automatic HTTPS via Caddy is available in [CCN_DEPLOYMENT_DOCKER.md](docs/CCN_DEPLOYMENT_DOCKER.md). It requires a Linux server, a DNS name pointing to that server, and operator-generated secrets. The stack is prepared in the repository but is not deployed until it is launched on a real server.
