import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CoreToolRegistry } from "./tool-registry.ts";

describe("CoreToolRegistry", () => {
  it("rejects duplicate and malformed tool ids", () => {
    const registry = new CoreToolRegistry();
    const tool = { id: "math.eval", description: "math", permission: "execute" as const, timeoutMs: 100, validate: (v: unknown): v is { n: number } => typeof v === "object" && v !== null && typeof (v as { n?: unknown }).n === "number", execute: async (v: { n: number }) => v.n as never };
    registry.register(tool);
    assert.throws(() => registry.register(tool));
    assert.throws(() => registry.register({ ...tool, id: "bad id" }));
  });
  it("checks permissions and validates input before execution", async () => {
    const registry = new CoreToolRegistry();
    registry.register({ id: "math.eval", description: "math", permission: "execute", timeoutMs: 100, validate: (v: unknown): v is { n: number } => typeof v === "object" && v !== null && typeof (v as { n?: unknown }).n === "number", execute: async (v: { n: number }) => ({ value: v.n }) });
    const base = { requestId: "r1", userId: "u1", permissions: new Set<"execute">() };
    assert.equal((await registry.execute("math.eval", { n: 1 }, base)).ok, false);
    const allowed = { ...base, permissions: new Set<"execute">(["execute"]) };
    assert.equal((await registry.execute("math.eval", { n: "x" }, allowed)).ok, false);
    assert.equal((await registry.execute("math.eval", { n: 7 }, allowed)).ok, true);
  });
  it("enforces execution timeout", async () => {
    const registry = new CoreToolRegistry();
    registry.register({ id: "slow.task", description: "slow", permission: "execute", timeoutMs: 5, validate: (v: unknown): v is null => v === null, execute: async () => new Promise<null>(resolve => setTimeout(() => resolve(null), 30)) });
    const result = await registry.execute("slow.task", null, { requestId: "r", userId: "u", permissions: new Set(["execute"]) });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "TIMEOUT");
  });
});
