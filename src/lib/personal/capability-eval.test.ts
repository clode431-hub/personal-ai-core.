import assert from "node:assert/strict";
import { test } from "node:test";
import { runCapabilityEval, summarizeCapabilityEval } from "./capability-eval.ts";

test("capability contract suite passes all routing, language and prompt checks", () => {
  const checks = runCapabilityEval();
  const report = summarizeCapabilityEval(checks);
  assert.equal(report.failed.join(","), "");
  assert.equal(report.score, 1);
  assert.ok(report.total >= 30);
});

test("capability report identifies failed checks instead of hiding them", () => {
  const report = summarizeCapabilityEval([
    { id: "pass", area: "routing", passed: true },
    { id: "fail", area: "language", passed: false },
  ]);
  assert.deepEqual(report, {
    passed: 1,
    total: 2,
    score: 0.5,
    byArea: {
      routing: { passed: 1, total: 1, score: 1, failed: [] },
      language: { passed: 0, total: 1, score: 0, failed: ["fail"] },
    },
    failed: ["fail"],
  });
});
