/**
 * Conversation handler for Personal AI Core.
 * Processes natural language, searches, and executes actions.
 */

import { parseQuery, type ParsedQuery, type QueryIntent } from "./query-understanding.ts";
import { searchLocal, formatSearchResults, type SearchResult } from "./local-search.ts";

export type ConversationContext = {
  history: string[];
  lastIntent: QueryIntent | null;
  lastTopic: string;
};

export type ConversationResponse = {
  text: string;
  action?: string;
  searchResults?: SearchResult[];
};

const responses: Record<string, string[]> = {
  greeting: ["Привет! Чем могу помочь?", "Здравствуй! Что нужно сделать?", "Привет! Готов помочь."],
  thanks: ["Пожалуйста!", "Рад помочь!", "Обращайся!"],
  unknown: ["Не совсем понял. Можешь уточнить?", "Расскажи подробнее.", "Что именно нужно сделать?"],
};

export function handleConversation(input: string, context: ConversationContext): ConversationResponse {
  const parsed = parseQuery(input);
  context.lastIntent = parsed.intent;
  context.lastTopic = parsed.topic;
  context.history.push(input);
  
  if (isGreeting(input)) {
    return { text: randomFrom(responses.greeting) };
  }
  
  if (isThanks(input)) {
    return { text: randomFrom(responses.thanks) };
  }
  
  if (parsed.intent === "search" || parsed.isQuestion) {
    const results = searchLocal(input);
    if (results.length > 0) {
      return {
        text: formatSearchResults(results),
        searchResults: results,
      };
    }
    return {
      text: `Ищу информацию о "${parsed.topic}". Для полного поиска нужен SEARCH_URL.`,
      action: "search",
    };
  }
  
  if (parsed.intent === "code") {
    return {
      text: `Готов помочь с кодом по теме "${parsed.topic}". Опиши задачу подробнее.`,
      action: "code",
    };
  }
  
  if (parsed.intent === "command") {
    return {
      text: `Понял команду: ${parsed.topic}. Для выполнения нужен доступ к инструментам.`,
      action: "execute",
    };
  }
  
  return { text: randomFrom(responses.unknown) };
}

function isGreeting(input: string): boolean {
  const greetings = ["привет", "здравствуй", "добрый", "hello", "hi", "hey"];
  return greetings.some(g => input.toLowerCase().includes(g));
}

function isThanks(input: string): boolean {
  const thanks = ["спасибо", "благодарю", "thanks", "thank you"];
  return thanks.some(t => input.toLowerCase().includes(t));
}

function randomFrom(arr: string[]): string {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function createContext(): ConversationContext {
  return { history: [], lastIntent: null, lastTopic: "" };
}
