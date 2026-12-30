import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatResearch,
  planResearch,
  prepareResearchSources,
  wantsResearch,
} from "./research-agent.ts";

test("detects research requests without hijacking ordinary questions", () => {
  assert.equal(wantsResearch("исследуй документацию RISC-V"), true);
  assert.equal(wantsResearch("проверь факты о новом стандарте"), true);
  assert.equal(wantsResearch("который час"), false);
  assert.equal(wantsResearch("найди в интернете документацию по WebGPU"), true);
  assert.equal(wantsResearch("поищи в интернете последние новости о релизе"), true);
  assert.equal(wantsResearch("сделай прогноз по статистике сезона"), true);
  assert.equal(wantsResearch("проанализируй рынок облачных GPU"), true);
  assert.equal(wantsResearch("привет, как дела?"), false);
});

test("plans complementary source checks and does not invent pages", () => {
  const plan = planResearch("исследуй RISC-V");
  assert.equal(plan.steps.length, 4);
  assert.match(formatResearch(plan), /runtime не получил/);
  assert.doesNotMatch(formatResearch(plan), /https?:\/\//);
  assert.match(plan.compare, /Противоречия/);
});


test("research plan creates distinct complementary live-search queries", () => {
  const plan = planResearch("WebGPU в Safari");
  assert.equal(plan.steps.length, 4);
  assert.match(plan.steps[0].query, /WebGPU в Safari/);
  assert.match(plan.steps[1].query, /спецификация документация данные/);
  assert.match(plan.steps[2].query, /независимый анализ проблемы противоречия/);
  assert.match(plan.steps[3].query, /дата обновления актуальность/);
  assert.equal(new Set(plan.steps.map((step) => step.query)).size, 4);
});

test("normalizes and deduplicates safe web sources", () => {
  const result = prepareResearchSources([
    { title: "Spec", url: "https://example.org/spec#top", snippet: "The architecture defines instruction formats and registers." },
    { title: "Spec duplicate", url: "https://example.org/spec", snippet: "Duplicate page content." },
    { title: "Other", url: "https://other.example/spec", snippet: "The architecture defines instruction formats and registers clearly." },
    { title: "Unsafe", url: "javascript:alert(1)", snippet: "not a source" },
    { title: "No credentials", url: "https://user:pass@example.org/", snippet: "not allowed" },
  ]);
  assert.equal(result.sources.length, 2);
  assert.equal(result.corroborated.length, 2);
  assert.equal(result.rejected.length, 2);
  assert.equal(result.sources[0].url, "https://example.org/spec");
});

test("keeps search hits with a title and URL when snippets are missing", () => {
  const result = prepareResearchSources([
    { title: "Official docs", url: "https://docs.example/spec", snippet: "" },
    { title: "Independent report", url: "https://research.example/spec", snippet: "   " },
  ]);
  assert.equal(result.sources.length, 2);
  assert.equal(result.sources[0].snippet, "");
  assert.equal(result.corroborated.length, 0);
  assert.equal(result.singleSource.length, 2);
  assert.equal(result.rejected.length, 0);
});

test("limits source count and bounds untrusted source text", () => {
  const input = Array.from({ length: 20 }, (_, index) => ({
    title: `Source ${index}`,
    url: `https://source${index}.example/page`,
    snippet: "x".repeat(3_000),
  }));
  const result = prepareResearchSources(input);
  assert.equal(result.sources.length, 12);
  assert.equal(result.sources[0].snippet.length, 2_000);
});


test("same-domain pages are not treated as cross-source corroboration", () => {
  const result = prepareResearchSources([
    { title: "Page A", url: "https://publisher.example/a", snippet: "The protocol supports signed requests and rotating access tokens." },
    { title: "Page B", url: "https://publisher.example/b", snippet: "The protocol supports signed requests and rotating access tokens." },
  ]);
  assert.equal(result.corroborated.length, 0);
  assert.equal(result.singleSource.length, 2);
});
