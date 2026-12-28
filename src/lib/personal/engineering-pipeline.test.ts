import assert from "node:assert/strict";
import { test } from "node:test";
import { runEngineeringPipeline } from "./engineering-pipeline.ts";

test("a software request is planned and built but not executed without isolation", async () => {
  const result = await runEngineeringPipeline("разработай проект заметок");
  assert.equal(result.ran, false);
  assert.equal(result.ok, false);
  assert.match(result.text, /Запуск отключён/);
});

test("a processor request is not marked as simulated", async () => {
  const result = await runEngineeringPipeline("создай проект процессора");
  assert.equal(result.ran, false);
  assert.match(result.text, /не запускался/);
});
