import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLanguageProject, detectLanguage } from "./language-lab.ts";
import { runProject } from "./runner.ts";

test("detects requested languages", () => {
  assert.equal(detectLanguage("создай проект на Python"), "python");
  assert.equal(detectLanguage("напиши на Rust"), "rust");
  assert.equal(detectLanguage("создай модуль на C++"), "cpp");
  assert.equal(detectLanguage("создай приложение на Objective-C"), "objective-c");
  assert.equal(detectLanguage("сделай приложение на Flutter"), "dart");
  assert.equal(detectLanguage("напиши скрипт PowerShell"), "powershell");
  assert.equal(detectLanguage("создай утилиту на Zig"), "zig");
  assert.equal(detectLanguage("напиши сервис на Elixir"), "elixir");
  assert.equal(detectLanguage("обычный вопрос"), null);
});

test("generates distinct C and C++ projects with explicit standards", () => {\n  const c = buildLanguageProject("создай программу на C");\n  const cpp = buildLanguageProject("создай программу на C++");\n  assert.ok(c && cpp);\n  assert.equal(c.title, "c-lab");\n  assert.equal(cpp.title, "cpp-lab");\n  assert.match(c.next, /c17/);\n  assert.match(cpp.next, /c\\+\\+20/);\n});\n\ntest("generates templates for newly registered language families", () => {\n  for (const [request, expected] of [\n    ["создай на Dart", "dart-lab"], ["создай на Lua", "lua-lab"],\n    ["создай на Perl", "perl-lab"], ["создай на Zig", "zig-lab"],\n    ["создай на Scala", "scala-lab"], ["создай на Elixir", "elixir-lab"],\n    ["создай на Haskell", "haskell-lab"], ["создай на PowerShell", "powershell-lab"],\n  ]) {\n    assert.equal(buildLanguageProject(request)?.title, expected);\n  }\n});\n\ntest("generates Python project but refuses execution without an isolated runner", async () => {
  const project = buildLanguageProject("создай проект на Python");
  assert.ok(project);
  const result = await runProject(project);
  assert.equal(result.ok, false);
  assert.equal(result.command, "");
  assert.match(result.output, /изолированный toolchain runner/);
});
