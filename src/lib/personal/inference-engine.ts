/**
 * Project-controlled local inference adapter.
 *
 * The adapter never discovers or falls back to hosted AI providers. By default
 * it accepts loopback endpoints only. A private self-hosted runtime on another
 * host must be explicitly allowlisted by the operator.
 */

export type InferenceRequest = {
  prompt: string;
  maxTokens?: number;
  temperature?: number;
  stopSequences?: string[];
};

export type InferenceResponse = {
  text: string;
  tokensUsed: number;
  finishReason: "stop" | "length" | "error";
};

export type InferenceEngine = {
  name: string;
  isAvailable: () => Promise<boolean>;
  generate: (req: InferenceRequest) => Promise<InferenceResponse>;
};

export type LocalEngineOptions = {
  allowedHosts?: readonly string[];
  timeoutMs?: number;
};

const DEFAULT_LOCAL_HOSTS = ["localhost", "127.0.0.1", "::1"] as const;
const MAX_PROMPT_CHARS = 32_000;
const MAX_OUTPUT_TOKENS = 8_192;

function resolveEndpoint(endpoint: string, allowedHosts: readonly string[]): URL {
  let base: URL;
  try {
    base = new URL(endpoint);
  } catch {
    throw new Error("Local inference endpoint must be an absolute URL.");
  }
  if (
    !["http:", "https:"].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  ) {
    throw new Error("Local inference endpoint must be a clean HTTP(S) URL.");
  }
  if (!allowedHosts.includes(base.hostname.toLowerCase())) {
    throw new Error("Inference host is not allowlisted. Add the operator-controlled host explicitly.");
  }
  return base;
}

function safeTokenCount(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? Math.min(value, 10_000_000)
    : 0;
}

function parseFinishReason(value: unknown): InferenceResponse["finishReason"] {
  if (value === "length") return "length";
  if (value === "stop" || value === "eos_token" || value === "end_turn") return "stop";
  return "error";
}

export function createLocalEngine(
  endpoint: string,
  options: LocalEngineOptions = {},
): InferenceEngine {
  const allowedHosts = options.allowedHosts ?? DEFAULT_LOCAL_HOSTS;
  const base = resolveEndpoint(endpoint, allowedHosts);
  const timeoutMs = options.timeoutMs ?? 30_000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 300_000) {
    throw new Error("Local inference timeout must be between 1000 and 300000 ms.");
  }

  return {
    name: "personal-ai-local",
    isAvailable: async () => {
      try {
        const response = await fetch(new URL("/health", base), {
          method: "GET",
          signal: AbortSignal.timeout(Math.min(timeoutMs, 5_000)),
          redirect: "error",
        });
        return response.ok;
      } catch {
        return false;
      }
    },
    generate: async (req) => {
      if (
        !req ||
        typeof req.prompt !== "string" ||
        req.prompt.trim().length === 0 ||
        req.prompt.length > MAX_PROMPT_CHARS
      ) {
        return { text: "", tokensUsed: 0, finishReason: "error" };
      }
      const maxTokens = req.maxTokens ?? 256;
      const temperature = req.temperature ?? 0.7;
      if (
        !Number.isSafeInteger(maxTokens) ||
        maxTokens < 1 ||
        maxTokens > MAX_OUTPUT_TOKENS ||
        !Number.isFinite(temperature) ||
        temperature < 0 ||
        temperature > 2 ||
        (req.stopSequences !== undefined &&
          (!Array.isArray(req.stopSequences) ||
            req.stopSequences.length > 8 ||
            req.stopSequences.some((item) => typeof item !== "string" || item.length > 256)))
      ) {
        return { text: "", tokensUsed: 0, finishReason: "error" };
      }

      try {
        const response = await fetch(new URL("/v1/completions", base), {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({
            prompt: req.prompt,
            max_tokens: maxTokens,
            temperature,
            ...(req.stopSequences?.length ? { stop: req.stopSequences } : {}),
          }),
          signal: AbortSignal.timeout(timeoutMs),
          redirect: "error",
        });
        if (!response.ok || !(response.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
          return { text: "", tokensUsed: 0, finishReason: "error" };
        }
        const data: unknown = await response.json();
        if (!data || typeof data !== "object") {
          return { text: "", tokensUsed: 0, finishReason: "error" };
        }
        const payload = data as {
          choices?: Array<{ text?: unknown; finish_reason?: unknown }>;
          usage?: { total_tokens?: unknown };
        };
        const choice = Array.isArray(payload.choices) ? payload.choices[0] : undefined;
        if (!choice || typeof choice.text !== "string" || !choice.text.trim()) {
          return { text: "", tokensUsed: 0, finishReason: "error" };
        }
        const finishReason = parseFinishReason(choice.finish_reason);
        return {
          text: choice.text.slice(0, 64_000),
          tokensUsed: safeTokenCount(payload.usage?.total_tokens),
          finishReason: finishReason === "error" ? "stop" : finishReason,
        };
      } catch {
        return { text: "", tokensUsed: 0, finishReason: "error" };
      }
    },
  };
}
