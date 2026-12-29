export type ModelRuntimeConfig = {
  maxTokens: number;
  timeoutMs: number;
  maxConcurrentRequests: number;
  maxRequestBytes: number;
};

function positiveInteger(value: string | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  if (!/^\d+$/.test(value.trim())) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

/**
 * Runtime limits are deployment-configurable and deliberately generous.
 * They are operational safeguards, not model-capability limits.
 */
export function readModelRuntimeConfig(
  read: (name: string) => string | undefined,
): ModelRuntimeConfig {
  return {
    maxTokens: positiveInteger(read("LLAMA_MAX_TOKENS"), 16_384, 256, 131_072),
    timeoutMs: positiveInteger(read("LLAMA_TIMEOUT_MS"), 240_000, 5_000, 300_000),
    maxConcurrentRequests: positiveInteger(read("LLAMA_MAX_CONCURRENT_REQUESTS"), 4, 1, 128),
    maxRequestBytes: positiveInteger(read("LLAMA_MAX_REQUEST_BYTES"), 1_048_576, 1_024, 16_777_216),
  };
}
