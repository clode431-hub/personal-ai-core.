import assert from "node:assert/strict";
import { test } from "node:test";
import { runEngineeringPipeline } from "./engineering-pipeline.ts";

test("a software request is planned, built and tested", async () => {
  const result = await runEngineeringPipeline("разработай проект заметок");
  assert.equal(result.ran, true);
  assert.equal(result.ok, true);
  assert.match(result.text, /прошло/);
});

test("a processor request is not marked as simulated", async () => {
  const result = await runEngineeringPipeline("создай проект процессора");
  assert.equal(result.ran, false);
  assert.match(result.text, /не запускался/);
});
