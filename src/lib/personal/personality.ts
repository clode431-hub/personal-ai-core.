/**
 * Conversation personality for Personal AI Core.
 * Defines how the AI communicates and responds.
 */

export type PersonalityTraits = {
  helpful: boolean;
  direct: boolean;
  honest: boolean;
  curious: boolean;
  concise: boolean;
};

export const DEFAULT_PERSONALITY: PersonalityTraits = {
  helpful: true,
  direct: true,
  honest: true,
  curious: true,
  concise: true,
};

export type ResponseStyle = "brief" | "detailed" | "technical" | "friendly";

export function formatResponse(text: string, style: ResponseStyle = "friendly"): string {
  switch (style) {
    case "brief":
      return text.split(".")[0] + ".";
    case "detailed":
      return text;
    case "technical":
      return text;
    case "friendly":
    default:
      return text;
  }
}

export function addAcknowledgment(text: string): string {
  const acknowledgments = [
    "Понял.",
    "Хорошо.",
    "Сделаю.",
    "Проверяю.",
  ];
  const ack = acknowledgments[Math.floor(Math.random() * acknowledgments.length)];
  return ack + " " + text;
}

export function formatError(error: string): string {
  return "Не получилось: " + error + ". Попробуй иначе или уточни запрос.";
}

export function formatSuccess(action: string): string {
  return "Готово: " + action + ".";
}
