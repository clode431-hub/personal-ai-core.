import type { Project } from "./coding-agent.ts";

type AdvancedLanguage = "fortran" | "julia" | "ocaml" | "clojure" | "erlang" | "fsharp" | "groovy" | "nim" | "crystal" | "ada" | "cobol" | "prolog" | "racket" | "scheme";

const DETECTORS: Array<[RegExp, AdvancedLanguage]> = [
  [/\\bfortran\\b|\\bf90\\b|\\bf95\\b/i, "fortran"],
  [/\\bjulia\\b/i, "julia"],
  [/\\bocaml\\b/i, "ocaml"],
  [/\\bclojure\\b|\\bclj\\b/i, "clojure"],
  [/\\berlang\\b|\\berl\\b/i, "erlang"],
  [/(?:f#(?![a-z])|\\bfsharp\\b|\\bf sharp\\b)/i, "fsharp"],
  [/\\bgroovy\\b/i, "groovy"],
  [/\\bnim\\b/i, "nim"],
  [/\\bcrystal\\b/i, "crystal"],
  [/\\bada\\b/i, "ada"],
  [/\\bcobol\\b/i, "cobol"],
  [/\\bprolog\\b/i, "prolog"],
  [/\\bracket\\b/i, "racket"],
  [/\\bscheme\\b/i, "scheme"],
];

const STARTERS: Record<AdvancedLanguage, { path: string; content: string; run: string }> = {
  fortran: { path: "main.f90", content: 'program main\n  implicit none\n  print *, "fortran ok"\nend program main\n', run: "gfortran -std=f2018 -Wall -Wextra main.f90 -o app && ./app" },
  julia: { path: "main.jl", content: 'function main()\n    println("julia ok")\nend\nmain()\n', run: "julia --project=. main.jl" },
  ocaml: { path: "main.ml", content: 'let () = print_endline "ocaml ok"\n', run: "ocaml main.ml" },
  clojure: { path: "src/main.clj", content: '(ns main)\n(println "clojure ok")\n', run: "clojure -M -m main" },
  erlang: { path: "src/main.erl", content: '-module(main).\n-export([start/0]).\nstart() -> io:format("erlang ok~n").\n', run: "erlc src/main.erl && erl -noshell -pa src -s main start -s init stop" },
  fsharp: { path: "Program.fs", content: 'printfn "fsharp ok"\n', run: "dotnet fsi Program.fs" },
  groovy: { path: "main.groovy", content: 'println "groovy ok"\n', run: "groovy main.groovy" },
  nim: { path: "main.nim", content: 'echo "nim ok"\n', run: "nim c -r main.nim" },
  crystal: { path: "main.cr", content: 'puts "crystal ok"\n', run: "crystal run main.cr" },
  ada: { path: "main.adb", content: 'with Ada.Text_IO; use Ada.Text_IO;\nprocedure Main is\nbegin\n   Put_Line ("ada ok");\nend Main;\n', run: "gnatmake main.adb && ./main" },
  cobol: { path: "main.cob", content: '       IDENTIFICATION DIVISION.\n       PROGRAM-ID. MAIN.\n       PROCEDURE DIVISION.\n           DISPLAY "cobol ok".\n           STOP RUN.\n', run: "cobc -x -free main.cob -o app && ./app" },
  prolog: { path: "main.pl", content: 'main :- writeln("prolog ok").\n:- initialization(main, main).\n', run: "swipl -q -s main.pl" },
  racket: { path: "main.rkt", content: '#lang racket\n(displayln "racket ok")\n', run: "racket main.rkt" },
  scheme: { path: "main.scm", content: '(display "scheme ok") (newline)\n', run: "guile main.scm" },
};

export function detectAdvancedLanguage(input: string): AdvancedLanguage | null {
  return DETECTORS.find(([pattern]) => pattern.test(input))?.[1] ?? null;
}

export function buildAdvancedLanguageProject(input: string): Project | null {
  const language = detectAdvancedLanguage(input);
  if (!language) return null;
  const starter = STARTERS[language];
  return {
    title: `${language}-lab`,
    files: [
      { path: starter.path, content: starter.content },
      { path: "README.md", content: `# ${language} starter\\n\\nGenerated minimal project. Pin the compiler/runtime and dependencies before production use.\\n\\nRun: \`${starter.run}\`\\n` },
    ],
    next: starter.run,
  };
}
