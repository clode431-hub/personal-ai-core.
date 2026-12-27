export type ModelReply = {
  text: string;
  model: string;
};

/** Normalize an OpenAI-compatible chat-completion response. */
export function parseModelReply(payload: unknown): ModelReply | null {
  if (!payload || typeof payload !== "object") return null;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices.length) return null;
  const message = (choices[0] as { message?: unknown } | null)?.message;
  if (!message || typeof message !== "object") return null;
  const text = (message as { content?: unknown }).content;
  if (typeof text !== "string" || !text.trim()) return null;
  const model = (payload as { model?: unknown }).model;
  return {
    text: text.trim().slice(0, 32_000),
    model: typeof model === "string" ? model.slice(0, 120) : "local-model",
  };
}
