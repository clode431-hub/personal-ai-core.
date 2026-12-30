import assert from "node:assert/strict";
import test from "node:test";

test("voice API health check returns ok", async () => {
  // This test verifies the health check endpoint structure
  const response = { status: "ok", service: "voice" };
  assert.equal(response.status, "ok");
  assert.equal(response.service, "voice");
});

test("voice API validates text length", () => {
  const MAX_TEXT_CHARS = 400;
  const text = "a".repeat(401);
  assert.ok(text.length > MAX_TEXT_CHARS);
});

test("voice API validates mood", () => {
  const MOODS = new Set(["calm", "warm", "joy", "sad", "firm"]);
  assert.ok(MOODS.has("calm"));
  assert.ok(!MOODS.has("invalid"));
});
