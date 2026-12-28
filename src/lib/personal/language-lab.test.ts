import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLanguageProject, detectLanguage } from "./language-lab.ts";
import { runProject } from "./runner.ts";

test("detects requested languages", () => {
  assert.equal(detectLanguage("создай проект на Python"), "python");
  assert.equal(detectLanguage("напиши на Rust"), "rust");
  assert.equal(detectLanguage("обычный вопрос"), null);
});

test("python project actually passes in isolation", async () => {
  const project = buildLanguageProject("создай проект на Python");
  assert.ok(project);
  const result = await runProject(project);
  assert.equal(result.ok, true);
  assert.match(result.command, /python3/);
});
