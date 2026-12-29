import assert from "node:assert/strict";
import { test } from "node:test";
import { formatTargetProfile, resolveTargetProfile } from "./target-profile.ts";

test("detects explicit architecture, OS and GPU backend", () => {
  const profile = resolveTargetProfile("Build a release app for ARM64 iOS using Metal");
  assert.equal(profile.architecture, "arm64");
  assert.equal(profile.operatingSystem, "ios");
  assert.equal(profile.gpuBackend, "metal");
  assert.equal(profile.optimization, "release");
  assert.equal(profile.confidence, "inferred");
});

test("supports explicit overrides and validates memory budget", () => {
  const profile = resolveTargetProfile("Build app", { architecture: "riscv64", operatingSystem: "linux", memoryMb: 4096, gpuBackend: "none", optimization: "balanced" });
  assert.equal(profile.architecture, "riscv64");
  assert.equal(profile.memoryMb, 4096);
  assert.equal(profile.confidence, "explicit");
  assert.ok(!profile.unresolved.includes("CPU architecture"));
});

test("does not invent unspecified hardware parameters", () => {
  const profile = resolveTargetProfile("Create an application");
  assert.equal(profile.architecture, "unknown");
  assert.equal(profile.memoryMb, null);
  assert.equal(profile.confidence, "unspecified");
  assert.ok(profile.unresolved.includes("GPU backend"));
  assert.match(formatTargetProfile(profile), /not specified/);
});

test("ignores invalid memory budgets", () => {
  assert.equal(resolveTargetProfile("app", { memoryMb: -5 }).memoryMb, null);
});
