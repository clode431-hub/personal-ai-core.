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
        content: "export function schedule(tasks) {\n  return tasks.filter((task) => task.ready).map((task) => task.name);\n}\n\nexport function enqueue(queue, task) {\n  return task.ready ? [...queue, task.name] : queue;\n}\n",
      },
      {
        path: "src/main.test.js",
        content: "import assert from \"node:assert/strict\";\nimport test from \"node:test\";\nimport { enqueue, schedule } from \"./main.js\";\n\ntest(\"runs only ready tasks\", () => {\n  assert.deepEqual(schedule([{ name: \"a\", ready: true }, { name: \"b\", ready: false }]), [\"a\"]);\n});\n\ntest(\"queue keeps ready tasks in order\", () => {\n  assert.deepEqual(enqueue(enqueue([], { name: \"a\", ready: true }), { name: \"b\", ready: false }), [\"a\"]);\n});\n",
      },
      {
        path: "README.md",
        content: "# tiny-os\n\nУчебный планировщик и очередь. Это не Windows и не ядро Linux.\nПроверка: `node --test src/main.test.js`.\n",
      },
    ],
    next: "Дальше: таймер и простой драйвер. Систему целиком это не выдаёт.",
  };
}
