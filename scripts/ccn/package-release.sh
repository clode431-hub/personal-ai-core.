#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT_DIR="${1:-$ROOT/dist/ccn}"
VERSION="${CCN_VERSION:-0.1.0}"
if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+([.-][A-Za-z0-9.-]+)?$ ]]; then
  echo "CCN_VERSION must be a safe semantic version (for example 0.1.0)." >&2
  exit 2
fi
STAGE="$OUT_DIR/stage"
BUNDLE="$OUT_DIR/personal-ai-core-ccn-companion-$VERSION.tar.gz"

for file in scripts/ccn/worker.mjs scripts/ccn/enroll.mjs scripts/ccn/stop.mjs; do
  test -s "$ROOT/$file" || { echo "Missing required file: $file" >&2; exit 1; }
done
test -s "$ROOT/docs/CCN_PARTICIPANT_TERMS.md"
mkdir -p "$OUT_DIR"
rm -rf "$STAGE"
mkdir -p "$STAGE/personal-ai-core-ccn-companion/scripts/ccn"
cp "$ROOT/scripts/ccn/worker.mjs" "$STAGE/personal-ai-core-ccn-companion/scripts/ccn/"
cp "$ROOT/scripts/ccn/enroll.mjs" "$STAGE/personal-ai-core-ccn-companion/scripts/ccn/"
cp "$ROOT/scripts/ccn/stop.mjs" "$STAGE/personal-ai-core-ccn-companion/scripts/ccn/"
cp "$ROOT/docs/CCN_PARTICIPANT_TERMS.md" "$STAGE/personal-ai-core-ccn-companion/CCN_PARTICIPANT_TERMS.md"
cp "$ROOT/docs/CCN_COMPANION_README.md" "$STAGE/personal-ai-core-ccn-companion/README.md"
cat > "$STAGE/personal-ai-core-ccn-companion/package.json" <<'JSON'
{
  "name": "personal-ai-core-ccn-companion",
  "private": true,
  "type": "module",
  "scripts": {
    "enroll": "node scripts/ccn/enroll.mjs",
    "worker": "node scripts/ccn/worker.mjs",
    "stop": "node scripts/ccn/stop.mjs"
  },
  "engines": { "node": ">=22" }
}
JSON
tar --sort=name --mtime='@0' --owner=0 --group=0 --numeric-owner -czf "$BUNDLE" -C "$STAGE" personal-ai-core-ccn-companion
rm -rf "$STAGE"
test -s "$BUNDLE"
echo "Created $BUNDLE"
