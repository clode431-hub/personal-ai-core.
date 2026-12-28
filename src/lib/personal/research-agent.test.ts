import assert from "node:assert/strict";
import { test } from "node:test";
import { formatResearch, planResearch, wantsResearch } from "./research-agent.ts";

test("detects a research request", () => {
  assert.equal(wantsResearch("исследуй документацию RISC-V"), true);
  assert.equal(wantsResearch("который час"), false);
});

test("plans three checks and does not invent pages", () => {
  const plan = planResearch("исследуй RISC-V");
  assert.equal(plan.steps.length, 3);
  assert.match(formatResearch(plan), /SEARCH_URL/);
  assert.doesNotMatch(formatResearch(plan), /https?:\/\//);
});
