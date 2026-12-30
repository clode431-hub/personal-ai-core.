/**
 * Query understanding for Personal AI Core.
 * Parses user input to determine intent and extract entities.
 */

export type QueryIntent = "question" | "command" | "search" | "chat" | "code" | "unknown";

export type ParsedQuery = {
  intent: QueryIntent;
  topic: string;
  keywords: string[];
  isQuestion: boolean;
  confidence: number;
};

const QUESTION_WORDS = ["что", "как", "где", "когда", "почему", "кто", "какой", "сколько", "what", "how", "where", "when", "why", "who"];
const COMMAND_WORDS = ["сделай", "создай", "напиши", "покажи", "найди", "открой", "запусти", "make", "create", "write", "show", "find", "open", "run"];
const SEARCH_WORDS = ["найди", "поищи", "искать", "search", "look up", "find"];
const CODE_WORDS = ["код", "функция", "класс", "скрипт", "code", "function", "class", "script"];

export function parseQuery(input: string): ParsedQuery {
  const lower = input.toLowerCase().trim();
  const words = lower.split(/\s+/);
  
  const isQuestion = lower.includes("?") || QUESTION_WORDS.some(w => words.includes(w));
  const isCommand = COMMAND_WORDS.some(w => words.includes(w));
  const isSearch = SEARCH_WORDS.some(w => words.includes(w));
  const isCode = CODE_WORDS.some(w => words.includes(w));
  
  let intent: QueryIntent = "chat";
  let confidence = 0.5;
  
  if (isCode) {
    intent = "code";
    confidence = 0.8;
  } else if (isSearch) {
    intent = "search";
    confidence = 0.85;
  } else if (isCommand) {
    intent = "command";
    confidence = 0.75;
  } else if (isQuestion) {
    intent = "question";
    confidence = 0.7;
  }
  
  const keywords = words.filter(w => w.length > 3 && !QUESTION_WORDS.includes(w) && !COMMAND_WORDS.includes(w));
  const topic = keywords.slice(0, 3).join(" ");
  
  return { intent, topic, keywords, isQuestion, confidence };
}

export function formatResponse(intent: QueryIntent, content: string): string {
  const prefixes: Record<QueryIntent, string> = {
    question: "Ответ: ",
    command: "Выполнено: ",
    search: "Результаты поиска: ",
    chat: "",
    code: "Код:\n",
    unknown: "",
  };
  return prefixes[intent] + content;
}
