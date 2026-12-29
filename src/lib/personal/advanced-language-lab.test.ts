import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAdvancedLanguageProject, detectAdvancedLanguage } from "./advanced-language-lab.ts";

const cases: Array<[string, string]> = [
  ["создай проект на Fortran", "fortran"],
  ["напиши программу на Julia", "julia"],
  ["создай OCaml приложение", "ocaml"],
  ["проект на Clojure", "clojure"],
  ["напиши Erlang сервис", "erlang"],
  ["создай на F#", "fsharp"],
  ["проект Groovy", "groovy"],
  ["напиши на Nim", "nim"],
  ["создай Crystal программу", "crystal"],
  ["проект Ada", "ada"],
  ["напиши COBOL", "cobol"],
  ["создай Prolog базу", "prolog"],
  ["проект на Racket", "racket"],
  ["напиши Scheme", "scheme"],
];

test("detects the additional registered language families", () => {
  for (const [prompt, expected] of cases) assert.equal(detectAdvancedLanguage(prompt), expected, prompt);
});

test("creates a starter project with source and run instructions", () => {
  const project = buildAdvancedLanguageProject("создай проект на Julia");
  assert.ok(project);
  assert.equal(project.title, "julia-lab");
  assert.ok(project.files.some((file) => file.path === "main.jl"));
  assert.match(project.next, /julia/);
});

test("does not claim a project for unrelated prompts", () => {
  assert.equal(buildAdvancedLanguageProject("расскажи о погоде"), null);
});
