import assert from "node:assert/strict";
import { test } from "node:test";
import { ModelRequestLimitError, withModelRequestLimits } from "./model-request-limits.ts";

test("rejects payloads larger than the configured UTF-8 byte budget", async () => {
  await assert.rejects(
    withModelRequestLimits({ question: "я".repeat(20) }, 32, 2, async () => "unreachable"),
    (error: unknown) => error instanceof ModelRequestLimitError && error.reason === "request_too_large",
  );
});

test("rejects requests when the per-process concurrency budget is full", async () => {
  let releaseFirst!: () => void;
  const firstGate = new Promise<void>((resolve) => { releaseFirst = resolve; });
  const first = withModelRequestLimits({}, 1024, 1, async () => {
    await firstGate;
    return "first";
  });
  await Promise.resolve();
  await assert.rejects(
    withModelRequestLimits({}, 1024, 1, async () => "unreachable"),
    (error: unknown) => error instanceof ModelRequestLimitError && error.reason === "busy",
  );
  releaseFirst();
  assert.equal(await first, "first");
});

test("releases capacity after a task fails", async () => {
  await assert.rejects(withModelRequestLimits({}, 1024, 1, async () => { throw new Error("failed"); }));
  assert.equal(await withModelRequestLimits({}, 1024, 1, async () => "recovered"), "recovered");
});
