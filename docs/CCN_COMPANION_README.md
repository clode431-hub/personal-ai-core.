# PERSONAL AI CORE — CCN Companion

This is an opt-in volunteer compute client for the PERSONAL AI CORE prototype.

## Before you start

- Read `CCN_PARTICIPANT_TERMS.md` completely.
- Node.js 22 or newer is required.
- You need an HTTPS CCN coordinator address and a one-time enrollment key
  supplied by the coordinator operator.
- This package does not contain a coordinator, enrollment key, or worker token.
- Downloading or extracting the package does not start anything.

## Enrol and run

From this directory:

```sh
npm run enroll
```

The CLI asks you to type YES before registration. If you do not agree, enter
anything else and it exits without registering. After successful enrollment,
set the printed values in your environment:

```sh
export CCN_COORDINATOR_URL="https://YOUR-CCN-HOST"
export CCN_PARTICIPANT_ID="YOUR_PARTICIPANT_ID"
export CCN_WORKER_TOKEN="YOUR_SECRET_TOKEN"
npm run worker
```

Windows PowerShell:

```powershell
$env:CCN_COORDINATOR_URL = "https://YOUR-CCN-HOST"
$env:CCN_PARTICIPANT_ID = "YOUR_PARTICIPANT_ID"
$env:CCN_WORKER_TOKEN = "YOUR_SECRET_TOKEN"
npm run worker
```

The worker runs in the foreground. Ctrl+C stops it. To disable local consent
and request server-side revocation, set the same three environment variables
and run:

```sh
npm run stop
```

## Prototype limitations

CPU-only; GPU disabled. The current worker does not enforce a strict 5% CPU
ceiling or 256 MiB process-memory limit. It does not train foundation-model
weights. It only handles fixed, bounded JSON task types. See the terms file.

## Verify the archive

Verify the SHA-256 against the value published on the official release page
before extracting. Inspect the archive contents before running any command.
