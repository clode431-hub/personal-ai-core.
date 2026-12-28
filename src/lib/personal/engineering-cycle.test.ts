import assert from "node:assert/strict";
import { test } from "node:test";
import { runEngineeringCycle } from "./engineering-cycle.ts";

test("software project is generated but not executed without a sandbox", async () => {
  const report = await runEngineeringCycle("разработай проект заметок");
  assert.equal(report.ok, false);
  assert.equal(report.ran, false);
  assert.match(report.text, /Задача/);
  assert.match(report.text, /безопасная песочница недоступна/);
});

test("Windows request is explicitly scoped as an educational kernel", async () => {
  const report = await runEngineeringCycle("Создай операционную систему уровня Windows 10");
  assert.match(report.text, /не Windows 10/);
  assert.equal(report.ran, false);
});
