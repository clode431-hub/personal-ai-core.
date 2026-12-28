import type { Project } from "./coding-agent.ts";

export function wantsCompiler(text: string): boolean {
  return /компилятор|парсер|свой язык/i.test(text);
}

export function buildCompilerProject(): Project {
  return {
    title: "tiny-lang",
    files: [
      {
        path: "src/main.js",
        content: "export function compile(source) {\n  const tokens = String(source).trim().split(/\\s+/);\n  if (tokens[0] !== \"print\") throw new Error(\"unknown statement\");\n  const value = tokens.slice(1).join(\" \").replace(/^\"|\"$/g, \"\");\n  return value;\n}\n",
      },
      {
        path: "src/main.test.js",
        content: "import assert from \"node:assert/strict\";\nimport test from \"node:test\";\nimport { compile } from \"./main.js\";\n\ntest(\"prints a string\", () => {\n  assert.equal(compile('print \"hi\"'), \"hi\");\n});\n\ntest(\"rejects unknown code\", () => {\n  assert.throws(() => compile(\"nope\"), /unknown statement/);\n});\n",
      },
      {
        path: "README.md",
        content: "# tiny-lang\n\nУчебный компилятор одной команды print. Это не C и не Swift.\nПроверка: `node --test src/main.test.js`.\n",
      },
    ],
    next: "Дальше: числа, переменные, условия. Полный язык это не выдаёт.",
  };
}
