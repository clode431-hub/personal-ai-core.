import type { Project } from "./coding-agent.ts";

export type Language = "python" | "c" | "java" | "kotlin" | "rust" | "go" | "php" | "ruby" | "csharp" | "swift" | "typescript" | "javascript" | "sql";

export function detectLanguage(text: string): Language | null {
  if (/typescript|\bts\b|тайпскрипт/i.test(text)) return "typescript";
  if (/\bpython|питон/i.test(text)) return "python";
  if (/c\+\+|\bcpp\b|си плюс/i.test(text)) return "c";
  if (/\bkotlin|котлин/i.test(text)) return "kotlin";
  if (/\bjava\b|джава/i.test(text)) return "java";
  if (/\brust\b|раст/i.test(text)) return "rust";
  if (/\bgolang|\bgo\b|голанг/i.test(text)) return "go";
  if (/\bphp\b/i.test(text)) return "php";
  if (/\bruby|руби/i.test(text)) return "ruby";
  if (/c#|csharp|си шарп/i.test(text)) return "csharp";
  if (/\bswift\b|свифт/i.test(text)) return "swift";
  if (/\bsql\b/i.test(text)) return "sql";
  if (/игр|javascript|\bjs\b/i.test(text)) return "javascript";
  return null;
}

function project(title: string, files: Project["files"], next: string): Project {
  return { title, files, next };
}

export function buildLanguageProject(text: string): Project | null {
  const language = detectLanguage(text);
  if (!language) return null;
  if (language === "python") return project("python-lab", [
    { path: "main.py", content: "def ready():\n    return \"python ok\"\n" },
    { path: "test_main.py", content: "import unittest\nfrom main import ready\n\nclass Ready(unittest.TestCase):\n    def test_ready(self):\n        self.assertEqual(ready(), \"python ok\")\n" },
  ], "python3 -m unittest test_main.py");
  if (language === "c") return project("c-lab", [{ path: "main.c", content: "#include <stdio.h>\nint main(void) { puts(\"c ok\"); return 0; }\n" }], "gcc -o app main.c && ./app");
  if (language === "java") return project("java-lab", [{ path: "Main.java", content: "public class Main { public static void main(String[] args) { System.out.println(\"java ok\"); } }\n" }], "javac Main.java && java Main");
  if (language === "kotlin") return project("kotlin-lab", [{ path: "Main.kt", content: "fun main() { println(\"kotlin ok\") }\n" }], "kotlinc Main.kt -include-runtime -d app.jar && java -jar app.jar");
  if (language === "rust") return project("rust-lab", [{ path: "main.rs", content: "fn main() { println!(\"rust ok\"); }\n" }], "rustc main.rs -o app && ./app");
  if (language === "go") return project("go-lab", [{ path: "main.go", content: "package main\nimport \"fmt\"\nfunc main() { fmt.Println(\"go ok\") }\n" }], "go run main.go");
  if (language === "php") return project("php-lab", [{ path: "main.php", content: "<?php echo \"php ok\\n\";\n" }], "php main.php");
  if (language === "ruby") return project("ruby-lab", [{ path: "main.rb", content: "puts \"ruby ok\"\n" }], "ruby main.rb");
  if (language === "csharp") return project("csharp-lab", [{ path: "Program.cs", content: "Console.WriteLine(\"csharp ok\");\n" }], "dotnet run");
  if (language === "swift") return project("swift-lab", [{ path: "main.swift", content: "print(\"swift ok\")\n" }], "swiftc main.swift -o app && ./app");
  if (language === "sql") return project("sql-lab", [{ path: "schema.sql", content: "create table notes (id integer primary key, text text);\n" }], "SQL здесь не исполняется: базы нет.");
  if (language === "typescript") return project("ts-lab", [
    { path: "src/main.ts", content: "export function ready() { return \"ts ok\"; }\n" },
    { path: "src/main.test.ts", content: "import assert from \"node:assert/strict\";\nimport test from \"node:test\";\nimport { ready } from \"./main.ts\";\ntest(\"ready\", () => assert.equal(ready(), \"ts ok\"));\n" },
  ], "node --experimental-strip-types --test src/main.test.ts");
  return project("js-lab", [
    { path: "src/main.js", content: "export function ready() { return \"js ok\"; }\n" },
    { path: "src/main.test.js", content: "import assert from \"node:assert/strict\";\nimport test from \"node:test\";\nimport { ready } from \"./main.js\";\ntest(\"ready\", () => assert.equal(ready(), \"js ok\"));\n" },
  ], "node --test src/main.test.js");
}
