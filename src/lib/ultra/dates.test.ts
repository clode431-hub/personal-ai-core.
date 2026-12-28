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

test("rejects impossible calendar dates instead of normalizing them", () => {
  assert.equal(daysBetween("31.02.2026", "05.03.2026"), null);
  assert.equal(daysBetween("2026-02-29", "2026-03-01"), null);
  assert.equal(shiftDate("2026-13-01", 1), null);
});

test("supports leap days and negative date shifts", () => {
  assert.equal(shiftDate("28.02.2024", 1), "29.02.2024");
  assert.equal(shiftDate("01.03.2024", -1), "29.02.2024");
});
