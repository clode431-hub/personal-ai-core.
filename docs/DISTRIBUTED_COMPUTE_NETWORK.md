# PERSONAL AI CORE — Community Compute Network (CCN)

Status: architecture and policy foundation; not a deployed distributed worker network.

## Goals

CCN allows people and organizations to contribute a small, explicitly approved
amount of spare compute from desktops, laptops, mobile devices and servers.
Participation is opt-in, visible, revocable and bounded. The coordinator never
silently installs software, scans personal files, mines cryptocurrency, or
executes arbitrary code received from the network.

## Device support

| Device | Initial capability | Notes |
| --- | --- | --- |
| Desktop | CPU tasks | User-configured CPU cap; thermal and memory guard |
| Laptop | CPU tasks | Battery protection; pause on battery by default |
| Mobile | Tiny foreground-safe tasks only | No background execution promise; iOS/Android OS limits apply |
| Server | CPU tasks | Explicit administrator opt-in and configured resource quota |
| GPU workstation/server | Later opt-in GPU tasks | Separate driver/runtime, VRAM and power limits; disabled by default |

The participant may choose to enable work at any time, but the worker must still
obey local resource ceilings, OS restrictions, thermal conditions, lease expiry
and immediate stop requests. "Always available" does not mean unlimited or
uninterruptible execution.

## Initial conservative defaults

- CPU: at most 5 percentage points of total host CPU capacity.
- Memory: at most 256 MiB for a worker process.
- GPU: disabled until a separate opt-in and validated device-specific limits.
- Task wall time: at most 30 seconds in the initial pilot.
- Battery: pause on battery by default.
- Thermal: pause when the OS reports serious/critical/unknown thermal state.
- Mobile: no background work; only short, foreground-safe tasks when the app is
  active and the OS permits them.
- Stop: local stop takes precedence over any server lease; revocation blocks
  future leases and cancels the current lease at the next heartbeat/checkpoint.

These are initial product defaults, not a guarantee that every device can safely
run at these values. The worker must adapt downward and may decline every task.

## Architecture

1. **Coordinator API** — authenticates participants, records versioned consent,
   issues short-lived leases and accepts bounded results.
2. **Scheduler** — selects only allowlisted task types and matches them to
   reported capabilities and resource budgets.
3. **Worker agent** — a separately installed, signed client. It does not start
   until the user enables participation and sees the current limits.
4. **Resource guard** — enforces CPU, memory, wall-time, battery and thermal
   limits locally, independently of coordinator claims.
5. **Sandbox runner** — runs fixed task handlers in a least-privilege container
   or microVM. No host mounts, no credentials, no unrestricted network, no
   arbitrary shell commands and no access to personal files.
6. **Verifier** — checks schema, output size, deterministic checksums and task
   invariants. High-value results are recomputed by independent workers.
7. **Audit and privacy layer** — stores consent version, task category, resource
   usage and result status, but not personal file inventories or unrelated
   device contents.

## Task model

The pilot uses only fixed, versioned handlers:
- dataset-shard
- synthetic-example
- unit-test
- benchmark
- model-evaluation

A task contains an opaque payload reference, expiry, maximum runtime, memory
budget and GPU requirement. It must not contain arbitrary executable source.
New handlers require a reviewed release and explicit allowlisting.

## Protocol outline

- POST /ccn/v1/participants/register — create participant identity.
- PUT /ccn/v1/participants/{id}/consent — record explicit opt-in and terms version.
- DELETE /ccn/v1/participants/{id}/consent — revoke; immediately stop accepting
  new work and invalidate outstanding leases.
- POST /ccn/v1/workers/heartbeat — send coarse capabilities and current
  resource/thermal state.
- POST /ccn/v1/tasks/lease — receive one short-lived task lease.
- POST /ccn/v1/tasks/{id}/result — submit a bounded result and usage summary.
- POST /ccn/v1/tasks/{id}/cancel — acknowledge cancellation.

All endpoints require authenticated TLS, rate limits, replay protection,
participant-scoped authorization and audit logging. Lease tokens must be
random, short-lived, single-use and bound to participant + task. The coordinator
must re-check consent at lease issuance and result acceptance.

## Security requirements

- Signed worker releases and automatic update verification.
- Mutual authentication for server workers where feasible.
- No inbound ports on participant devices.
- Outbound-only worker connection to the coordinator.
- Strict allowlist of task kinds and payload schemas.
- Network disabled in task sandbox unless a specific reviewed handler needs it.
- Read-only task inputs; bounded output; no host filesystem mounts.
- Secrets never enter task payloads or worker sandboxes.
- Local pause/stop control always wins over remote commands.
- Results are untrusted until verified; use duplicate execution for valuable work.
- Do not use volunteer nodes for private user prompts, private files, credentials
  or confidential training data.

## Learning strategy

Volunteer nodes are initially suited to embarrassingly parallel work:
dataset validation, synthetic-data generation from public/licensed inputs,
unit tests, benchmarks and model evaluation. They are not a practical first
choice for tightly synchronized foundation-model pretraining over consumer
internet links. GPU training and federated learning require separate threat
models, secure aggregation, model-update validation and explicit participant
consent.

## Rollout

1. Policy library and unit tests (this commit).
2. Coordinator persistence, auth and consent endpoints.
3. Desktop worker prototype with fixed CPU-only handlers.
4. Metrics, cancellation, lease renewal and adversarial verification.
5. Server worker profile and administrator controls.
6. Mobile foreground-only prototype.
7. GPU worker opt-in after resource, driver and power testing.
8. Federated learning research only after privacy/security review.

## Honest status

The TypeScript policy module is a foundation, not a working distributed
network. It does not yet create network endpoints, run a worker, measure actual
CPU/GPU load or persist consent. Those require subsequent integration and
end-to-end testing.
