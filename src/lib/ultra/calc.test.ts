import assert from "node:assert/strict";
import { test } from "node:test";
import { average, parseAverage, parsePercent, percentOf, textStats, whatPercent } from "./calc.ts";

test("computes a percentage of a number", () => {
  assert.equal(percentOf(20, 150), 30);
});

test("computes what percent one number is of another", () => {
  assert.equal(whatPercent(25, 200), 12.5);
});

test("averages numbers", () => {
  assert.equal(average([2, 4, 6]), 4);
});

test("parses a russian percentage request", () => {
  assert.deepEqual(parsePercent("20% от 150"), { kind: "of", percent: 20, base: 150 });
});

test("parses an average request", () => {
  assert.deepEqual(parseAverage("среднее 2, 4, 6"), [2, 4, 6]);
});

test("counts text", () => {
  assert.deepEqual(textStats("один два"), { chars: 9, words: 2, lines: 1 });
});
