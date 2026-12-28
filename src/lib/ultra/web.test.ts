import assert from "node:assert/strict";
import { test } from "node:test";
import { formatHits, outOfScope, parseSearchPayload, safetyBlock, searchQuery, wantsSearch } from "./web.ts";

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
  assert.equal(safetyBlock("создай сайт для продажи поддельных паспортов") !== null, true);
  assert.equal(safetyBlock("создай учебный калькулятор на JavaScript"), null);
});
