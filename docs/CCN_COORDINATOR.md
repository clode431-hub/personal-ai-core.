# PERSONAL AI CORE — CCN coordinator deployment

## Prototype status

The repository now contains a standalone Node.js coordinator API and a Postgres
migration. It is an early pilot implementation, not a deployed public service.
It requires a real HTTPS reverse proxy/host and a Postgres database. Do not expose
the plain HTTP listener directly to the public internet.

## Requirements and start

- Node.js 22+
- PostgreSQL database; the root migration runner applies `migrations/0002_ccn.sql`
- TLS reverse proxy terminating HTTPS in front of the coordinator
- Three secrets, each at least 32 characters and kept outside Git

Linux/macOS example:

```sh
export DATABASE_URL="postgres://..."
export CCN_ENROLLMENT_SECRET="$(openssl rand -hex 32)"
export CCN_ADMIN_SECRET="$(openssl rand -hex 32)"
export CCN_TERMS_VERSION="ccn-terms-v1"
export CCN_PORT=8787
npm run db:migrate
npm run ccn:coordinator
```

The service exposes `/health` and the CCN API on port 8787 by default.
Configure the reverse proxy to forward only HTTPS requests to this service.
Set PostgreSQL TLS according to the provider's connection requirements.

## Enrol a participant

A device owner must explicitly accept the current terms. Registration requires
the out-of-band enrollment secret and returns a one-time worker token:

```sh
curl -X POST "https://YOUR-CCN-HOST/ccn/v1/participants/register" \
  -H "content-type: application/json" \
  -d '{"enrollmentKey":"YOUR_ENROLLMENT_SECRET","deviceKind":"desktop","label":"My desktop","enabled":true,"termsVersion":"ccn-terms-v1"}'
```

Keep `workerToken` in an OS secret manager or environment variable. Do not
store it in the repository. Create the local consent file as described in
[CCN_BOOTSTRAP.md](CCN_BOOTSTRAP.md), using the returned participant ID.

## Queue a task (operator only)

```sh
curl -X POST "https://YOUR-CCN-HOST/ccn/v1/admin/tasks" \
  -H "x-ccn-admin-secret: YOUR_ADMIN_SECRET" \
  -H "content-type: application/json" \
  -d '{"kind":"unit-test","payload":{"assertions":[{"left":2,"right":2}]},"maxRuntimeSeconds":10,"ttlSeconds":900}'
```

The API accepts only fixed task kinds and JSON payloads up to 256 KiB. Task
runtime is capped at 30 seconds; task TTL is capped at 24 hours. Payloads are
served only to the participant holding the active lease.

## Implemented endpoints

- `GET /health`
- `POST /ccn/v1/participants/register` — enrollment secret + explicit terms opt-in
- `POST /ccn/v1/participants/me/revoke` — revoke current participant consent
- `POST /ccn/v1/workers/heartbeat`
- `POST /ccn/v1/tasks/lease`
- `GET /ccn/v1/tasks/{id}/payload`
- `POST /ccn/v1/tasks/{id}/result`
- `POST /ccn/v1/admin/tasks` — operator-only task creation

## Security and known gaps

- Participant and lease bearer tokens are stored as SHA-256 hashes.
- Leases expire, are participant-bound and consumed once on successful result.
- Task kinds, payload size, result size and runtime are bounded.
- Revocation disables future work and invalidates outstanding leases.
- Use TLS at the reverse proxy; the coordinator itself currently speaks HTTP.
- This prototype has no web-based enrollment/consent UI, no automated secret
  rotation, no external result verifier or reputation system, and no high-availability
  queue. It has a basic in-process per-IP fixed-window limit of 120 requests/minute;
  it resets on restart and is not shared across replicas. Use reverse-proxy limits too. Protect enrollment/admin secrets and
  restrict administrative access at the proxy/firewall.
- The worker's current telemetry is approximate; do not treat it as a precise
  CPU quota enforcement mechanism. Local opt-out remains authoritative.
- Never send private prompts, credentials, personal files or confidential
  datasets to volunteer workers.


## Device enrollment CLI

After the coordinator is deployed behind HTTPS, a device owner can run:

```sh
export CCN_TERMS_VERSION="ccn-terms-v1"
npm run ccn:enroll
```

The CLI displays the prototype limits and requires the owner to type `YES` before registration. It writes only the local consent record with restrictive file permissions and displays the worker token once; store that token in an OS secret manager and provide it to the worker as `CCN_WORKER_TOKEN`. It never silently installs or starts the worker.


## Stop and revoke participation

Stop the worker on the device with:

```sh
npm run ccn:stop
```

The command disables the local consent file first. To also revoke the participant at the coordinator, provide `CCN_COORDINATOR_URL` and `CCN_WORKER_TOKEN` in the environment before running it. The command reports remote revocation only after the coordinator confirms `consentEnabled: false`. If the network is unavailable, local participation remains disabled and the remote status must be retried later.

The command does not kill a separately running worker process; stop that process with Ctrl+C or the relevant process manager. The worker checks local consent on each polling cycle and exits when it sees the disabled flag.

## Request rate limiting

The prototype coordinator applies an in-process fixed-window limit of 120 requests
per minute per remote IP address and returns HTTP 429 with a Retry-After header
when exceeded. This is a basic abuse guard, not a distributed limiter: counters
reset on restart and are not shared across replicas. Keep the service behind an
HTTPS reverse proxy or gateway with its own rate limits, connection limits, request
timeouts, and access controls before exposing it to the public internet.
