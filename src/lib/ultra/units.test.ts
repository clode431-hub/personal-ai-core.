import assert from "node:assert/strict";
import { test } from "node:test";
import { convertUnits, parseConversion } from "./units.ts";

test("converts kilometres to metres", () => {
  assert.equal(convertUnits(5, "км", "м"), 5000);
});

test("converts fahrenheit to celsius", () => {
  assert.equal(convertUnits(212, "f", "c"), 100);
});

test("parses a russian conversion request", () => {
  const parsed = parseConversion("переведи 2.5 кг в грамм");
  assert.equal(parsed?.value, 2.5);
  assert.equal(convertUnits(parsed!.value, parsed!.from, parsed!.to), 2500);
});

test("rejects mixed dimensions", () => {
  assert.equal(convertUnits(1, "км", "кг"), null);
});
