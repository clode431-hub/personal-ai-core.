import type { Project } from "./coding-agent.ts";

export type Language = "python" | "c" | "java" | "rust" | "swift" | "javascript";

export function detectLanguage(text: string): Language | null {
  if (/\bpython|\u043fитон/i.test(text)) return "python";
  if (/c\+\+|\bcpp\b|\u0441и плюс/i.test(text)) return "c";
  if (/\bjava\b|\u0434жава/i.test(text)) return "java";
  if (/\brust\b|\u0440аст/i.test(text)) return "rust";
  if (/\bswift\b|\u0441вифт/i.test(text)) return "swift";
  if (/\u0438гр|javascript|\bjs\b/i.test(text)) return "javascript";
  return null;
}

export function buildLanguageProject(text: string): Project | null {
  const language = detectLanguage(text);
  if (!language) return null;
  if (language === "python") {
    return {
      title: "python-lab",
      files: [
        { path: "main.py", content: "def ready():\n    return \"python ok\"\n" },
        {
          path: "test_main.py",
          content: "import unittest\nfrom main import ready\n\nclass Ready(unittest.TestCase):\n    def test_ready(self):\n        self.assertEqual(ready(), \"python ok\")\n\nif __name__ == \"__main__\":\n    unittest.main()\n",
        },
      ],
      next: "Запуск: python3 -m unittest test_main.py. Изолированный каталог, без доступа к домашней папке.",
    };
  }
  if (language === "c") {
    return {
      title: "c-lab",
      files: [{ path: "main.c", content: "#include <stdio.h>\nint main(void) {\n  puts(\"c ok\");\n  return 0;\n}\n" }],
      next: "Запуск: gcc -o app main.c && ./app. Если gcc нет, сборка честно упадёт.",
    };
  }
  if (language === "java") {
    return {
      title: "java-lab",
      files: [{ path: "Main.java", content: "public class Main {\n  public static void main(String[] args) {\n    System.out.println(\"java ok\");\n  }\n}\n" }],
      next: "Запуск: javac Main.java && java Main.",
    };
  }
  if (language === "rust") {
    return {
      title: "rust-lab",
      files: [{ path: "main.rs", content: "fn main() {\n    println!(\"rust ok\");\n}\n" }],
      next: "Запуск: rustc main.rs -o app && ./app. Если rustc нет, сборка честно упадёт.",
    };
  }
  if (language === "swift") {
    return {
      title: "swift-lab",
      files: [{ path: "main.swift", content: "print(\"swift ok\")\n" }],
      next: "Запуск: swiftc main.swift -o app && ./app. Без Swift на сервере это только исходник.",
    };
  }
  return {
    title: "js-game",
    files: [
      { path: "src/main.js", content: "export function score() { return 1; }\n" },
      {
        path: "src/main.test.js",
        content: "import assert from \"node:assert/strict\";\nimport test from \"node:test\";\nimport { score } from \"./main.js\";\n\ntest(\"game score starts\", () => {\n  assert.equal(score(), 1);\n});\n",
      },
    ],
    next: "Учебная игра на JS. Запуск: node --test src/main.test.js.",
  };
}
