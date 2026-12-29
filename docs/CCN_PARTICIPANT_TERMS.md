# PERSONAL AI CORE — CCN participant terms (prototype)

Version: ccn-terms-v1

By typing YES in the enrollment CLI, the device owner explicitly agrees to the
following prototype conditions:

1. Participation is voluntary. No worker starts from the downloaded archive,
   and no service, scheduled task, daemon, login item, or autostart entry is
   installed by the Companion package.
2. The worker runs only when the owner starts it in a foreground terminal.
   The owner can stop it with Ctrl+C or run `npm run ccn:stop` to disable local
   consent and, when connected, revoke server-side participation.
3. The current worker supports only fixed, declarative dataset checks,
   synthetic-example validation, unit-test assertions, model-evaluation
   comparisons, and a bounded SHA-256 benchmark. It does not execute
   coordinator-supplied code, shell commands, arbitrary binaries, or scripts.
4. The worker downloads bounded JSON payloads from the configured HTTPS
   coordinator, verifies their SHA-256 digest, and submits bounded JSON results.
   It must not be given personal files, credentials, private datasets, or
   confidential information as task input.
5. The prototype is CPU-only. GPU work is disabled. The current worker's CPU
   and memory telemetry is approximate and does not enforce a strict 5% CPU
   quota or 256 MiB process-memory ceiling. It checks coarse system load and
   available memory before requesting work. Do not enrol a device if these
   limitations are unacceptable.
6. No foundation-model training, federated learning, personal-file indexing,
   or access to the owner's general filesystem is performed by this worker.
7. The coordinator operator can observe the participant ID, device type,
   worker heartbeat, approximate resource snapshot, task kind, and submitted
   task result. Do not participate unless you trust the coordinator operator.
8. The device owner can withdraw at any time. Local stop takes effect on the
   next worker consent check. Remote revocation requires a working connection
   to the coordinator and is reported only after server confirmation.
9. The owner is responsible for ensuring they have permission to use the
   device and network for volunteer compute. Participation may consume CPU,
   memory, electricity, bandwidth, and incur costs from the device/network
   provider.

The enrollment CLI asks for a typed YES before registering. Downloading this
package alone does not enroll a device or grant permission to use its resources.
