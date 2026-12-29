#!/usr/bin/env bash
set -euo pipefail

# Downloads a user-selected, published CCN worker bundle via BitTorrent or HTTPS.
# The SHA-256 must come from the project's separately trusted release page.
TORRENT_URL="${CCN_TORRENT_URL:-}"
HTTPS_URL="${CCN_HTTPS_URL:-}"
EXPECTED_SHA256="${CCN_SHA256:-}"
OUTPUT="${CCN_OUTPUT:-ccn-worker-bundle.tar.gz}"

if [[ -z "$EXPECTED_SHA256" || ! "$EXPECTED_SHA256" =~ ^[a-fA-F0-9]{64}$ ]]; then
  echo "Set CCN_SHA256 to the 64-character SHA-256 from the trusted release page." >&2
  exit 2
fi
if [[ -n "$TORRENT_URL" ]]; then
  command -v aria2c >/dev/null 2>&1 || { echo "Install aria2 to use the torrent URL, or provide CCN_HTTPS_URL." >&2; exit 2; }
  aria2c --allow-overwrite=true --seed-time=0 --out="$OUTPUT" "$TORRENT_URL"
elif [[ -n "$HTTPS_URL" ]]; then
  command -v curl >/dev/null 2>&1 || { echo "curl is required for HTTPS fallback." >&2; exit 2; }
  curl --fail --location --proto '=https' --tlsv1.2 --output "$OUTPUT" "$HTTPS_URL"
else
  echo "Set CCN_TORRENT_URL or CCN_HTTPS_URL to a published bundle." >&2
  exit 2
fi

if command -v sha256sum >/dev/null 2>&1; then
  ACTUAL="$(sha256sum "$OUTPUT" | awk '{print $1}')"
else
  ACTUAL="$(shasum -a 256 "$OUTPUT" | awk '{print $1}')"
fi
if [[ "$ACTUAL" != "${EXPECTED_SHA256,,}" ]]; then
  rm -f "$OUTPUT"
  echo "SHA-256 mismatch; downloaded bundle removed." >&2
  exit 1
fi
echo "Verified bundle: $OUTPUT"
echo "Review its contents before extracting or running it."
