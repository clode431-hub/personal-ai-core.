import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createTaskPlan, formatTaskPlan } from "./task-plan.ts";

describe("deterministic task plans", () => {
  it("provides implementation and regression checks for coding", () => {
    const plan = createTaskPlan("coding");
    assert.equal(plan.mode, "coding");
    assert.ok(plan.steps.some((step) => /тест/i.test(step)));
    assert.ok(plan.verification.some((item) => /линтер/i.test(item)));
  });

  it("requires independent source checking for research", () => {
    const plan = createTaskPlan("research");
    assert.ok(plan.steps.some((step) => /независим/i.test(step)));
    assert.ok(plan.verification.some((item) => /ссылки/i.test(item)));
  });

  it("formats numbered steps and explicit acceptance checks", () => {
    const output = formatTaskPlan(createTaskPlan("planning"));
    assert.match(output, /1\. Определи конечный результат/);
    assert.match(output, /Проверка результата:/);
  });

  it("returns independent arrays so callers cannot mutate the templates", () => {
    const first = createTaskPlan("general");
    (first.steps as string[]).push("mutated");
    assert.equal(createTaskPlan("general").steps.includes("mutated"), false);
  });
});
