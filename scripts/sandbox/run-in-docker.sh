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

exec docker run --rm --init \
  --network none \
  --read-only \
  --cap-drop ALL \
  --security-opt no-new-privileges:true \
  --pids-limit 128 \
  --memory "${PERSONAL_AI_SANDBOX_MEMORY:-2g}" \
  --memory-swap "${PERSONAL_AI_SANDBOX_MEMORY:-2g}" \
  --cpus "${PERSONAL_AI_SANDBOX_CPUS:-2}" \
  --ulimit nofile=256:256 \
  --ulimit fsize=104857600:104857600 \
  --tmpfs /tmp:rw,noexec,nosuid,nodev,size=256m \
  --tmpfs /home/runner:rw,nosuid,nodev,size=64m,uid=10001,gid=10001 \
  --user 10001:10001 \
  --workdir /workspace \
  --mount "type=bind,src=$project_dir,dst=/workspace,rw" \
  "$image" "$@"
