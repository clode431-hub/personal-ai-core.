/**
 * Local inference engine interface for Personal AI Core.
 * Provides abstraction for running models locally without external APIs.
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

export function createLocalEngine(endpoint: string): InferenceEngine {
  return {
    name: "local",
    isAvailable: async () => {
      try {
        const res = await fetch(`${endpoint}/health`, { method: "GET" });
        return res.ok;
      } catch {
        return false;
      }
    },
    generate: async (req) => {
      const res = await fetch(`${endpoint}/v1/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: req.prompt,
          max_tokens: req.maxTokens ?? 256,
          temperature: req.temperature ?? 0.7,
          stop: req.stopSequences,
        }),
      });
      if (!res.ok) {
        return { text: "", tokensUsed: 0, finishReason: "error" };
      }
      const data = await res.json();
      return {
        text: data.choices?.[0]?.text ?? "",
        tokensUsed: data.usage?.total_tokens ?? 0,
        finishReason: data.choices?.[0]?.finish_reason ?? "stop",
      };
    },
  };
}
