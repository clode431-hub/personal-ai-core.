# CCN Coordinator Docker deployment

This stack runs PostgreSQL, the CCN coordinator and Caddy TLS reverse proxy.

## Requirements

- A Linux server with Docker Engine and Docker Compose plugin.
- A public DNS name (for example `ccn.example.com`) pointing to the server.
- Inbound TCP ports 80 and 443 allowed. Do not expose port 8787 or PostgreSQL publicly.

## Configure and launch

1. Copy `.env.ccn.example` to `.env` and set `CCN_DOMAIN` to your real DNS name.
2. Generate three independent secrets using `openssl rand -hex 32`; put them in `POSTGRES_PASSWORD`, `CCN_ENROLLMENT_SECRET`, and `CCN_ADMIN_SECRET`. Never commit `.env`; never commit generated secrets or credentials to the repository.
3. Start from the repository root:

```sh
docker compose --env-file .env -f compose.ccn.yml up -d --build
```

4. Check the public health endpoint:

```sh
curl -fsS https://YOUR-CCN-DOMAIN/health
```

Caddy obtains and renews the TLS certificate automatically after DNS and port routing are correct.

## Important database note

The SQL migration is mounted into PostgreSQL's initialization directory. It runs only when the `ccn-postgres` volume is first created. For an existing volume, apply the migration explicitly before starting the coordinator:

```sh
docker compose --env-file .env -f compose.ccn.yml exec -T db psql -U ccn -d ccn < migrations/0002_ccn.sql
```

Do not run the migration twice against an already initialized database.

## Enroll devices

Keep `CCN_ENROLLMENT_SECRET` private and distribute it only to people who intentionally enroll. Set on each device:

```sh
export CCN_COORDINATOR_URL="https://YOUR-CCN-DOMAIN"
export CCN_TERMS_VERSION="ccn-terms-v1"
npm run ccn:enroll
```

After enrollment, save the one-time worker token in the device's OS secret manager and set `CCN_PARTICIPANT_ID` and `CCN_WORKER_TOKEN` before running `npm run ccn:worker`.

## Queue tasks

The admin secret must remain server-side. Use it only from a trusted operator environment to call `POST /ccn/v1/admin/tasks`. Do not expose it in the app, torrent bridge, browser, or participant devices.

## Limitations

This deployment makes the coordinator reachable; it does not make the worker enforce a strict CPU/RAM quota, does not add GPU support, and does not enable arbitrary code execution. The worker handles only the fixed declarative task types already documented. The qBittorrent bridge remains a local opt-in integration and does not inject software into torrent contents. Back up the PostgreSQL volume and rotate secrets through a planned maintenance process.
