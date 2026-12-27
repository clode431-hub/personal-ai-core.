import type { Project } from "./coding-agent.ts";

export function wantsOs(text: string): boolean {
  return /(свою ос|операционн(?:ую|ая) систем|ядро linux|драйвер)/i.test(text);
}

export function buildOsProject(): Project {
  return {
    title: "tiny-os",
    files: [
      {
        path: "src/main.js",
        content: "export function schedule(tasks) {\n  return tasks.filter((task) => task.ready).map((task) => task.name);\n}\n",
      },
      {
        path: "src/main.test.js",
        content: "import assert from \"node:assert/strict\";\nimport test from \"node:test\";\nimport { schedule } from \"./main.js\";\n\ntest(\"runs only ready tasks\", () => {\n  assert.deepEqual(schedule([{ name: \"a\", ready: true }, { name: \"b\", ready: false }]), [\"a\"]);\n});\n",
      },
      {
        path: "README.md",
        content: "# tiny-os\n\nУчебный планировщик задач. Это не Windows и не ядро Linux.\nПроверка: `node --test src/main.test.js`.\n",
      },
    ],
    next: "Дальше: очередь, таймер, простой драйвер. Систему целиком это не выдаёт.",
  };
}
