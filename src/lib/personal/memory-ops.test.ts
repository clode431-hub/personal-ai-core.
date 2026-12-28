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

test("import drops duplicate IDs and invalid timestamps/kinds safely", () => {
  const result = importMemory(JSON.stringify({ version: 1, items: [
    { id: "same", text: "first", kind: "fact", createdAt: "not-a-date" },
    { id: "same", text: "duplicate", kind: "note" },
    { id: "bad-kind", text: "invalid", kind: "unknown" },
  ] }));
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].text, "first");
  assert.ok(!Number.isNaN(Date.parse(result.items[0].createdAt ?? "")));
  assert.match(result.note, /пропущено: 2/);
});

test("import rejects unsupported versions and oversized files", () => {
  assert.match(importMemory(JSON.stringify({ version: 2, items: [] })).note, /Неизвестная версия/);
  assert.match(importMemory(" ".repeat(10 * 1024 * 1024 + 1)).note, /больше 10 МБ/);
});

test("import rejects excessive item counts", () => {
  const result = importMemory(JSON.stringify({ version: 1, items: Array.from({ length: 5_001 }, (_, i) => ({ id: String(i), text: "x" })) }));
  assert.equal(result.items.length, 0);
  assert.match(result.note, /Больше 5000/);
});
