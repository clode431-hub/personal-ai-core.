import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCompilerProject, wantsCompiler } from "./compiler.ts";
import { projectCommand, runProject } from "./runner.ts";

test("detects a compiler request", () => {
  assert.equal(wantsCompiler("напиши собственный компилятор"), true);
  assert.equal(wantsCompiler("который час"), false);
});

test("compiler starter is generated and validated but not executed without a sandbox", async () => {
  const project = buildCompilerProject();
  assert.equal(projectCommand(project), "node --test src/main.test.js");
  const result = await runProject(project);
  assert.equal(result.ok, false);
  assert.match(result.output, /Запуск отключён/);
});
