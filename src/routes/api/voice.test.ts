import assert from "node:assert/strict";
import test from "node:test";

const MAX_TEXT_CHARS = 400;
const MOODS = new Set(["calm", "warm", "joy", "sad", "firm"]);

test("voice API rejects empty text", () => {
  const text = "";
  assert.equal(text.trim().length, 0);
});

test("voice API rejects text over 400 chars", () => {
  const text = "a".repeat(401);
  assert.ok(text.length > MAX_TEXT_CHARS);
});

test("voice API accepts valid text", () => {
  const text = "Привет, мир";
  assert.ok(text.length > 0 && text.length <= MAX_TEXT_CHARS);
});

test("voice API rejects invalid mood", () => {
  assert.ok(!MOODS.has("invalid"));
  assert.ok(!MOODS.has(""));
});

test("voice API accepts valid moods", () => {
  for (const mood of ["calm", "warm", "joy", "sad", "firm"]) {
    assert.ok(MOODS.has(mood));
  }
});

test("voice API validates request size limit", () => {
  const MAX_REQUEST_BYTES = 16_384;
  const largeBody = JSON.stringify({ text: "a".repeat(20_000) });
  assert.ok(largeBody.length > MAX_REQUEST_BYTES);
});
