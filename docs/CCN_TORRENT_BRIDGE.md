# CCN Torrent Bridge

The first torrent-client integration monitors all newly added qBittorrent jobs, regardless of the downloaded content type. It uses qBittorrent's local Web API and detects torrent additions by info hash.

## What it does

- Watches the qBittorrent torrent list on a configurable interval.
- Detects newly added torrent jobs, including movies, games, music, archives and other files.
- Reports whether this device already has an active CCN consent record.
- Keeps monitoring state locally in `ccn-torrent-bridge.json`.

## What it does not do

- It does not alter torrent metadata or downloaded files.
- It does not inject binaries, scripts, or installers into other people's torrents.
- It does not execute downloaded content.
- It does not silently enroll a device or start the CCN worker.
- A torrent addition is not permission to use device resources. CCN enrollment and worker execution remain separate, explicit opt-ins.

## Run

Requires Node.js 22 and qBittorrent with its Web UI enabled and reachable locally.

Set environment variables:

- `QBITTORRENT_URL` — Web UI base URL, e.g. `http://127.0.0.1:8080`.
- `QBITTORRENT_USERNAME` and `QBITTORRENT_PASSWORD` — Web UI credentials.
- Optional: `CCN_BRIDGE_INTERVAL_MS` (5,000–120,000; default 15,000).
- Optional: `CCN_BRIDGE_STATE` and `CCN_CONSENT_FILE` for local paths.

Then run:

```bash
npm run ccn:torrent-bridge
```

The bridge asks for `YES` before monitoring. It scans existing torrents on first run and reports only additions after that. Stop with Ctrl+C.

To participate in CCN, separately run `npm run ccn:enroll`, review the participant terms, and provide the coordinator details. The worker is started separately with `npm run ccn:worker`.

This first adapter supports qBittorrent only. It does not make CCN appear inside every public torrent swarm; it integrates with the local torrent client on a device where the bridge is installed.
