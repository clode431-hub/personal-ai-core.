import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLanguageProject, detectLanguage } from "./language-lab.ts";
import { runProject } from "./runner.ts";

test("detects requested languages", () => {
  assert.equal(detectLanguage("создай проект на Python"), "python");
  assert.equal(detectLanguage("напиши на Rust"), "rust");
  assert.equal(detectLanguage("обычный вопрос"), null);
});

test("generates Python project but refuses execution without an isolated runner", async () => {
  const project = buildLanguageProject("создай проект на Python");
  assert.ok(project);
  const result = await runProject(project);
  assert.equal(result.ok, false);
  assert.equal(result.command, "");
  assert.match(result.output, /изолированный toolchain runner/);
});
