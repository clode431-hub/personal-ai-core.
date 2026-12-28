import assert from "node:assert/strict";
import { test } from "node:test";
import { buildOsProject, wantsOs } from "./os-kernel.ts";
import { runProject } from "./runner.ts";

test("detects an os request", () => {
  assert.equal(wantsOs("разработай свою ос"), true);
  assert.equal(wantsOs("создай проект процессора"), false);
});

test("kernel starter is generated but not executed without an isolated runner", async () => {
  const result = await runProject(buildOsProject());
  assert.equal(result.ok, false);
  assert.match(result.output, /изолированный toolchain runner/);
});
