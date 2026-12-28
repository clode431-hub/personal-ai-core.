import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProject } from "./coding-agent.ts";
import { repairAndRerun } from "./repair.ts";

test("does not claim repair and rerun while execution is disabled", async () => {
  const broken = buildProject("разработай проект заметок");
  broken.files = broken.files.map((file) =>
    file.path === "src/main.js"
      ? { ...file, content: "export function run(input) {\n  return String(input ?? \"\");\n}\n" }
      : file,
  );
  const report = await repairAndRerun(broken);
  assert.equal(report.before.ok, false);
  assert.match(report.before.output, /Запуск отключён/);
  assert.equal(report.changed, null);
  assert.equal(report.after, null);
});
