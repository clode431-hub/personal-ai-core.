/**
 * Consent-first policy primitives for the PERSONAL AI CORE Community Compute
 * Network. This module does not discover devices, execute jobs, or start work.
 * A production coordinator must persist consent and enforce these limits again
 * on every lease and heartbeat.
 */
export type DeviceKind = "desktop" | "laptop" | "mobile" | "server";
export type TaskKind = "dataset-shard" | "synthetic-example" | "unit-test" | "benchmark" | "model-evaluation";
export type ParticipantConsent = { participantId: string; enabled: boolean; acceptedTermsVersion: string; acceptedAt: string; revokedAt?: string };
export type ResourceSnapshot = { cpuUsagePercent: number; memoryAvailableMb: number; onBattery: boolean; thermalState: "nominal" | "fair" | "serious" | "critical" | "unknown"; foregroundActive: boolean; gpuAvailable: boolean };
export type ResourceLimits = { maxCpuPercent: number; maxMemoryMb: number; allowGpu: boolean; maxTaskSeconds: number; allowOnBattery: boolean };
export type ComputeTask = { id: string; kind: TaskKind; payloadRef: string; maxRuntimeSeconds: number; requiredMemoryMb: number; requiresGpu: boolean; createdAt: string; expiresAt: string };
export type EligibilityResult = { eligible: true; limits: ResourceLimits } | { eligible: false; reason: string };
export const DEFAULT_RESOURCE_LIMITS: Readonly<ResourceLimits> = Object.freeze({ maxCpuPercent: 5, maxMemoryMb: 256, allowGpu: false, maxTaskSeconds: 30, allowOnBattery: false });
const TASK_KINDS = new Set<TaskKind>(["dataset-shard", "synthetic-example", "unit-test", "benchmark", "model-evaluation"]);
const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{7,95}$/;
const REF_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_./:-]{0,199}$/;
export function createConsent(participantId: string, acceptedTermsVersion: string, now = new Date().toISOString()): ParticipantConsent {
  if (!ID_PATTERN.test(participantId)) throw new Error("Invalid participant id.");
  if (!acceptedTermsVersion || acceptedTermsVersion.length > 40) throw new Error("A valid terms version is required.");
  if (!Number.isFinite(Date.parse(now))) throw new Error("Invalid consent timestamp.");
  return { participantId, enabled: true, acceptedTermsVersion, acceptedAt: now };
}
export function revokeConsent(consent: ParticipantConsent, now = new Date().toISOString()): ParticipantConsent {
  if (!Number.isFinite(Date.parse(now))) throw new Error("Invalid revocation timestamp.");
  return { ...consent, enabled: false, revokedAt: now };
}
/** A conservative policy: no work without current opt-in and safe device state. */
export function canAcceptTask(consent: ParticipantConsent | null, device: DeviceKind, snapshot: ResourceSnapshot, task: ComputeTask, now = Date.now(), limits: ResourceLimits = DEFAULT_RESOURCE_LIMITS): EligibilityResult {
  if (!consent?.enabled || consent.revokedAt) return { eligible: false, reason: "consent_required" };
  if (!ID_PATTERN.test(consent.participantId)) return { eligible: false, reason: "invalid_participant" };
  if (!TASK_KINDS.has(task.kind)) return { eligible: false, reason: "unsupported_task" };
  if (!ID_PATTERN.test(task.id) || !REF_PATTERN.test(task.payloadRef)) return { eligible: false, reason: "invalid_task_reference" };
  if (!Number.isFinite(Date.parse(task.createdAt)) || !Number.isFinite(Date.parse(task.expiresAt))) return { eligible: false, reason: "invalid_task_time" };
  if (Date.parse(task.expiresAt) <= now || Date.parse(task.createdAt) > now + 60_000) return { eligible: false, reason: "task_expired_or_not_yet_valid" };
  if (!Number.isInteger(task.maxRuntimeSeconds) || task.maxRuntimeSeconds < 1 || task.maxRuntimeSeconds > limits.maxTaskSeconds) return { eligible: false, reason: "task_runtime_exceeds_limit" };
  if (!Number.isInteger(task.requiredMemoryMb) || task.requiredMemoryMb < 1 || task.requiredMemoryMb > limits.maxMemoryMb) return { eligible: false, reason: "task_memory_exceeds_limit" };
  if (task.requiresGpu && (!limits.allowGpu || !snapshot.gpuAvailable)) return { eligible: false, reason: "gpu_not_enabled_or_available" };
  if (device === "mobile" && task.requiresGpu) return { eligible: false, reason: "mobile_gpu_disabled" };
  if (snapshot.onBattery && !limits.allowOnBattery) return { eligible: false, reason: "on_battery" };
  if (snapshot.thermalState !== "nominal" && snapshot.thermalState !== "fair") return { eligible: false, reason: "thermal_guard" };
  if (!Number.isFinite(snapshot.cpuUsagePercent) || snapshot.cpuUsagePercent < 0 || snapshot.cpuUsagePercent > 100 || snapshot.cpuUsagePercent + limits.maxCpuPercent > 100) return { eligible: false, reason: "cpu_headroom_unavailable" };
  if (!Number.isFinite(snapshot.memoryAvailableMb) || snapshot.memoryAvailableMb < task.requiredMemoryMb + 128) return { eligible: false, reason: "memory_headroom_unavailable" };
  if (snapshot.foregroundActive && device === "mobile") return { eligible: false, reason: "mobile_foreground_protection" };
  return { eligible: true, limits };
}
export type TaskLease = { taskId: string; participantId: string; leaseToken: string; issuedAt: string; expiresAt: string; maxRuntimeSeconds: number };
/** Validates a coordinator-issued lease before a worker starts a sandbox. */
export function validateLease(lease: TaskLease, consent: ParticipantConsent | null, now = Date.now()): boolean {
  return Boolean(consent?.enabled && !consent.revokedAt && lease.participantId === consent.participantId &&
    ID_PATTERN.test(lease.taskId) && lease.leaseToken.length >= 32 && lease.leaseToken.length <= 256 &&
    Number.isFinite(Date.parse(lease.issuedAt)) && Number.isFinite(Date.parse(lease.expiresAt)) &&
    Date.parse(lease.issuedAt) <= now && Date.parse(lease.expiresAt) > now &&
    lease.maxRuntimeSeconds >= 1 && lease.maxRuntimeSeconds <= DEFAULT_RESOURCE_LIMITS.maxTaskSeconds);
}
