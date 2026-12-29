#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import os from "node:os";

const baseUrl = process.env.CCN_COORDINATOR_URL;
const participantId = process.env.CCN_PARTICIPANT_ID;
const token = process.env.CCN_WORKER_TOKEN;
const consentPath = process.env.CCN_CONSENT_FILE || "./ccn-consent.json";
const pollMs = Math.max(5_000, Math.min(60_000, Number(process.env.CCN_POLL_MS || 15_000)));
const maxPayloadBytes = 256 * 1024;
const maxResultBytes = 64 * 1024;
const allowedKinds = new Set(["dataset-shard", "synthetic-example", "unit-test", "benchmark", "model-evaluation"]);

function required(value, name) {
  if (!value) throw new Error(`Missing required setting: ${name}`);
  return value;
}
function sha256(value) { return createHash("sha256").update(value).digest("hex"); }
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function consentValid(consent) {
  return consent && consent.enabled === true && consent.participantId === participantId &&
    typeof consent.acceptedTermsVersion === "string" && consent.acceptedTermsVersion.length > 0;
}
async function loadConsent() {
  const consent = JSON.parse(await readFile(consentPath, "utf8"));
  if (!consentValid(consent)) throw new Error("Local opt-in is missing, disabled, or belongs to another participant.");
  return consent;
}
async function request(path, body) {
  const response = await fetch(new URL(path, baseUrl), {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Coordinator returned HTTP ${response.status} for ${path}`);
  return response.json();
}
function resourceSnapshot() {
  const total = os.totalmem();
  const free = os.freemem();
  const cpu = os.loadavg()[0] / Math.max(1, os.cpus().length) * 100;
  return {
    cpuUsagePercent: Math.max(0, Math.min(100, cpu)),
    memoryAvailableMb: Math.floor(free / 1024 / 1024),
    onBattery: false,
    thermalState: "unknown",
    foregroundActive: true,
    gpuAvailable: false,
    platform: process.platform,
    arch: process.arch,
    totalMemoryMb: Math.floor(total / 1024 / 1024),
  };
}
async function fetchPayload(task) {
  if (typeof task.payloadUrl !== "string") throw new Error("Task payload URL is missing.");
  const target = new URL(task.payloadUrl);
  const coordinator = new URL(baseUrl);
  if (target.protocol !== "https:" || target.origin !== coordinator.origin) throw new Error("Payload must use the coordinator HTTPS origin.");
  const response = await fetch(target, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Payload fetch failed: HTTP ${response.status}`);
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > maxPayloadBytes) throw new Error("Payload exceeds size limit.");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > maxPayloadBytes) throw new Error("Payload exceeds size limit.");
  if (typeof task.payloadSha256 !== "string" || sha256(bytes) !== task.payloadSha256.toLowerCase()) throw new Error("Payload SHA-256 mismatch.");
  return JSON.parse(bytes.toString("utf8"));
}
function runFixedHandler(kind, payload, deadlineMs) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("Payload must be a JSON object.");
  if (kind === "dataset-shard" || kind === "synthetic-example") {
    const records = payload.records;
    if (!Array.isArray(records) || records.length > 2_000) throw new Error("Expected at most 2,000 JSON records.");
    const invalid = records.filter((row) => !row || typeof row !== "object" || Array.isArray(row)).length;
    const canonical = JSON.stringify(records);
    return { kind, total: records.length, valid: records.length - invalid, invalid, sha256: sha256(canonical) };
  }
  if (kind === "model-evaluation") {
    if (!Array.isArray(payload.cases) || payload.cases.length > 1_000) throw new Error("Expected at most 1,000 evaluation cases.");
    const cases = payload.cases;
    const passed = cases.filter((item) => item && item.expected === item.actual).length;
    return { kind, total: cases.length, passed, failed: cases.length - passed, accuracy: cases.length ? passed / cases.length : 0 };
  }
  if (kind === "unit-test") {
    if (!Array.isArray(payload.assertions) || payload.assertions.length > 1_000) throw new Error("Expected bounded declarative assertions.");
    const passed = payload.assertions.filter((item) => item && item.left === item.right).length;
    return { kind, total: payload.assertions.length, passed, failed: payload.assertions.length - passed };
  }
  if (kind === "benchmark") {
    const iterations = Number(payload.iterations);
    if (!Number.isInteger(iterations) || iterations < 1 || iterations > 100_000) throw new Error("Benchmark iterations must be between 1 and 100,000.");
    let value = "personal-ai-core";
    for (let i = 0; i < iterations; i += 1) {\n      if ((i & 127) === 0 && Date.now() >= deadlineMs) throw new Error("Task runtime budget exceeded.");\n      value = sha256(value);\n    }
    return { kind, iterations, digest: value };
  }
  throw new Error("Unsupported task kind.");
}
async function main() {
  required(baseUrl, "CCN_COORDINATOR_URL");
  required(participantId, "CCN_PARTICIPANT_ID");
  required(token, "CCN_WORKER_TOKEN");
  const parsedBase = new URL(baseUrl);
  if (parsedBase.protocol !== "https:") throw new Error("Coordinator URL must use HTTPS.");
  console.log("CCN worker started. Local opt-in is required; press Ctrl+C to stop.");
  while (true) {
    const consent = await loadConsent();
    if (consent.enabled !== true) break;
    const snapshot = resourceSnapshot();
    if (snapshot.cpuUsagePercent > 80 || snapshot.memoryAvailableMb < 512) {
      await sleep(pollMs);
      continue;
    }
    try {
      await request("/ccn/v1/workers/heartbeat", { participantId, snapshot, workerVersion: "0.1.0" });
      const leaseResponse = await request("/ccn/v1/tasks/lease", { participantId, capabilities: [...allowedKinds], snapshot });
      const task = leaseResponse?.task;
      const lease = leaseResponse?.lease;
      if (!task || !lease) { await sleep(pollMs); continue; }
      if (!allowedKinds.has(task.kind) || task.id !== lease.taskId || lease.participantId !== participantId) throw new Error("Coordinator lease/task mismatch.");
      if (typeof lease.leaseToken !== "string" || lease.leaseToken.length < 32 || lease.leaseToken.length > 256) throw new Error("Invalid lease token.");
      if (!Number.isInteger(lease.maxRuntimeSeconds) || lease.maxRuntimeSeconds < 1 || lease.maxRuntimeSeconds > 30) throw new Error("Lease runtime exceeds worker limit.");
      const leaseExpiry = Date.parse(lease.expiresAt);
      const taskExpiry = Date.parse(task.expiresAt);
      if (!Number.isFinite(leaseExpiry) || !Number.isFinite(taskExpiry) || leaseExpiry <= Date.now() || taskExpiry <= Date.now()) throw new Error("Lease or task expired before execution.");
      const payload = await fetchPayload(task);
      const result = runFixedHandler(task.kind, payload, Date.now() + lease.maxRuntimeSeconds * 1000);
      const resultText = JSON.stringify(result);
      if (Buffer.byteLength(resultText) > maxResultBytes) throw new Error("Result exceeds size limit.");
      await request(`/ccn/v1/tasks/${encodeURIComponent(task.id)}/result`, {
        participantId, leaseToken: lease.leaseToken, result, resultSha256: sha256(resultText),
      });
      console.log(`Completed ${task.kind} task ${task.id}`);
    } catch (error) {
      console.error("CCN cycle:", error instanceof Error ? error.message : String(error));
      await sleep(pollMs);
    }
  }
}
main().catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
