import assert from "node:assert/strict";
import { test } from "node:test";
import { withSources } from "./compose.ts";

test("keeps the answer and appends sources", () => {
  const text = withSources("Из памяти: Барсик", [
    { kind: "memory", id: "cat", text: "Моего кота зовут Барсик" },
  ]);
  assert.match(text, /^\u0418з памяти: Барсик/);
  assert.match(text, /Откуда/);
  assert.match(text, /Барсик/);
});

test("leaves an answer unchanged when there are no sources", () => {
  assert.equal(withSources("Привет", []), "Привет");
});
