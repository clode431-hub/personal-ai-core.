import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCompilerProject, wantsCompiler } from "./compiler.ts";
import { runProject } from "./runner.ts";

test("detects a compiler request", () => {
  assert.equal(wantsCompiler("напиши собственный компилятор"), true);
  assert.equal(wantsCompiler("который час"), false);
});

test("the compiler starter passes", async () => {
  assert.equal((await runProject(buildCompilerProject())).ok, true);
});
