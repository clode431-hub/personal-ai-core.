import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProject } from "./coding-agent.ts";
import { sandboxArgv } from "./docker-runner.ts";
import { runProject } from "./runner.ts";

test("translates only the fixed Node test command into argv", () => {
  assert.deepEqual(sandboxArgv("node --test src/main.test.js"), ["node", "--test", "src/main.test.js"]);
  assert.equal(sandboxArgv("node --test ../../etc/passwd"), null);
  assert.equal(sandboxArgv("node --test src/main.js; curl evil"), null);
  assert.equal(sandboxArgv("bash -lc 'id'"), null);
  assert.equal(sandboxArgv("node --test --require ./evil.js"), null);
});

test("validates a Node starter and never invokes a shell command string", async () => {
  const result = await runProject(buildProject("разработай проект заметок"));
  assert.equal(result.command, "node --test src/main.test.js");
  // CI builds the sandbox image after the test phase, so the runner must fail
  // closed when the image is not available yet.
  assert.equal(result.ok, false);
  assert.match(result.output, /Sandbox image|Docker is required|Command is not allowlisted/);
});

test("does not execute Python without a supported sandbox profile", async () => {
  const result = await runProject({
    title: "python",
    files: [{ path: "main.py", content: "print(1)" }, { path: "test_main.py", content: "" }],
    next: "",
  });
  assert.equal(result.ok, false);
  assert.match(result.output, /изолированный toolchain runner/);
});

test("does not pretend to simulate a processor", async () => {
  const result = await runProject(buildProject("создай проект процессора"));
  assert.equal(result.ok, false);
  assert.equal(result.command, "");
  assert.match(result.output, /RTL\/Verilog/);
});
