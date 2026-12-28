#!/usr/bin/env bash
set -Eeuo pipefail

# Run an existing project directory in a disposable, network-isolated container.
# No host execution fallback is permitted.
if [[ $# -lt 2 ]]; then
  echo "Usage: $0 PROJECT_DIR COMMAND [ARG ...]" >&2
  exit 64
fi
project_dir="$(cd "$1" && pwd -P)"
shift
if [[ ! -d "$project_dir" || "$project_dir" == "/" ]]; then
  echo "Invalid project directory." >&2
  exit 64
fi
if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required; refusing to execute on the host." >&2
  exit 69
fi
image="${PERSONAL_AI_SANDBOX_IMAGE:-personal-ai-toolchain:latest}"
memory="${PERSONAL_AI_SANDBOX_MEMORY:-2g}"
cpus="${PERSONAL_AI_SANDBOX_CPUS:-2}"
timeout_seconds="${PERSONAL_AI_SANDBOX_TIMEOUT:-30}"
if [[ ! "$memory" =~ ^[1-9][0-9]*(m|g)$ ]]; then
  echo "Invalid PERSONAL_AI_SANDBOX_MEMORY; use e.g. 512m or 2g." >&2
  exit 64
fi
if [[ ! "$cpus" =~ ^[1-9][0-9]*(\.[0-9]+)?$ ]]; then
  echo "Invalid PERSONAL_AI_SANDBOX_CPUS; use a positive number." >&2
  exit 64
fi
if [[ ! "$timeout_seconds" =~ ^[1-9][0-9]{0,3}$ ]]; then
  echo "Invalid PERSONAL_AI_SANDBOX_TIMEOUT; use 1..9999 seconds." >&2
  exit 64
fi
if ! command -v timeout >/dev/null 2>&1; then
  echo "GNU timeout is required; refusing to run without a hard wall-clock limit." >&2
  exit 69
fi
if ! docker image inspect "$image" >/dev/null 2>&1; then
  echo "Sandbox image '$image' is missing. Build docker/sandbox/Dockerfile first." >&2
  exit 69
fi

# Explicit command allowlist; never pass a shell string from the model.
case "$1" in
  node) ;;
  npm) ;;
  python3) ;;
  pytest) ;;
  javac) ;;
  java) ;;
  g++) ;;
  gcc) ;;
  cmake) ;;
  ninja) ;;
  iverilog) ;;
  vvp) ;;
  verilator) ;;
  make) ;;
  bash) echo "Interactive shells are not allowed." >&2; exit 64 ;;
  *) echo "Command is not allowlisted: $1" >&2; exit 64 ;;
esac

exec timeout --signal=TERM --kill-after=5s "${timeout_seconds}s" docker run --rm --init \
  --network none \
  --read-only \
  --cap-drop ALL \
  --security-opt no-new-privileges:true \
  --pids-limit 128 \
  --memory "$memory" \
  --memory-swap "$memory" \
  --cpus "$cpus" \
  --ulimit nofile=256:256 \
  --ulimit fsize=104857600:104857600 \
  --tmpfs /tmp:rw,noexec,nosuid,nodev,size=256m \
  --tmpfs /home/runner:rw,nosuid,nodev,size=64m,uid=10001,gid=10001 \
  --user 10001:10001 \
  --workdir /workspace \
  --mount "type=bind,src=$project_dir,dst=/workspace,rw" \
  "$image" "$@"
