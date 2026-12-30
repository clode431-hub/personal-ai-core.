/**
 * Multi-model ensemble for Personal AI Core.
 * Routes requests to the best available model based on task type.
 */

export type ModelProvider = "local" | "openai" | "anthropic" | "groq" | "ollama";

export type ModelConfig = {
  provider: ModelProvider;
  model: string;
  endpoint: string;
  apiKey?: string;
  priority: number;
};

export type EnsembleRequest = {
  prompt: string;
  role: "chat" | "code" | "research" | "creative";
  maxTokens?: number;
};

const MODELS: ModelConfig[] = [
  { provider: "local", model: "llama-3", endpoint: "http://localhost:8080/v1/chat/completions", priority: 1 },
  { provider: "ollama", model: "llama3", endpoint: "http://localhost:11434/api/chat", priority: 2 },
  { provider: "groq", model: "llama-3.1-70b", endpoint: "https://api.groq.com/openai/v1/chat/completions", priority: 3 },
];

export function selectModel(role: string): ModelConfig | null {
  const sorted = [...MODELS].sort((a, b) => a.priority - b.priority);
  return sorted[0] ?? null;
}

export function getAvailableModels(): ModelConfig[] {
  return MODELS.filter(m => m.provider === "local" || m.provider === "ollama");
}

export function formatEnsemblePrompt(req: EnsembleRequest): string {
  const prefixes: Record<string, string> = {
    chat: "Ответь на вопрос:",
    code: "Напиши код:",
    research: "Исследуй тему:",
    creative: "Создай:",
  };
  return `${prefixes[req.role] ?? ""} ${req.prompt}`;
}
