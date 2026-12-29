import assert from "node:assert/strict";
import { test } from "node:test";
import { detectProjectEnvironment } from "./project-environment.ts";

test("detects package manager manifests and lockfiles", () => {
  const result = detectProjectEnvironment(["apps/web/package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml"]);
  assert.ok(result.managers.includes("npm"));
  assert.ok(result.managers.includes("pnpm"));
  assert.ok(result.lockfiles.includes("pnpm-lock.yaml"));
  assert.equal(result.reproducible, false);
});

test("recognizes reproducible Rust and Docker projects", () => {
  const result = detectProjectEnvironment(["Cargo.toml", "Cargo.lock", "Dockerfile"]);
  assert.ok(result.managers.includes("cargo"));
  assert.equal(result.reproducible, true);
  assert.ok(result.platformHints.includes("container"));
});

test("reports missing lockfiles and multiple build systems", () => {
  const result = detectProjectEnvironment(["package.json", "Cargo.toml"]);
  assert.equal(result.reproducible, false);
  assert.equal(result.warnings.length, 2);
});

test("handles Windows separators and .NET project files", () => {
  const result = detectProjectEnvironment(["src\\App.csproj", "packages.lock.json"]);
  assert.ok(result.managers.includes("dotnet"));
  assert.ok(result.lockfiles.includes("packages.lock.json"));
});
