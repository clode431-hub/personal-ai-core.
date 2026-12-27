import assert from "node:assert/strict";
import { test } from "node:test";
import { daysBetween, parseDateRequest, shiftDate } from "./dates.ts";

test("counts days between two dates", () => {
  assert.equal(daysBetween("01.01.2026", "11.01.2026"), 10);
});

test("adds days", () => {
  assert.equal(shiftDate("2026-01-01", 40), "10.02.2026");
});

test("parses a russian day-count request", () => {
  const parsed = parseDateRequest("сколько дней между 01.01.2026 и 11.01.2026");
  assert.equal(parsed?.kind, "between");
  if (parsed?.kind === "between") assert.equal(daysBetween(parsed.from, parsed.to), 10);
});
