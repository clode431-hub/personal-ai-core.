import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveToolchainPlan } from "./toolchain-plan.ts";

test("resolves metadata without claiming that commands were executed", () => {
  const plan = resolveToolchainPlan("python", "linux", "script");
  assert.equal(plan.status, "metadata_only");
  assert.equal(plan.runtime, "CPython");
  assert.equal(plan.executable, false);
  assert.equal(plan.commands.version?.executable, "python3");
});

test("reports unsupported platforms and project types explicitly", () => {
  assert.equal(resolveToolchainPlan("crystal", "windows", "binary").status, "unsupported_platform");
  assert.equal(resolveToolchainPlan("python", "linux", "mobile-app").status, "unsupported_project_type");
});

test("requires project configuration for project-dependent toolchains", () => {
  assert.equal(resolveToolchainPlan("html", "web", "static-web").status, "requires_project_configuration");
});

test("does not invent commands for unknown languages", () => {
  const plan = resolveToolchainPlan("made-up-language", "linux", "app");
  assert.equal(plan.status, "unknown_language");
  assert.deepEqual(plan.commands, { version: null, syntaxCheck: null, build: null, test: null });
  assert.equal(plan.executable, false);
});
