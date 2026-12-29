import assert from "node:assert/strict";
import { test } from "node:test";
import { detectToolchainLanguage, getToolchainSpec, listToolchainSpecs, normalizeToolchainLanguage, toolchainCapabilities } from "./toolchain-registry.ts";

test("normalizes common language aliases without guessing unknown languages", () => {
  assert.equal(normalizeToolchainLanguage(" C++ "), "cpp");
  assert.equal(normalizeToolchainLanguage("HTML5"), "html");
  assert.equal(normalizeToolchainLanguage("System Verilog"), "systemverilog");
  assert.equal(normalizeToolchainLanguage("F#"), "fsharp");
  assert.equal(normalizeToolchainLanguage("unknown-language"), null);
});

test("registry covers the supported language families with argv-based commands", () => {
  const specs = listToolchainSpecs();
  assert.ok(specs.length >= 46);
  for (const spec of specs) {
    assert.ok(spec.displayName.length > 0);
    assert.ok(spec.minimumVersion.length > 0);
    assert.ok(spec.versionCommand.executable.length > 0);
    for (const command of [spec.versionCommand, spec.syntaxCheck, spec.build, spec.test]) {
      if (!command) continue;
      assert.ok(Array.isArray(command.args));
      assert.equal("shell" in command, false);
    }
  }
});

test("returns defensive copies so callers cannot mutate the registry", () => {
  const first = getToolchainSpec("rust");
  assert.ok(first);
  (first.notes as string[]).push("caller mutation");
  (first.versionCommand.args as string[]).push("--caller-mutation");
  const second = getToolchainSpec("rust");
  assert.ok(second);
  assert.equal(second.notes.includes("caller mutation"), false);
  assert.equal(second.versionCommand.args.includes("--caller-mutation"), false);
});

test("reports capabilities separately from actual tool availability", () => {
  assert.deepEqual(toolchainCapabilities("python"), {
    language: "python",
    canCheckSyntax: true,
    canBuild: false,
    canTest: true,
    requiresProjectConfiguration: false,
  });
  assert.equal(toolchainCapabilities("unknown"), null);
  assert.equal(toolchainCapabilities("html")?.canBuild, false);
});

test("detects languages from natural engineering requests", () => {
  assert.equal(detectToolchainLanguage("Собери приложение на C++"), "cpp");
  assert.equal(detectToolchainLanguage("Напиши скрипт на Bash"), "bash");
  assert.equal(detectToolchainLanguage("Создай страницу HTML5 и CSS3"), "html");
  assert.equal(detectToolchainLanguage("Разработай сервис на Go"), "go");
  assert.equal(detectToolchainLanguage("Численное моделирование на Fortran"), "fortran");
  assert.equal(detectToolchainLanguage("Анализ данных на Julia"), "julia");
  assert.equal(detectToolchainLanguage("Создай backend на Clojure"), "clojure");
  assert.equal(detectToolchainLanguage("Напиши сервис на Erlang"), "erlang");
  assert.equal(detectToolchainLanguage("Проект на F#"), "fsharp");
  assert.equal(detectToolchainLanguage("Собери утилиту на Nim"), "nim");
  assert.equal(detectToolchainLanguage("Напиши модуль на Ada"), "ada");
  assert.equal(detectToolchainLanguage("Система учёта на COBOL"), "cobol");
  assert.equal(detectToolchainLanguage("Логическая программа на Prolog"), "prolog");
  assert.equal(detectToolchainLanguage("Веб-приложение на Racket"), "racket");
  assert.equal(detectToolchainLanguage("Скрипт на Scheme"), "scheme");
  assert.equal(detectToolchainLanguage("Напиши численный модуль на Crystal"), "crystal");
  assert.equal(detectToolchainLanguage("Сделай вычислительную модель на OCaml"), "ocaml");
  assert.equal(detectToolchainLanguage("Скрипт на F#"), "fsharp");
  assert.equal(detectToolchainLanguage("Код на Groovy"), "groovy");
  assert.equal(detectToolchainLanguage("Привет, как дела?"), null);
});
