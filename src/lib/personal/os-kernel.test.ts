import assert from "node:assert/strict";
import { test } from "node:test";
import { buildOsProject, wantsOs } from "./os-kernel.ts";
import { runProject } from "./runner.ts";

test("detects an os request", () => {
  assert.equal(wantsOs("разработай свою ос"), true);
  assert.equal(wantsOs("создай проект процессора"), false);
});

test("the kernel starter actually passes", async () => {
  const result = await runProject(buildOsProject());
  assert.equal(result.ok, true);
});
