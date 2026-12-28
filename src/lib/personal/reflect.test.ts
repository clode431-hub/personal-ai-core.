import assert from "node:assert/strict";
import { test } from "node:test";
import { reflect } from "./reflect.ts";
import { createTaskPlan } from "./task-plan.ts";

test("reflection preserves the complete answer and separates requested from completed checks", () => {
  const long = "Ответ. ".repeat(200);
  const result = reflect(long, createTaskPlan("analysis"));
  assert.equal(result.text, long);
  assert.ok(result.requestedChecks.length > 0);
  assert.deepEqual(result.completedChecks.map((check) => check.name), ["non-empty", "bounded-length"]);
  assert.ok(result.warnings.some((warning) => warning.includes("фактическая проверка")));
});

test("empty answers fail the non-empty integrity check", () => {
  const result = reflect("  ", createTaskPlan("general"));
  assert.equal(result.completedChecks.find((check) => check.name === "non-empty")?.passed, false);
  assert.ok(result.warnings.includes("Ответ пустой."));
});
