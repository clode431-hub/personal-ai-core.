import assert from "node:assert/strict";
import { test } from "node:test";
import { chainCountable } from "./chain.ts";

test("answers a date part and a percentage part together", () => {
  const hits = chainCountable(
    "сколько дней между 01.01.2026 и 11.01.2026 и 20% от 150",
    [],
  );
  assert.equal(hits.length, 2);
  assert.match(hits[0].text, /10 дней/);
  assert.match(hits[1].text, /30/);
});

test("does not split a single request", () => {
  assert.equal(chainCountable("20% от 150", []).length, 0);
});
