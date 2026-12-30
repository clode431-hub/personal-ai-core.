import assert from "node:assert/strict";
import { test } from "node:test";
import { formatHits, outOfScope, parseSearchPayload, searchQuery, wantsSearch } from "./web.ts";

test("detects a web search request", () => {
  assert.equal(wantsSearch("найди в интернете курс доллара"), true);
  assert.equal(searchQuery("найди в интернете курс доллара"), "курс доллара");
});

test("keeps only http results", () => {
  const hits = parseSearchPayload({
    results: [
      { title: "A", url: "https://example.com", snippet: "ok" },
      { title: "B", url: "javascript:alert(1)", snippet: "no" },
    ],
  });
  assert.equal(hits.length, 1);
  assert.match(formatHits(hits), /example.com/);
});

test("does not block ambitious operating-system or processor engineering requests", () => {
  assert.equal(outOfScope("создай Windows 10"), null);
  assert.equal(outOfScope("спроектируй ARM-подобный процессор для Android"), null);
  assert.equal(outOfScope("напиши калькулятор на JS"), null);
});

test("detects natural research phrasing and extracts a clean query", () => {
  assert.equal(wantsSearch("исследуй актуальное состояние WebGPU"), true);
  assert.equal(searchQuery("исследуй актуальное состояние WebGPU"), "актуальное состояние WebGPU");
  assert.equal(wantsSearch("проверь актуальность документации React"), true);
  assert.equal(searchQuery("последние новости о запуске миссии"), "о запуске миссии");
  assert.equal(wantsSearch("сравни по данным два процессора"), true);
});

test("rejects URLs with credentials and unsupported schemes", () => {
  const hits = parseSearchPayload({ results: [
    { title: "credentials", url: "https://user:pass@example.com", snippet: "bad" },
    { title: "file", url: "file:///etc/passwd", snippet: "bad" },
    { title: "safe", url: "https://example.com/a", snippet: "ok" },
  ] });
  assert.equal(hits.length, 1);
  assert.equal(hits[0].title, "safe");
});
