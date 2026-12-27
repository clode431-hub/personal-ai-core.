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

test("names an impossible build honestly", () => {
  assert.match(outOfScope("создай Windows 10") ?? "", /Windows 10/);
  assert.equal(outOfScope("напиши калькулятор на JS"), null);
});
