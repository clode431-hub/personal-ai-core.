export type CoderLanguage = {
  id: string;
  title: string;
  extensions: string[];
  run: string;
  notes: string;
  executableHere: boolean;
};

export const coderLanguages: CoderLanguage[] = [
  { id: "javascript", title: "JavaScript", extensions: [".js"], run: "node --test src/main.test.js", notes: "Запускается в ограниченном Node runner.", executableHere: true },
  { id: "typescript", title: "TypeScript", extensions: [".ts"], run: "node --experimental-strip-types --test src/main.test.ts", notes: "Требуется отдельный изолированный TypeScript runner.", executableHere: false },
  { id: "python", title: "Python", extensions: [".py"], run: "python3 -m unittest test_main.py", notes: "Требуется отдельный изолированный Python runner.", executableHere: false },
  { id: "c", title: "C", extensions: [".c"], run: "cc -std=c17 в sandbox", notes: "Требуется отдельный изолированный native runner.", executableHere: false },
  { id: "cpp", title: "C++", extensions: [".cpp", ".hpp"], run: "c++ -std=c++20 в sandbox", notes: "Требуется отдельный изолированный native runner.", executableHere: false },
  { id: "java", title: "Java", extensions: [".java"], run: "javac + java в sandbox", notes: "Требуется отдельный изолированный JDK runner.", executableHere: false },
  { id: "kotlin", title: "Kotlin", extensions: [".kt"], run: "kotlinc в sandbox", notes: "Требуется отдельный изолированный Kotlin runner.", executableHere: false },
  { id: "rust", title: "Rust", extensions: [".rs"], run: "rustc в sandbox", notes: "Требуется отдельный изолированный Rust runner.", executableHere: false },
  { id: "go", title: "Go", extensions: [".go"], run: "go test в sandbox", notes: "Требуется отдельный изолированный Go runner.", executableHere: false },
  { id: "php", title: "PHP", extensions: [".php"], run: "php в sandbox", notes: "Требуется отдельный изолированный PHP runner.", executableHere: false },
  { id: "ruby", title: "Ruby", extensions: [".rb"], run: "ruby в sandbox", notes: "Требуется отдельный изолированный Ruby runner.", executableHere: false },
  { id: "csharp", title: "C#", extensions: [".cs"], run: "dotnet в sandbox", notes: "Требуется отдельный изолированный .NET runner.", executableHere: false },
  { id: "swift", title: "Swift", extensions: [".swift"], run: "swiftc в sandbox", notes: "Требуется отдельный изолированный Swift runner.", executableHere: false },
  { id: "sql", title: "SQL", extensions: [".sql"], run: "нужна изолированная тестовая БД", notes: "Требуется отдельная временная БД и SQL sandbox.", executableHere: false },
  { id: "dart", title: "Dart / Flutter", extensions: [".dart"], run: "dart test в sandbox", notes: "Требуется изолированный Dart/Flutter SDK.", executableHere: false },
  { id: "lua", title: "Lua", extensions: [".lua"], run: "lua в sandbox", notes: "Требуется изолированный Lua runtime.", executableHere: false },
  { id: "perl", title: "Perl", extensions: [".pl"], run: "prove в sandbox", notes: "Требуется изолированный Perl runtime.", executableHere: false },
  { id: "zig", title: "Zig", extensions: [".zig"], run: "zig build test в sandbox", notes: "Требуется закреплённая версия Zig toolchain.", executableHere: false },
  { id: "scala", title: "Scala", extensions: [".scala"], run: "scala-cli test в sandbox", notes: "Требуется изолированный Scala/JVM toolchain.", executableHere: false },
  { id: "elixir", title: "Elixir", extensions: [".ex", ".exs"], run: "mix test в sandbox", notes: "Требуется изолированный Elixir/OTP runtime.", executableHere: false },
  { id: "haskell", title: "Haskell", extensions: [".hs"], run: "cabal test в sandbox", notes: "Требуется изолированный GHC toolchain.", executableHere: false },
  { id: "objective-c", title: "Objective-C", extensions: [".m", ".h"], run: "clang/XCTest в sandbox", notes: "Требуется совместимый Apple SDK для Foundation/UIKit.", executableHere: false },
  { id: "powershell", title: "PowerShell", extensions: [".ps1"], run: "pwsh + Pester в sandbox", notes: "Требуется изолированный PowerShell 7 runtime.", executableHere: false },
];

export const coderProfile = {
  role: "executor",
  temperature: 0.15,
  topP: 0.92,
  maxTokens: 16384,
  rules: [
    "Пиши рабочие файлы, не план.",
    "Добавляй тест, если язык его поддерживает.",
    "Не говори, что собрал, пока исполнитель не подтвердил.",
    "После падения анализируй фактический вывод, правь минимальную причину и повторяй тест только в изолированном runner.",
    "Не выдавай учебное ядро за Windows и RTL за готовый чип.",
  ],
};

export function formatCoderProfile(): string {
  const langs = coderLanguages.map((item) => `${item.title}: ${item.run} — ${item.executableHere ? "доступно в текущем ограниченном runner" : item.notes}`).join("\n");
  return [
    `Исполнитель: temperature ${coderProfile.temperature}, top_p ${coderProfile.topP}, max_tokens ${coderProfile.maxTokens}.`,
    "Правила:",
    ...coderProfile.rules.map((rule) => "- " + rule),
    "Языки:",
    langs,
  ].join("\n");
}
