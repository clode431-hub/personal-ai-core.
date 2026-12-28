import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProject } from "./coding-agent.ts";
import { runProject } from "./runner.ts";

test("runs the software starter and reports the real result", async () => {
  const result = await runProject(buildProject("разработай проект заметок"));
  assert.equal(result.command, "node --test src/main.test.js");
  assert.equal(result.ok, true);
});

test("does not execute Python on the application host without a sandbox", async () => {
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
  assert.match(result.output, /Verilog/);
});
