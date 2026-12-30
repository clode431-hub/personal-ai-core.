import assert from "node:assert/strict";
import { test } from "node:test";
import { plan } from "./planner.ts";

test("plans a web generation request", () => {
  const result = plan("создай сайт-портфолио");
  assert.equal(result.steps.length, 1);
  assert.deepEqual(result.steps[0], {
    action: "generate",
    target: "web",
    reason: "Запрос на веб-продукт",
  });
});

test("keeps independent actions in deterministic order", () => {
  const result = plan("создай сайт, запомни требования и проверь проект");
  assert.deepEqual(result.steps.map(step => step.action), ["generate", "remember", "check"]);
});

test("returns a response step for ordinary conversation", () => {
  const result = plan("расскажи о принципах работы компилятора");
  assert.deepEqual(result.steps.map(step => step.action), ["respond"]);
});

test("bounds the goal without changing the original request used for planning", () => {
  const request = "x".repeat(150);
  const result = plan(request);
  assert.equal(result.goal.length, 100);
});
