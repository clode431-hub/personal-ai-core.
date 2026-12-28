import assert from "node:assert/strict";
import { test } from "node:test";
import { runEngineeringCycle } from "./engineering-cycle.ts";

test("a software request is planned and generated but not executed without isolation", async () => {
  const report = await runEngineeringCycle("разработай проект заметок");
  assert.equal(report.ok, false);
  assert.equal(report.ran, false);
  assert.match(report.text, /Запуск отключён/);
  assert.match(report.text, /1\. Задача/);
  assert.match(report.text, /9\. Проект/);
});

test("windows is an educational kernel, not the product", async () => {
  const report = await runEngineeringCycle("Создай операционную систему уровня Windows 10");
  assert.match(report.text, /не Windows 10/);
  assert.equal(report.ran, false);
});
