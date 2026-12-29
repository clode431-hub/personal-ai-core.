import assert from "node:assert/strict";
import { test } from "node:test";
import { canAcceptTask, createConsent, revokeConsent, validateLease, type ComputeTask, type ResourceSnapshot, type TaskLease } from "./ccn-policy.ts";
const now = Date.parse("2026-12-29T12:00:00.000Z");
const iso = (value: number) => new Date(value).toISOString();
const consent = createConsent("participant_0001", "ccn-terms-v1", iso(now));
const snapshot: ResourceSnapshot = { cpuUsagePercent: 10, memoryAvailableMb: 2_048, onBattery: false, thermalState: "nominal", foregroundActive: false, gpuAvailable: false };
const task: ComputeTask = { id: "task_0000001", kind: "unit-test", payloadRef: "dataset/shard-001", maxRuntimeSeconds: 20, requiredMemoryMb: 128, requiresGpu: false, createdAt: iso(now - 1_000), expiresAt: iso(now + 60_000) };
test("requires explicit, current consent before a task can be accepted", () => {
  assert.equal(canAcceptTask(null, "desktop", snapshot, task, now).eligible, false);
  assert.equal(canAcceptTask(revokeConsent(consent, iso(now - 100)), "desktop", snapshot, task, now).eligible, false);
  assert.equal(canAcceptTask(consent, "desktop", snapshot, task, now).eligible, true);
});
test("rejects work when on battery, thermally stressed, or memory-starved", () => {
  assert.equal(canAcceptTask(consent, "laptop", { ...snapshot, onBattery: true }, task, now).eligible, false);
  assert.equal(canAcceptTask(consent, "desktop", { ...snapshot, thermalState: "serious" }, task, now).eligible, false);
  assert.equal(canAcceptTask(consent, "desktop", { ...snapshot, memoryAvailableMb: 200 }, task, now).eligible, false);
});
test("rejects expired, oversized, and unsupported tasks", () => {
  assert.equal(canAcceptTask(consent, "desktop", snapshot, { ...task, expiresAt: iso(now - 1) }, now).eligible, false);
  assert.equal(canAcceptTask(consent, "desktop", snapshot, { ...task, maxRuntimeSeconds: 31 }, now).eligible, false);
  assert.equal(canAcceptTask(consent, "desktop", snapshot, { ...task, kind: "arbitrary-code" as ComputeTask["kind"] }, now).eligible, false);
});
test("GPU work is opt-in and mobile GPU is disabled by default", () => {
  const gpuTask = { ...task, requiresGpu: true };
  assert.equal(canAcceptTask(consent, "desktop", { ...snapshot, gpuAvailable: true }, gpuTask, now).eligible, false);
  assert.equal(canAcceptTask(consent, "mobile", { ...snapshot, gpuAvailable: true }, gpuTask, now).eligible, false);
});
test("revoked consent invalidates a previously issued lease", () => {
  const lease: TaskLease = { taskId: task.id, participantId: consent.participantId, leaseToken: "a".repeat(48), issuedAt: iso(now - 1_000), expiresAt: iso(now + 20_000), maxRuntimeSeconds: 20 };
  assert.equal(validateLease(lease, consent, now), true);
  assert.equal(validateLease(lease, revokeConsent(consent, iso(now)), now), false);
});
