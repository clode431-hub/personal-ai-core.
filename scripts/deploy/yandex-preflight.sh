#!/usr/bin/env bash
# Read-only preflight for a fresh Yandex Cloud Linux VM.
set -Eeuo pipefail

fail=0
info() { printf '[INFO] %s\n' "$*"; }
warn() { printf '[WARN] %s\n' "$*"; }
bad() { printf '[FAIL] %s\n' "$*"; fail=1; }

info "Host: $(hostname)"
info "Kernel: $(uname -srmo)"
if [ -r /etc/os-release ]; then . /etc/os-release; info "OS: ${PRETTY_NAME:-unknown}"; fi
info "CPU threads: $(getconf _NPROCESSORS_ONLN 2>/dev/null || echo unknown)"
if command -v free >/dev/null 2>&1; then free -h; else warn "free is unavailable"; fi
if command -v df >/dev/null 2>&1; then df -h /; fi

if command -v nvidia-smi >/dev/null 2>&1; then
  info "NVIDIA GPU detected:"
  nvidia-smi --query-gpu=name,memory.total,driver_version,power.limit --format=csv,noheader || warn "nvidia-smi exists but GPU query failed"
else
  warn "No nvidia-smi found. This VM may be CPU-only or NVIDIA drivers are not installed."
fi

for bin in git curl ca-certificates; do
  if command -v "$bin" >/dev/null 2>&1 || [ "$bin" = ca-certificates ] && dpkg-query -W -f=''${Status}'' ca-certificates 2>/dev/null | grep -q 'install ok installed'; then
    info "$bin: available"
  else
    warn "$bin: missing"
  fi
done

if command -v node >/dev/null 2>&1; then
  node --version
  major="$(node -p 'Number(process.versions.node.split(".")[0])')"
  [ "$major" -ge 22 ] || bad "Node.js 22+ is required (found $(node --version))."
else
  bad "Node.js 22+ is not installed."
fi
if command -v npm >/dev/null 2>&1; then npm --version; else bad "npm is missing."; fi
if command -v docker >/dev/null 2>&1; then docker --version; else warn "Docker is optional for the first host deployment."; fi

if [ "$fail" -ne 0 ]; then
  echo "Preflight found blocking requirements."
  exit 1
fi
echo "Preflight completed. Review GPU/VRAM, RAM and disk output before selecting a model."
