import assert from "node:assert/strict";
import { test } from "node:test";
import { boundMemoryContext, selectRecentHistory } from "./context-budget.ts";

test("keeps the newest history messages in chronological order", () => {
  const result = selectRecentHistory([
    { role: "user", text: "old question" },
    { role: "assistant", text: "old answer" },
    { role: "user", text: "new question" },
    { role: "assistant", text: "new answer" },
  ], 23);
  assert.deepEqual(result, [
    { role: "user", text: "new question" },
    { role: "assistant", text: "new answer" },
  ]);
});

test("preserves the tail of a single oversized newest message", () => {
  assert.deepEqual(selectRecentHistory([
    { role: "user", text: "0123456789" },
  ], 4), [{ role: "user", text: "6789" }]);
});

test("does not mutate the caller history", () => {
  const history = [{ role: "user" as const, text: "hello" }];
  selectRecentHistory(history, 10);
  assert.deepEqual(history, [{ role: "user", text: "hello" }]);
});

test("rejects invalid budgets", () => {
  assert.throws(() => selectRecentHistory([], -1), RangeError);
  assert.throws(() => boundMemoryContext("memory", 1.5), RangeError);
});

test("bounds memory context while preserving its newest content", () => {
  assert.equal(boundMemoryContext("abcdefgh", 4), "efgh");
  assert.equal(boundMemoryContext(undefined, 4), undefined);
});
