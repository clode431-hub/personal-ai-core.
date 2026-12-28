import assert from "node:assert/strict";
import { test } from "node:test";
import { runTool } from "./tools.ts";

test("math tool evaluates a safe expression", () => {
  const result = runTool("math", { expression: "2 + 2 * 3" }, { memory: [] });
  assert.equal(result.ok, true);
  assert.equal(result.data, 8);
});

test("math tool rejects division by zero", () => {
  const result = runTool("math", { expression: "1 / 0" }, { memory: [] });
  assert.equal(result.ok, false);
});

test("memory search returns matching notes", () => {
  const result = runTool(
    "memory.search",
    { query: "живу в москве" },
    {
      memory: [
        { id: "1", text: "Я живу в Москве", kind: "fact" },
        { id: "2", text: "Люблю чай", kind: "preference" },
      ],
    },
  );
  assert.equal(result.ok, true);
  assert.match(result.text, /Москве/);
  assert.deepEqual(result.data, ["1"]);
});

test("unknown tool is reported, not thrown", () => {
  const result = runTool("nope", {}, { memory: [] });
  assert.equal(result.ok, false);
  assert.equal(result.error, "unknown");
});
