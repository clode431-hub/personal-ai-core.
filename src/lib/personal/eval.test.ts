import assert from "node:assert/strict";
import { test } from "node:test";
import { runCoreEval } from "./eval.ts";

test("core passes the fixed factual set", () => {
  const report = runCoreEval();
  assert.equal(report.failed.join(","), "");
  assert.equal(report.score, 1);
});
