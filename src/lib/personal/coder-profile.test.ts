import assert from "node:assert/strict";
import { test } from "node:test";
import { coderLanguages, coderProfile, formatCoderProfile } from "./coder-profile.ts";

test("coder profile keeps a low temperature and the main languages", () => {
  assert.equal(coderProfile.temperature, 0.15);
  assert.ok(coderLanguages.some((item) => item.id === "python"));
  assert.ok(coderLanguages.some((item) => item.id === "rust"));
  assert.match(formatCoderProfile(), /Исполнитель/);
});
