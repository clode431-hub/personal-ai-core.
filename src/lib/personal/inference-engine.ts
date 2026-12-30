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
  generateChat: (req: ChatInferenceRequest) => Promise<InferenceResponse>;
};

export type ChatInferenceRequest = {
  model: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  maxTokens: number;
  temperature: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
  repeatPenalty: number;
  minP: number;
  seed?: number;
  apiKey?: string;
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
    generateChat: async (req) => {
      if (!req || typeof req.model !== "string" || req.model.length > 120 ||
          !Array.isArray(req.messages) || req.messages.length < 1 || req.messages.length > 66 ||
          req.messages.some((m) => !m || !["system", "user", "assistant"].includes(m.role) ||
            typeof m.content !== "string" || m.content.length > MAX_PROMPT_CHARS) ||
          req.messages.reduce((n, m) => n + m.content.length, 0) > MAX_PROMPT_CHARS ||
          !Number.isSafeInteger(req.maxTokens) || req.maxTokens < 1 || req.maxTokens > MAX_OUTPUT_TOKENS ||
          !Number.isFinite(req.temperature) || req.temperature < 0 || req.temperature > 2 ||
          !Number.isFinite(req.topP) || req.topP <= 0 || req.topP > 1 ||
          !Number.isFinite(req.frequencyPenalty) || req.frequencyPenalty < -2 || req.frequencyPenalty > 2 ||
          !Number.isFinite(req.presencePenalty) || req.presencePenalty < -2 || req.presencePenalty > 2 ||
          !Number.isFinite(req.repeatPenalty) || req.repeatPenalty < 0.1 || req.repeatPenalty > 2 ||
          !Number.isFinite(req.minP) || req.minP < 0 || req.minP > 1 ||
          (req.seed !== undefined && (!Number.isSafeInteger(req.seed) || req.seed < 0))) {
        return { text: "", tokensUsed: 0, finishReason: "error" };
      }
      try {
        const response = await fetch(new URL("/v1/chat/completions", base), {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json",
            ...(req.apiKey ? { authorization: `Bearer ${req.apiKey}` } : {}),
          },
          body: JSON.stringify({
            model: req.model, messages: req.messages, max_tokens: req.maxTokens,
            temperature: req.temperature, top_p: req.topP,
            frequency_penalty: req.frequencyPenalty, presence_penalty: req.presencePenalty,
            repeat_penalty: req.repeatPenalty, min_p: req.minP,
            ...(req.seed !== undefined ? { seed: req.seed } : {}), stream: false,
          }),
          signal: AbortSignal.timeout(timeoutMs),
          redirect: "error",
        });
        if (!response.ok || !(response.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
          return { text: "", tokensUsed: 0, finishReason: "error" };
        }
        const raw = await response.text();
        if (raw.length > 1_000_000) return { text: "", tokensUsed: 0, finishReason: "error" };
        const payload: unknown = JSON.parse(raw);
        if (!payload || typeof payload !== "object") return { text: "", tokensUsed: 0, finishReason: "error" };
        const data = payload as { choices?: Array<{ message?: { content?: unknown }; finish_reason?: unknown }>; usage?: { total_tokens?: unknown } };
        const choice = Array.isArray(data.choices) ? data.choices[0] : undefined;
        const content = choice?.message?.content;
        if (typeof content !== "string" || !content.trim()) return { text: "", tokensUsed: 0, finishReason: "error" };
        const reason = parseFinishReason(choice?.finish_reason);
        return { text: content.slice(0, 32_000), tokensUsed: safeTokenCount(data.usage?.total_tokens), finishReason: reason === "error" ? "stop" : reason };
      } catch {
        return { text: "", tokensUsed: 0, finishReason: "error" };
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
