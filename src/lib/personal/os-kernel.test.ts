import assert from "node:assert/strict";
import { test } from "node:test";
import { buildOsProject, wantsOs } from "./os-kernel.ts";
import { projectCommand, runProject } from "./runner.ts";

test("detects an os request", () => {
  assert.equal(wantsOs("разработай свою ос"), true);
  assert.equal(wantsOs("создай проект процессора"), false);
});

test("kernel starter is generated but native and Node execution stay disabled", async () => {
  const project = buildOsProject();
  assert.equal(projectCommand(project), "node --test src/main.test.js");
  const result = await runProject(project);
  assert.equal(result.ok, false);
  assert.match(result.output, /Запуск отключён/);
});
