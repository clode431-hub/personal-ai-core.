# Yandex Cloud deployment runbook

Status: deployment-ready preparation, **not a live deployment**. No cloud resources, credentials, DNS records, model weights or grant funds are created or consumed by these files.

## Target architecture

Use one Linux VM initially, with persistent block storage and a GPU attached if the approved grant quota supports it:

- **App/API**: this repository, Node.js 22+, production Nitro server output.
- **Inference**: a separately supervised `llama-server` process from llama.cpp, listening only on loopback (`127.0.0.1:8081`).
- **Database**: PostgreSQL on private loopback or a managed/private database. Do not expose port 5432 publicly.
- **Persistent data**: separate data disk mounted at `/srv/personal-ai`; keep model files, voice models, database backups and runtime logs out of the Git checkout.
- **Edge**: HTTPS reverse proxy (Caddy or Nginx) on ports 80/443. Do not proxy the raw llama.cpp port to the public internet.
- **Optional later workers**: Whisper.cpp, Piper, engineering sandbox and background task worker. Keep the first migration small; enable each service only after its health check and resource limits are verified.

The app's authenticated model gateway already expects `LLAMA_SERVER_URL`, `LLAMA_MODEL` and optional `LLAMA_API_KEY`. It must point to the local sidecar, not to a browser-visible endpoint.

## Grant and capacity strategy

Treat 50,000 ₽ as a finite pilot envelope unless the grant letter explicitly says it is cloud credits. Confirm the currency, expiry, eligible services, GPU quota, VAT/tax treatment and whether persistent disks, public IPs, snapshots and outbound traffic are covered before provisioning.

Prioritize **GPU inference time and persistent disk**, not an oversized always-on CPU VM. Keep the VM stopped when the GPU is not needed if the grant terms permit it. Set a hard budget alert and a daily spend ceiling in the cloud billing console before creating a GPU instance. GPU instances can consume a small grant quickly.

Model sizing is a starting point, not a promise of speed or quality:
- 8B Q4: practical first serious baseline; target 12–16 GB VRAM to leave runtime/KV-cache headroom.
- 14B Q4: evaluate on 20–24 GB VRAM or more, depending on context and concurrency.
- 32B Q4: usually requires 24–32 GB+ VRAM for Q4 inference with useful context; do not select it without measured fit.
- LoRA/QLoRA training is a separate phase. Do not spend the pilot budget on training before inference and evaluation baselines exist.

Do not assume the grant can buy or rent a particular GPU. Verify the actual Yandex Cloud GPU family, zone availability, quota, price and disk limits in the console for the approved billing account. If GPU quota is unavailable, deploy the app/API/database first and leave inference on a separately provisioned GPU host later.

## Yandex GPU availability and quota gate

The current Yandex Cloud documentation lists NVIDIA Tesla T4 (16 GB), T4i (24 GB), Tesla V100 (32 GB) and A100 (80 GB) GPU options, subject to platform, zone and account quota. GPU VM quotas may be zero by default, so an approved grant does **not** by itself prove that GPU VM creation is enabled. Confirm the exact GPU quota and availability with the grant/account manager before planning a production cutover.

Official references (re-check before provisioning because offerings and quotas change):
- GPU types and quota: https://yandex.cloud/ru/docs/compute/concepts/gpus
- VM platforms and per-GPU CPU/RAM configurations: https://yandex.cloud/ru/docs/compute/concepts/vm-platforms
- Creating a GPU VM and supported GPU images: https://yandex.cloud/ru/docs/compute/operations/vm-create/create-vm-with-gpu
- Compute pricing and stopped-VM billing: https://yandex.cloud/en/docs/compute/pricing
- Quotas and limits: https://yandex.cloud/ru/docs/overview/concepts/quotas-limits

For this project, compare T4i 24 GB and V100 32 GB as practical inference candidates if quota and price allow; A100 80 GB is a higher-end option but must be evaluated against the grant's real budget. T4 16 GB can run a smaller quantized model, but leaves less room for long context and concurrency. The best choice depends on hourly price, guaranteed uptime, VRAM, CPU/RAM, zone availability and total storage/network costs. Do not select solely by GPU name.

## Before provisioning

1. Confirm grant terms and available Yandex Cloud GPU quota in the approved folder.
2. Select a region/zone where the chosen GPU is available.
3. Start with a Linux image supported by Yandex Cloud GPU drivers (Ubuntu 22.04/24.04 after checking the current GPU image/driver guide).
4. Prefer at least 8 vCPU and 32 GB RAM for the app, database, voice and model orchestration around an 8B inference service; size GPU VRAM independently.
5. Attach a persistent data disk. Keep at least 100 GB free initially for the checkout, model weights, voice assets, logs and backups. Increase for multiple models or datasets.
6. Restrict SSH to an administrator IP/VPN. Publicly expose only 80/443. Do not open 8081, 5432, Whisper or Piper ports.
7. Add a budget alert and resource labels before creating billable resources.

Run the read-only inventory on the new VM:

```bash
bash scripts/deploy/yandex-preflight.sh
```

Save its output with the deployment notes. It reports CPU, RAM, root disk, Node and NVIDIA GPU/VRAM when drivers are available.

## Install application prerequisites

On Ubuntu, install Git, build tools, Python 3, CMake and Node.js 22 using the current official NodeSource/Node.js instructions. Install NVIDIA drivers using the current Yandex Cloud GPU guide for the selected image; do not install a random CUDA driver version. Reboot after driver installation if required, then verify `nvidia-smi`.

Example packages (Node.js 22 is installed separately):

```bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates build-essential cmake python3 python3-venv   pkg-config libssl-dev postgresql-client
```

Clone the repository into a stable application directory and pin the exact tested commit before production:

```bash
sudo mkdir -p /opt/personal-ai
sudo chown "$USER":"$USER" /opt/personal-ai
git clone https://github.com/clode431-hub/personal-ai-core..git /opt/personal-ai/app
cd /opt/personal-ai/app
git checkout main
git rev-parse HEAD
npm ci
```

The repository name includes a trailing dot; the double dot before `.git` in the clone URL is intentional.

## Persistent directories and permissions

```bash
sudo mkdir -p /srv/personal-ai/{models,voices,whisper,backups,logs,workspace}
sudo chown -R "$USER":"$USER" /srv/personal-ai
chmod 700 /srv/personal-ai /srv/personal-ai/backups
```

Mount the attached Yandex disk at `/srv/personal-ai` using its UUID in `/etc/fstab` before downloading weights. Verify the mount with `findmnt /srv/personal-ai`. Do not store production model weights or database backups only on the VM boot disk.

## Environment configuration

Copy `.env.yandex.example` to a root-readable environment file outside the repository:

```bash
sudo install -m 600 /dev/null /etc/personal-ai.env
sudoedit /etc/personal-ai.env
```

Populate real secrets interactively. Do not commit the file or paste secrets into chat. Set `BETTER_AUTH_URL` to the final HTTPS origin and `DATABASE_URL` to a private PostgreSQL database. Enable `VITE_AUTH_ENABLED=true` only after PostgreSQL, Better Auth secret, public origin and SMTP are ready. The current auth implementation requires email verification; SMTP must be configured and tested.

## Model deployment

Build llama.cpp on the GPU VM with the backend matching the installed NVIDIA/CUDA toolkit. Use the current upstream instructions and verify the build:

```bash
git clone https://github.com/ggml-org/llama.cpp /opt/llama.cpp
cmake -S /opt/llama.cpp -B /opt/llama.cpp/build \
  -DGGML_CUDA=ON -DCMAKE_BUILD_TYPE=Release
cmake --build /opt/llama.cpp/build --config Release -j"$(nproc)" --target llama-server
/opt/llama.cpp/build/bin/llama-server --version
```

If CUDA toolkit/driver compatibility is not verified, stop and use the upstream build guide for the exact Yandex image. Do not assume `GGML_CUDA=ON` succeeds on every image.

Choose a model only after `nvidia-smi` reports the real VRAM. The existing bootstrap script supports Qwen3 profiles `4b`, `8b`, `14b` and `32b` as well as smaller profiles. Example for an 8B Q4 baseline:

```bash
cd /opt/personal-ai/app
MODEL_PROFILE=8b MODEL_ROOT=/srv/personal-ai/models \
LLAMA_CPP_DIR=/opt/llama.cpp LLAMA_CTX_SIZE=8192 \
bash scripts/models/bootstrap-local-ai.sh
```

This bootstrap helper builds llama.cpp itself if the binary is absent. On a CUDA deployment, ensure it uses the intended CUDA build configuration first; alternatively build llama.cpp with CUDA as shown above and use `LLAMA_SERVER_BIN=/opt/llama.cpp/build/bin/llama-server` with `scripts/models/run-llama-server.sh`. Record the model repository, exact filename, license, download revision and SHA-256 in the private inventory. Do not commit model weights to Git.

Start with one parallel slot and a modest context. Measure peak VRAM/RAM, time-to-first-token, tokens/second, prompt throughput, generation throughput, context truncation and 30-minute stability. Increase context or concurrency only after measuring headroom.

## Build and run the app

The project uses the Nitro production server output. Build on the target Linux host after environment configuration:

```bash
cd /opt/personal-ai/app
npm ci
npm run typecheck
npm test
npm run build
```

Confirm the actual output entrypoint exists before creating a service:

```bash
test -f .output/server/index.mjs
```

If the current Nitro version emits a different entrypoint, inspect the build output and update the service command rather than guessing. Run the server bound to loopback behind the HTTPS proxy. Set `HOST=127.0.0.1` and `PORT=8080` where supported by the generated Nitro server.

The build-time environment file must be sourced before the build: `VITE_AUTH_ENABLED` is a client build-time flag and `DATABASE_URL` is read by the migration script during build. The build runs the repository migration script when `DATABASE_URL` is set. Back up PostgreSQL before deploying schema changes. The migration script skips when no database URL is set; that is not a production-ready auth setup.

## Configure the app-to-model bridge

In `/etc/personal-ai.env`, set:

```dotenv
LLAMA_SERVER_URL=http://127.0.0.1:8081
LLAMA_MODEL=qwen3-8b
LLAMA_MAX_TOKENS=8192
LLAMA_TIMEOUT_MS=240000
LLAMA_MAX_CONCURRENT_REQUESTS=2
LLAMA_API_KEY=GENERATE_A_LONG_RANDOM_SECRET
```

Use the same key in the llama.cpp service environment. The model gateway sends the key server-side. Never expose it in browser variables, source code, logs or screenshots. Ensure the actual model ID returned by `/v1/models` matches `LLAMA_MODEL`; if not, use the exact server model ID.

## systemd service templates

Two templates are provided:
- `deploy/systemd/personal-ai-app.service`
- `deploy/systemd/personal-ai-llama.service`

Create the dedicated service account and install the templates after paths and ownership are correct:

```bash
sudo useradd --system --home /srv/personal-ai --shell /usr/sbin/nologin personal-ai
sudo chown -R personal-ai:personal-ai /srv/personal-ai /opt/personal-ai/app
sudo install -m 600 /dev/null /etc/personal-ai-llama.env
sudoedit /etc/personal-ai-llama.env
sudo install -m 644 deploy/systemd/personal-ai-app.service /etc/systemd/system/
sudo install -m 644 deploy/systemd/personal-ai-llama.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now personal-ai-llama
sudo systemctl status personal-ai-llama --no-pager
```

For the app service, first create and validate `/etc/personal-ai.env`, then enable it:

```bash
sudo systemctl enable --now personal-ai-app
sudo systemctl status personal-ai-app --no-pager
```

The llama unit's model path must be replaced with the exact downloaded filename. Do not copy the example key from this repository; generate an independent random value and use the same value in the app environment. If the VM uses a different Node binary path, update `ExecStart` to the path returned by `command -v node`. Review systemd sandbox restrictions against actual writable paths before enabling the service.

## Health checks and acceptance gate

Before public DNS is switched, verify from the VM:

```bash
curl --fail http://127.0.0.1:8081/health
curl --fail -H "Authorization: Bearer $LLAMA_API_KEY" http://127.0.0.1:8081/v1/models
```

Then test the app through its authenticated model status page/function and complete a real Russian chat, code generation, long-context and cancellation test. Verify:
- PostgreSQL connection and auth registration/email verification;
- a user cannot access another user's memory or conversation;
- model unavailable state is visible and no fake completion is returned;
- model restart recovers without restarting the app;
- GPU memory does not OOM at the configured context/concurrency;
- logs redact tokens, passwords and user prompts where appropriate;
- backup restore succeeds on a separate test database;
- app and inference service restart after VM reboot.

Do not mark deployment complete based on a green `/health` alone. It does not prove a real model completion or application integration.

## Operations and backups

- Use systemd or an equivalent supervisor for app and llama-server; enable restart-on-failure and explicit resource limits.
- Rotate logs and monitor disk usage, GPU memory, temperature, process restarts, request latency and HTTP 5xx.
- Back up PostgreSQL daily with `pg_dump -Fc`, encrypt the backup, and copy it to a separate Yandex Object Storage bucket or another independent destination. Test restore regularly.
- Snapshot the data disk before model/runtime upgrades.
- Pin Git commit, model revision, llama.cpp commit, CUDA/driver versions and runtime parameters in a deployment manifest.
- Never put personal chat data in the public training dataset by default. Training requires separate consent, review and dataset splits.

## Rollback

1. Stop app traffic or switch the reverse proxy to maintenance mode.
2. Restore the last known app commit and matching model/runtime manifest.
3. Restore the database backup only when the schema/data migration requires it; do not roll back DB blindly.
4. Verify auth, model health, real completion and memory isolation.
5. Re-enable traffic after acceptance checks pass.

## Current limitations to close before production

- The app's server deployment and production reverse-proxy setup must be validated on the actual Yandex VM; repository CI is not a substitute.
- Whisper and Piper installers are optional and should be run only after the base app/model passes health checks.
- The engineering sandbox must run with a separate container/VM boundary, resource limits and no unrestricted network. Do not enable arbitrary code execution in the main app process.
- The first GPU pilot is inference-first. LoRA training is a later measured experiment, not part of the initial production cutover.
