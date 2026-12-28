import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCompilerProject, wantsCompiler } from "./compiler.ts";
import { runProject } from "./runner.ts";

test("detects a compiler request", () => {
  assert.equal(wantsCompiler("напиши собственный компилятор"), true);
  assert.equal(wantsCompiler("который час"), false);
});

test("compiler starter is generated but not executed without an isolated runner", async () => {
  const result = await runProject(buildCompilerProject());
  assert.equal(result.ok, false);
  assert.match(result.output, /Запуск отключён|изолированный toolchain runner/);
});
