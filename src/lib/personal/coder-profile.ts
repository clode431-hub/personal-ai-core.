export type CoderLanguage = {
  id: string;
  title: string;
  extensions: string[];
  run: string;
  notes: string;
};

export const coderLanguages: CoderLanguage[] = [
  { id: "javascript", title: "JavaScript", extensions: [".js"], run: "node --test src/main.test.js", notes: "Запускается в песочнице Node." },
  { id: "typescript", title: "TypeScript", extensions: [".ts"], run: "node --experimental-strip-types --test src/main.test.ts", notes: "Без tsc: проверка через Node." },
  { id: "python", title: "Python", extensions: [".py"], run: "python3 -m unittest test_main.py", notes: "Изолированный каталог." },
  { id: "c", title: "C / C++", extensions: [".c", ".cpp"], run: "gcc -o app main.c && ./app", notes: "Нужен gcc. Если его нет, сборка честно упадёт." },
  { id: "java", title: "Java", extensions: [".java"], run: "javac Main.java && java Main", notes: "Нужен JDK." },
  { id: "kotlin", title: "Kotlin", extensions: [".kt"], run: "kotlinc Main.kt -include-runtime -d app.jar && java -jar app.jar", notes: "Без kotlinc остаётся исходник." },
  { id: "rust", title: "Rust", extensions: [".rs"], run: "rustc main.rs -o app && ./app", notes: "Нужен rustc." },
  { id: "go", title: "Go", extensions: [".go"], run: "go run main.go", notes: "Нужен Go. Сеть для модулей не открываю." },
  { id: "php", title: "PHP", extensions: [".php"], run: "php main.php", notes: "Нужен php." },
  { id: "ruby", title: "Ruby", extensions: [".rb"], run: "ruby main.rb", notes: "Нужен ruby." },
  { id: "csharp", title: "C#", extensions: [".cs"], run: "dotnet run", notes: "Без dotnet остаётся исходник." },
  { id: "swift", title: "Swift", extensions: [".swift"], run: "swiftc main.swift -o app && ./app", notes: "На этом сервере Swift обычно нет." },
  { id: "sql", title: "SQL", extensions: [".sql"], run: "не запускается", notes: "Только исходник, без базы." },
];

export const coderProfile = {
  role: "executor",
  temperature: 0.1,
  topP: 0.9,
  maxTokens: 8192,
  rules: [
    "Пиши рабочие файлы, не план.",
    "Добавляй тест, если язык его поддерживает.",
    "Не говори, что собрал, пока исполнитель не подтвердил.",
    "После падения правь известную ошибку и запускай снова.",
    "Не выдавай учебное ядро за Windows и RTL за готовый чип.",
  ],
};

export function formatCoderProfile(): string {
  const langs = coderLanguages.map((item) => `${item.title}: ${item.run}`).join("\n");
  return [
    `Исполнитель: temperature ${coderProfile.temperature}, top_p ${coderProfile.topP}, max_tokens ${coderProfile.maxTokens}.`,
    "Правила:",
    ...coderProfile.rules.map((rule) => "- " + rule),
    "Языки:",
    langs,
  ].join("\n");
}
