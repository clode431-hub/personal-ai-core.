# PERSONAL AI CORE — CCN bootstrap and worker

## Current implementation boundary

This repository contains a worker prototype and a download-verification bootstrap.
It is **not yet a live public network**: there is no deployed coordinator, no
published torrent, no release bundle, and no global training service. Do not
invent a torrent/magnet link or checksum. A coordinator operator must deploy
the documented API and publish a release bundle plus its SHA-256 on a trusted
release channel before bootstrap can be used.

## Requirements

- Node.js 22 or newer for the worker.
- A coordinator with the CCN HTTPS endpoints described in
  [DISTRIBUTED_COMPUTE_NETWORK.md](DISTRIBUTED_COMPUTE_NETWORK.md).
- A participant identity and worker token issued by that coordinator.
- Explicit local opt-in. Create `ccn-consent.json` yourself:

```json
{ "participantId": "participant_0001", "enabled": true, "acceptedTermsVersion": "ccn-terms-v1" }
```

Use the exact participant ID assigned by the coordinator. Keep the token in an
environment variable or OS secret manager; never commit it to Git.

## Run the worker

Linux/macOS:
```sh
export CCN_COORDINATOR_URL="https://YOUR-CCN-HOST"
export CCN_PARTICIPANT_ID="YOUR_PARTICIPANT_ID"
export CCN_WORKER_TOKEN="YOUR_SECRET_TOKEN"
export CCN_CONSENT_FILE="./ccn-consent.json"
npm run ccn:worker
```

Windows PowerShell:
```powershell
$env:CCN_COORDINATOR_URL = "https://YOUR-CCN-HOST"
$env:CCN_PARTICIPANT_ID = "YOUR_PARTICIPANT_ID"
$env:CCN_WORKER_TOKEN = "YOUR_SECRET_TOKEN"
$env:CCN_CONSENT_FILE = ".\ccn-consent.json"
npm run ccn:worker
```

Stop with Ctrl+C. Set `enabled` to `false` in the local consent file to prevent
the next polling cycle from requesting work. The worker only supports fixed
declarative task handlers; it never executes task-supplied code or shell commands.

## Bootstrap via BitTorrent or HTTPS

The repository now includes a release workflow that packages the opt-in Companion,
creates a `.torrent` file and publishes a SHA-256 checksum on a prerelease. The
workflow has not yet produced a public release. Use only the exact asset URLs and
checksum shown on the official GitHub release page. Once a release bundle is
published, set the exact `.torrent` URL and SHA-256:

Linux/macOS:
```sh
export CCN_TORRENT_URL="https://RELEASE-HOST/ccn-worker.torrent"
export CCN_SHA256="REPLACE_WITH_64_HEX_SHA256_FROM_TRUSTED_RELEASE_PAGE"
bash scripts/ccn/bootstrap.sh
```

Windows PowerShell:
```powershell
$env:CCN_TORRENT_URL = "https://RELEASE-HOST/ccn-worker.torrent"
$env:CCN_SHA256 = "REPLACE_WITH_64_HEX_SHA256_FROM_TRUSTED_RELEASE_PAGE"
.\scripts\ccn\bootstrap.ps1
```

If no torrent is published, set `CCN_HTTPS_URL` to the HTTPS bundle URL instead.
Install aria2 for torrent downloads. Bootstrap checks SHA-256 and deliberately
does not extract or execute the downloaded archive. Inspect it before use.

## Platform notes

- Windows, Linux and macOS: Node worker prototype can run in a foreground terminal;
  service packaging and OS-specific resource telemetry are future work.
- Android: a foreground-compatible Termux package is a future task; no APK worker exists yet.
- iOS: no always-on background worker. App integration is limited to short foreground tasks.
- GPU: disabled; this worker performs CPU-only bounded tasks.
- Learning: this prototype validates/evaluates datasets; it does not train
  foundation-model weights or perform federated learning.
