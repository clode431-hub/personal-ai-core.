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
  assert.equal(detectLanguage("создай скрипт R для статистики"), "r");
  assert.equal(detectLanguage("сделай модель в MATLAB"), "matlab");
  assert.equal(detectLanguage("напиши smart contract на Solidity"), "solidity");
  assert.equal(detectLanguage("напиши x86-64 assembly"), "assembly");
  assert.equal(detectLanguage("создай Bash shell script"), "bash");
  assert.equal(detectLanguage("напиши модуль SystemVerilog"), "systemverilog");
  assert.equal(detectLanguage("создай HTML5 страницу"), "html");
  assert.equal(detectLanguage("сделай стили CSS3"), "css");
  assert.equal(detectLanguage("обычный вопрос"), null);
});

test("generates distinct C and C++ projects with explicit standards", () => {
  const c = buildLanguageProject("создай программу на C");
  const cpp = buildLanguageProject("создай программу на C++");
  assert.ok(c && cpp);
  assert.equal(c.title, "c-lab");
  assert.equal(cpp.title, "cpp-lab");
  assert.match(c.next, /c17/);
  assert.match(cpp.next, /c\+\+20/);
});

test("generates templates for newly registered language families", () => {
  for (const [request, expected] of [
    ["создай на Dart", "dart-lab"], ["создай на Lua", "lua-lab"],
    ["создай на Perl", "perl-lab"], ["создай на Zig", "zig-lab"],
    ["создай на Scala", "scala-lab"], ["создай на Elixir", "elixir-lab"],
    ["создай на Haskell", "haskell-lab"], ["создай на PowerShell", "powershell-lab"],
  ]) {
    assert.equal(buildLanguageProject(request)?.title, expected);
  }
});

test("generates Python project but refuses execution without an isolated runner", async () => {
  const project = buildLanguageProject("создай проект на Python");
  assert.ok(project);
  const result = await runProject(project);
  assert.equal(result.ok, false);
  assert.equal(result.command, "python3 -m unittest discover -s . -p test_*.py");
  assert.match(result.output, /Docker недоступен|изолированный toolchain runner/);
});

test("generates R, MATLAB, Solidity and assembly starter projects", () => {
  const cases: Array<[string, string, RegExp]> = [
    ["создай скрипт R для статистики", "r-lab", /Rscript/],
    ["сделай проект MATLAB", "matlab-lab", /matlab -batch/],
    ["создай smart contract на Solidity", "solidity-lab", /solc/],
    ["напиши x86-64 assembly", "assembly-lab", /nasm/],
  ];
  for (const [request, title, command] of cases) {
    const project = buildLanguageProject(request);
    assert.ok(project);
    assert.equal(project.title, title);
    assert.match(project.next, command);
  }
});

test("generates Bash and SystemVerilog starter projects", () => {
  const bash = buildLanguageProject("создай Bash shell script");
  const hdl = buildLanguageProject("напиши модуль SystemVerilog");
  assert.ok(bash && hdl);
  assert.equal(bash.title, "bash-lab");
  assert.match(bash.files.find((file) => file.path === "main.sh")?.content ?? "", /set -Eeuo pipefail/);
  assert.match(bash.next, /bash -n/);
  assert.equal(hdl.title, "systemverilog-lab");
  assert.ok(hdl.files.some((file) => file.path === "rtl/tiny8_counter.sv"));
  assert.ok(hdl.files.some((file) => file.path === "sim/tiny8_counter_tb.sv"));
  assert.match(hdl.next, /iverilog/);
});

test("generates accessible HTML5 and responsive CSS starter projects", () => {
  const html = buildLanguageProject("создай HTML5 страницу");
  const css = buildLanguageProject("сделай стили CSS3");
  assert.ok(html && css);
  assert.equal(html.title, "html-lab");
  assert.ok(html.files.some((file) => file.path === "index.html" && /viewport/.test(file.content)));
  assert.ok(html.files.some((file) => file.path === "app.js"));
  assert.equal(css.title, "css-lab");
  assert.ok(css.files.some((file) => file.path === "styles.css" && /box-sizing/.test(file.content)));
  assert.match(css.next, /адаптивность/);
});
