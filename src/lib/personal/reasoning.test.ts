import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildTaskGuidance, classifyTask } from "./reasoning.ts";

describe("task-specific reasoning guidance", () => {
  it("classifies code requests and adds execution honesty", () => {
    assert.equal(classifyTask("Напиши функцию на TypeScript"), "coding");
    assert.match(buildTaskGuidance("Напиши функцию на TypeScript"), /Не утверждай, что код запускался/);
  });

  it("classifies analysis and separates facts from unknowns", () => {
    assert.equal(classifyTask("Проанализируй результаты"), "analysis");
    assert.match(buildTaskGuidance("Проанализируй результаты"), /неизвестные данные/);
  });

  it("classifies research and requires source checking", () => {
    assert.equal(classifyTask("Найди актуальные источники"), "research");
    assert.match(buildTaskGuidance("Найди актуальные источники"), /первичные источники/);
  });

  it("classifies planning and requires measurable stages", () => {
    assert.equal(classifyTask("Составь план разработки"), "planning");
    assert.match(buildTaskGuidance("Составь план разработки"), /критерии готовности/);
  });

  it("falls back to general guidance for ordinary questions", () => {
    assert.equal(classifyTask("Привет, как дела?"), "general");
  });
});
