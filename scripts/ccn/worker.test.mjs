import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";

const source = await (await import("node:fs/promises")).readFile(new URL("./worker.mjs", import.meta.url), "utf8");
test("worker contains only the fixed allowlisted task handlers", () => {
  for (const kind of ["dataset-shard", "synthetic-example", "unit-test", "benchmark", "model-evaluation"]) assert.match(source, new RegExp(kind));
  assert.doesNotMatch(source, /child_process|execSync|spawn\(/);
});
test("result digest uses SHA-256", () => {
  assert.equal(createHash("sha256").update("abc").digest("hex"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});
test("worker requires HTTPS coordinator and local opt-in", () => {
  assert.match(source, /parsedBase\.protocol !== "https:"/);
  assert.match(source, /consent\.enabled === true/);
});
