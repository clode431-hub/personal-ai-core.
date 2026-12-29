import assert from "node:assert/strict";
import { test } from "node:test";
import { readModelRuntimeConfig } from "./model-runtime-config.ts";

test("uses a generous default runtime profile", () => {
  assert.deepEqual(readModelRuntimeConfig(() => undefined), {
    maxTokens: 16_384,
    timeoutMs: 240_000,
    maxConcurrentRequests: 4,
    maxRequestBytes: 1_048_576,
  });
});

test("accepts valid deployment overrides", () => {
  const values: Record<string, string> = {
    LLAMA_MAX_TOKENS: "32768",
    LLAMA_TIMEOUT_MS: "180000",
    LLAMA_MAX_CONCURRENT_REQUESTS: "12",
    LLAMA_MAX_REQUEST_BYTES: "2097152",
  };
  assert.deepEqual(readModelRuntimeConfig((name) => values[name]), {
    maxTokens: 32_768,
    timeoutMs: 180_000,
    maxConcurrentRequests: 12,
    maxRequestBytes: 2_097_152,
  });
});

test("falls back safely for malformed and out-of-range values", () => {
  const values: Record<string, string> = {
    LLAMA_MAX_TOKENS: "999999999",
    LLAMA_TIMEOUT_MS: "fast",
    LLAMA_MAX_CONCURRENT_REQUESTS: "0",
    LLAMA_MAX_REQUEST_BYTES: "999999999",
  };
  assert.deepEqual(readModelRuntimeConfig((name) => values[name]), {
    maxTokens: 16_384,
    timeoutMs: 240_000,
    maxConcurrentRequests: 4,
    maxRequestBytes: 1_048_576,
  });
});
