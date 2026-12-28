# Изолированное выполнение инженерных проектов

Этот runner — отдельный Docker-процесс, не исполняющий проект на host приложения. Он предназначен для disposable workspace и ограниченного набора компиляторов/runtime.

## Состав toolchain

Образ `personal-ai-toolchain` содержит Node.js/npm, Python 3, Java 17, GCC/G++, CMake/Ninja, Icarus Verilog и Verilator. Пакеты устанавливаются при сборке образа; выполнение контейнера не имеет сети.

## Сборка

```bash
docker build -t personal-ai-toolchain:latest -f docker/sandbox/Dockerfile .
```

## Запуск

```bash
bash scripts/sandbox/run-in-docker.sh ./workspace node --test src/main.test.js
scripts/sandbox/run-in-docker.sh ./workspace python3 -m unittest
mkdir -p ./workspace/.build && scripts/sandbox/run-in-docker.sh ./workspace g++ -std=c++20 -O2 -Wall -Wextra -o .build/program main.cpp
scripts/sandbox/run-in-docker.sh ./workspace iverilog -g2012 -s tiny8_cpu_tb -o .build/tb rtl/tiny8_cpu.sv sim/tiny8_cpu_tb.sv
```

Для Verilog затем запускай отдельную команду `vvp /tmp/tb` с тем же workspace, если бинарный файл лежит внутри него; временный каталог контейнера удаляется после каждого запуска, поэтому бинарные артефакты сохраняй в `.build/` внутри workspace. Например: `scripts/sandbox/run-in-docker.sh ./workspace vvp .build/tb`.

## Лимиты запуска

По умолчанию действует жёсткий wall-clock timeout 30 секунд. Его можно изменить через `PERSONAL_AI_SANDBOX_TIMEOUT` (1–9999 секунд), а также `PERSONAL_AI_SANDBOX_MEMORY` (например, `2g`) и `PERSONAL_AI_SANDBOX_CPUS` (например, `2`). Значения проходят строгую проверку до запуска Docker.

## Защита

- `--network none`: контейнер не имеет сетевого доступа.
- read-only root filesystem; writable только смонтированный workspace и ограниченные tmpfs.
- non-root UID, все Linux capabilities удалены, no-new-privileges включён.
- лимиты CPU, RAM, процессов, файловых дескрипторов и размера файлов.
- команды передаются как argv, не через shell; shell-команда из модели не принимается.
- если Docker или образ отсутствуют, runner завершается с ошибкой и не переключается на host execution.

## Ограничения

Это дополнительная граница изоляции, а не доказательство абсолютной безопасности. Docker использует общее ядро host; для публичного multi-tenant сервиса и особо враждебного кода предпочтительнее отдельная VM/microVM с усиленным профилем. Не монтируй Docker socket, host home, секреты, SSH-ключи или каталоги приложения. Не давай контейнеру сетевой доступ для установки зависимостей: сначала разрешай зависимости отдельным контролируемым fetch-шагом с allowlist и проверкой lockfile.

Текущий in-app `runProject()` остаётся fail-closed и не запускает код автоматически. Этот CLI runner является отдельной точкой исполнения; подключение его к приложению требует серверного job API, аутентификации, очереди, временных workspace, очистки и проверки ownership. Не включай исполнение в web request process напрямую.
