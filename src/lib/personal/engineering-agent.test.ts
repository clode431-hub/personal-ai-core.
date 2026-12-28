import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyEngineeringDomain, createEngineeringPlan, formatEngineeringPlan } from "./engineering-agent.ts";

test("routes CPU and OS requests to distinct engineering domains", () => {
  assert.equal(classifyEngineeringDomain("Создай новый процессор"), "hardware");
  assert.equal(classifyEngineeringDomain("Создай операционную систему"), "operating_system");
});

test("research plan requires sources and evidence checks", () => {
  const plan = createEngineeringPlan("Найди в интернете спецификацию USB4");
  assert.equal(plan.domain, "research");
  assert.ok(plan.deliverables.some((item) => item.includes("источников")));
  assert.ok(plan.verification.some((item) => item.includes("claim")));
});

test("hardware plan distinguishes RTL simulation from silicon", () => {
  const plan = createEngineeringPlan("Разработай процессор");
  assert.ok(plan.deliverables.some((item) => item.includes("RTL")));
  assert.ok(plan.caveats.some((item) => item.includes("silicon")));
  assert.match(formatEngineeringPlan(plan), /Критерии проверки/);
});

test("general requests do not pretend to execute a project", () => {
  const plan = createEngineeringPlan("Привет");
  assert.equal(plan.domain, "general");
  assert.ok(plan.caveats.length > 0);
});