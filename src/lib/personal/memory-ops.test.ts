import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteMemory, exportMemory, importMemory, updateMemory } from "./memory-ops.ts";

const sample = [
  { id: "a", text: "Меня зовут Алексей", kind: "fact" as const },
  { id: "b", text: "Люблю чай", kind: "preference" as const },
];

test("delete removes one item by id", () => {
  const result = deleteMemory(sample, "a");
  assert.equal(result.removed, true);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].id, "b");
});

test("update changes text and rejects empty", () => {
  const updated = updateMemory(sample, "b", "Люблю кофе");
  assert.equal(updated.items[1].text, "Люблю кофе");
  const empty = updateMemory(sample, "b", "   ");
  assert.equal(empty.items, sample);
});

test("export and import round-trip", () => {
  const raw = exportMemory(sample);
  const imported = importMemory(raw);
  assert.equal(imported.items.length, 2);
  assert.equal(imported.items[0].text, sample[0].text);
});

test("import rejects invalid JSON", () => {
  const result = importMemory("not json");
  assert.equal(result.items.length, 0);
  assert.match(result.note, /JSON/);
});
