import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runToolWithPolicy } from "./tool-policy.ts";

describe("tool invocation policy", () => {
  it("allows a known safe tool with bounded primitive arguments", () => {
    const result = runToolWithPolicy("math", { expression: "2 + 2" }, { memory: [] });
    assert.equal(result.ok, true);
    assert.equal(result.data, 4);
  });

  it("rejects unknown tools and malformed argument objects", () => {
    assert.equal(runToolWithPolicy("missing", {}, { memory: [] }).error, "unknown");
    assert.equal(runToolWithPolicy("math", ["2 + 2"], { memory: [] }).error, "invalid_args");
    assert.equal(runToolWithPolicy("math", { expression: { nested: true } }, { memory: [] }).error, "invalid_args");
  });

  it("bounds argument count and string size", () => {
    const tooMany = Object.fromEntries(Array.from({ length: 17 }, (_, index) => [String(index), "x"]));
    assert.equal(runToolWithPolicy("math", tooMany, { memory: [] }).error, "invalid_args");
    assert.equal(runToolWithPolicy("math", { expression: "x".repeat(4_001) }, { memory: [] }).error, "invalid_args");
  });

  it("rejects an oversized memory context", () => {
    const memory = Array.from({ length: 5_001 }, (_, index) => ({ id: String(index), text: "note" }));
    assert.equal(runToolWithPolicy("memory.search", { query: "note" }, { memory }).error, "invalid_context");
  });
});

  it("passes an immutable snapshot instead of the caller-owned memory array", () => {
    const memory = [{ id: "m1", text: "Секретная запись", kind: "note" as const }];
    const original = memory[0];
    const result = runToolWithPolicy("memory.search", { query: "Секретная" }, { memory });
    assert.equal(result.ok, true);
    assert.equal(memory[0], original);
    assert.equal(memory[0]?.text, "Секретная запись");
  });
