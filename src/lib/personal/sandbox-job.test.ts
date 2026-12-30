import assert from "node:assert/strict";
import { test } from "node:test";
import { createSandboxJob } from "./sandbox-job.ts";

test("creates a fixed argv-only Node test job with restrictive defaults", () => {
  const result = createSandboxJob("node-test", ["src/main.test.js"]);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.job.argv, ["node", "--test", "src/main.test.js"]);
  assert.equal(result.job.network, "none");
  assert.equal(result.job.readOnlyRoot, true);
});

test("rejects shell injection and traversal before producing a job", () => {
  assert.equal(createSandboxJob("node-test", ["test.js; curl evil"]).ok, false);
  assert.equal(createSandboxJob("cpp-build", ["app", "../../etc/passwd"]).ok, false);
  assert.equal(createSandboxJob("verilator-lint", ["-f", "rtl/top.sv"]).ok, false);
});

test("enforces hard resource ceilings", () => {
  assert.equal(createSandboxJob("node-test", [], { timeoutMs: 120_001 }).ok, false);
  assert.equal(createSandboxJob("node-test", [], { memoryMb: 4_096 }).ok, false);
  assert.equal(createSandboxJob("node-test", [], { cpuCount: 8 }).ok, false);
});

test("constructs fixed C++ and RTL commands without a shell", () => {
  const cpp = createSandboxJob("cpp-build", ["demo", "main.cpp"]);
  assert.equal(cpp.ok, true);
  if (cpp.ok) assert.deepEqual(cpp.job.argv, ["g++", "-std=c++20", "-O2", "-Wall", "-Wextra", "-o", ".build/demo", "main.cpp"]);

  const rtl = createSandboxJob("verilog-sim", ["tiny8_cpu_tb", "rtl/cpu.sv", "sim/tb.sv"]);
  assert.equal(rtl.ok, true);
  if (rtl.ok) assert.equal(rtl.job.argv[0], "iverilog");
});

test("rejects option-like, absolute, malformed and oversized path arguments", () => {
  assert.equal(createSandboxJob("node-test", ["--test-reporter=spec"]).ok, false);
  assert.equal(createSandboxJob("node-test", ["/etc/passwd"]).ok, false);
  assert.equal(createSandboxJob("node-test", ["C:/Windows/system.ini"]).ok, false);
  assert.equal(createSandboxJob("node-test", ["src//main.test.js"]).ok, false);
  assert.equal(createSandboxJob("node-test", ["a".repeat(181) + ".test.js"]).ok, false);
  assert.equal(createSandboxJob("node-test", Array.from({ length: 13 }, (_, i) => `test-${i}.test.js`)).ok, false);
});

test("rejects non-string runtime arguments without throwing", () => {
  const malformed = [42] as unknown as string[];
  assert.doesNotThrow(() => createSandboxJob("node-test", malformed));
  assert.equal(createSandboxJob("node-test", malformed).ok, false);
});

test("rejects fractional and below-minimum resource limits", () => {
  assert.equal(createSandboxJob("node-test", [], { timeoutMs: 999 }).ok, false);
  assert.equal(createSandboxJob("node-test", [], { timeoutMs: 1_000.5 }).ok, false);
  assert.equal(createSandboxJob("node-test", [], { memoryMb: 127 }).ok, false);
  assert.equal(createSandboxJob("node-test", [], { cpuCount: 0 }).ok, false);
});
