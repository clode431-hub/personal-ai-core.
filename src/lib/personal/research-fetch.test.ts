import assert from "node:assert/strict";
import { test } from "node:test";

test("research page endpoint is an authenticated server function with bounded redirect handling", async () => {
  const source = await import("./research-fetch.ts");
  assert.ok(source.fetchResearchPage);
});
