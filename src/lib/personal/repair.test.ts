import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProject } from "./coding-agent.ts";
import { repairAndRerun } from "./repair.ts";

test("does not claim to rerun an auto-repaired project without an isolated runner", async () => {
  const broken = buildProject("разработай проект заметок");
  broken.files = broken.files.map((file) =>
    file.path === "src/main.js"
      ? { ...file, content: "export function run(input) {\n  return String(input ?? \"\");\n}\n" }
      : file,
  );
  const report = await repairAndRerun(broken);
  assert.equal(report.before.ok, false);
  assert.equal(report.changed, "src/main.js");
  assert.equal(report.after?.ok, false);
  assert.match(report.after?.output ?? "", /Запуск отключён/);
});
