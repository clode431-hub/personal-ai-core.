import assert from "node:assert/strict";
import { test } from "node:test";
import { reflect } from "./reflect.ts";
import { createTaskPlan } from "./task-plan.ts";

test("reflection keeps the full answer and adds checks", () => {
  const long = "Ответ. ".repeat(200);
  const result = reflect(long, createTaskPlan("analysis"));
  assert.equal(result.text, long);
  assert.ok(result.checks.length > 0);
});
