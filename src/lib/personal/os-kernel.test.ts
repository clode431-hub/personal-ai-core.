import assert from "node:assert/strict";
import { test } from "node:test";
import { buildOsProject, wantsOs } from "./os-kernel.ts";
import { projectCommand, runProject } from "./runner.ts";

test("detects an os request", () => {
  assert.equal(wantsOs("разработай свою ос"), true);
  assert.equal(wantsOs("создай проект процессора"), false);
});

test("kernel starter is generated but native execution remains disabled", async () => {
  const project = buildOsProject();
  assert.equal(projectCommand(project), null);
  const result = await runProject(project);
  assert.equal(result.ok, false);
  assert.match(result.output, /QEMU boot test/);
});
