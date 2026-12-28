import assert from "node:assert/strict";
import { test } from "node:test";
import { readModelRuntimeConfig } from "./model-runtime-config.ts";

test("uses a generous default runtime profile", () => {
  assert.deepEqual(readModelRuntimeConfig(() => undefined), {
    maxTokens: 16_384,
    timeoutMs: 240_000,
  });
});

test("accepts valid deployment overrides", () => {
  const values: Record<string, string> = {
    LLAMA_MAX_TOKENS: "32768",
    LLAMA_TIMEOUT_MS: "180000",
  };
  assert.deepEqual(readModelRuntimeConfig((name) => values[name]), {
    maxTokens: 32_768,
    timeoutMs: 180_000,
  });
});

test("falls back safely for malformed and out-of-range values", () => {
  const values: Record<string, string> = {
    LLAMA_MAX_TOKENS: "999999999",
    LLAMA_TIMEOUT_MS: "fast",
  };
  assert.deepEqual(readModelRuntimeConfig((name) => values[name]), {
    maxTokens: 16_384,
    timeoutMs: 240_000,
  });
});
