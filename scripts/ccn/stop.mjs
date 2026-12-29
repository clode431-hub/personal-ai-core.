#!/usr/bin/env node
import { readFile, writeFile, chmod } from "node:fs/promises";
import { resolve } from "node:path";

const consentPath = resolve(process.env.CCN_CONSENT_FILE || "./ccn-consent.json");
const coordinatorUrl = process.env.CCN_COORDINATOR_URL;
const token = process.env.CCN_WORKER_TOKEN;

async function main() {
  let consent;
  try {
    consent = JSON.parse(await readFile(consentPath, "utf8"));
  } catch (error) {
    throw new Error(`Cannot read local consent file: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!consent || typeof consent.participantId !== "string" || !consent.participantId) {
    throw new Error("Local consent file has no valid participantId.");
  }

  // Disable locally first so a network outage cannot leave this worker opted in.
  consent.enabled = false;
  consent.revokedAt = new Date().toISOString();
  await writeFile(consentPath, JSON.stringify(consent, null, 2) + "\n", { mode: 0o600 });
  await chmod(consentPath, 0o600);
  console.log("Local CCN participation disabled.");

  if (!coordinatorUrl && !token) {
    console.log("Remote revocation not requested. Set CCN_COORDINATOR_URL and CCN_WORKER_TOKEN to revoke server-side.");
    return;
  }
  if (!coordinatorUrl || !token) {
    throw new Error("Both CCN_COORDINATOR_URL and CCN_WORKER_TOKEN are required for remote revocation.");
  }
  const base = new URL(coordinatorUrl);
  if (base.protocol !== "https:") throw new Error("Coordinator URL must use HTTPS.");
  const response = await fetch(new URL("/ccn/v1/participants/me/revoke", base), {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Remote revocation failed: HTTP ${response.status}. Local participation remains disabled.`);
  const result = await response.json().catch(() => ({}));
  if (result.ok !== true || result.consentEnabled !== false) {
    throw new Error("Coordinator did not confirm remote revocation. Local participation remains disabled.");
  }
  console.log("Coordinator confirmed remote consent revocation.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
