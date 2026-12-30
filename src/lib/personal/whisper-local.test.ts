import assert from "node:assert/strict";
import { test } from "node:test";
import { getWhisperConfig, isWhisperAvailable } from "./whisper-local.ts";

test("Whisper configuration uses bounded defaults", () => {
  const config = getWhisperConfig();
  assert.equal(config.language.length > 0, true);
  assert.ok(config.threads >= 1 && config.threads <= 16);
  assert.ok(config.timeoutMs >= 5_000 && config.timeoutMs <= 300_000);
  assert.ok(config.modelPath.length > 0);
});

test("Whisper availability is false when the configured model is missing", async () => {
  const previous = process.env.WHISPER_MODEL;
  process.env.WHISPER_MODEL = "/path/that/does/not/exist/whisper-model.bin";
  try {
    assert.equal(await isWhisperAvailable(), false);
  } finally {
    if (previous === undefined) delete process.env.WHISPER_MODEL;
    else process.env.WHISPER_MODEL = previous;
  }
});
