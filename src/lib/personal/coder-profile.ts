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
  { id: "c", title: "C / C++", extensions: [".c", ".cpp"], run: "gcc/clang + отдельный sandbox", notes: "Требуется отдельный изолированный native runner.", executableHere: false },
  { id: "java", title: "Java", extensions: [".java"], run: "javac + java в sandbox", notes: "Требуется отдельный изолированный JDK runner.", executableHere: false },
  { id: "kotlin", title: "Kotlin", extensions: [".kt"], run: "kotlinc в sandbox", notes: "Требуется отдельный изолированный Kotlin runner.", executableHere: false },
  { id: "rust", title: "Rust", extensions: [".rs"], run: "rustc в sandbox", notes: "Требуется отдельный изолированный Rust runner.", executableHere: false },
  { id: "go", title: "Go", extensions: [".go"], run: "go test в sandbox", notes: "Требуется отдельный изолированный Go runner.", executableHere: false },
  { id: "php", title: "PHP", extensions: [".php"], run: "php в sandbox", notes: "Требуется отдельный изолированный PHP runner.", executableHere: false },
  { id: "ruby", title: "Ruby", extensions: [".rb"], run: "ruby в sandbox", notes: "Требуется отдельный изолированный Ruby runner.", executableHere: false },
  { id: "csharp", title: "C#", extensions: [".cs"], run: "dotnet в sandbox", notes: "Требуется отдельный изолированный .NET runner.", executableHere: false },
  { id: "swift", title: "Swift", extensions: [".swift"], run: "swiftc в sandbox", notes: "Требуется отдельный изолированный Swift runner.", executableHere: false },
  { id: "sql", title: "SQL", extensions: [".sql"], run: "нужна изолированная тестовая БД", notes: "Требуется отдельная временная БД и SQL sandbox.", executableHere: false },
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
