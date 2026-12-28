import { planReply, type Memory } from "../ultra/mind.ts";

type Chat = { id: string; title: string; messages: { id?: string; role?: string; text: string }[] };
type RuntimeMemory = Memory & { createdAt?: string };

type MathResult = { expression: string; value: number };

function evaluateArithmetic(source: string): number | null {
  const tokens = source.match(/\d+(?:\.\d+)?|[()+*/-]/g);
  if (!tokens || tokens.join("") !== source.replace(/\s+/g, "")) return null;
  let index = 0;
  function primary(): number {
    const token = tokens[index++];
    if (token === "(") {
      const value = expression();
      if (tokens[index++] !== ")") throw new Error("Missing )");
      return value;
    }
    if (token === "-") return -primary();
    if (token === "+") return primary();
    if (!token || !/^\d+(?:\.\d+)?$/.test(token)) throw new Error("Expected number");
    return Number(token);
  }
  function term(): number {
    let value = primary();
    while (tokens[index] === "*" || tokens[index] === "/") {
      const op = tokens[index++];
      const rhs = primary();
      if (op === "/" && rhs === 0) throw new Error("Division by zero");
      value = op === "*" ? value * rhs : value / rhs;
    }
    return value;
  }
  function expression(): number {
    let value = term();
    while (tokens[index] === "+" || tokens[index] === "-") {
      const op = tokens[index++];
      const rhs = term();
      value = op === "+" ? value + rhs : value - rhs;
    }
    return value;
  }
  try {
    const value = expression();
    if (index !== tokens.length || !Number.isFinite(value)) return null;
    return value;
  } catch {
    return null;
  }
}

function extractMath(query: string): MathResult[] {
  const parts = query.split(/\s*,?\s+затем\s+/i).map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return [];
  const results: MathResult[] = [];
  for (const part of parts) {
    const match = part.match(/^(?:(?:посчитай|вычисли|сколько будет)\s+)?([\d\s.+*/()()-]+?)[?.!]*$/i);
    if (!match) return [];
    const expression = match[1].trim();
    const value = evaluateArithmetic(expression);
    if (value === null) return [];
    results.push({ expression, value });
  }
  return results;
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(8)));
}

export function verifyMath(query: string, answer: string): boolean {
  const results = extractMath(query);
  if (!results.length) return false;
  return results.every((item) => answer.includes(formatNumber(item.value)));
}

export function solve(query: string, memory: RuntimeMemory[]): {
  text: string;
  via: string;
  neuralUser: string | null;
} {
  const math = extractMath(query);
  if (math.length) {
    const text = math.map((item) => `${item.expression} = ${formatNumber(item.value)}`).join("\n");
    return { text, via: "проверка", neuralUser: null };
  }
  const plan = planReply(query, memory);
  if (plan.kind === "neural") {
    return { text: plan.fallback, via: "библиотека", neuralUser: query };
  }
  return { text: plan.text, via: plan.via, neuralUser: null };
}

export function remember(
  memory: RuntimeMemory[],
  text: string,
  kind: RuntimeMemory["kind"] = "note",
): { items: RuntimeMemory[]; note: string } {
  const clean = text.trim();
  if (!clean) return { items: memory, note: "Пустую запись не сохраняю." };
  const item: RuntimeMemory = {
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    text: clean,
    kind,
    createdAt: new Date().toISOString(),
  };
  return { items: [...memory, item], note: "Записано. Веса модели не изменились." };
}

export function findConflicts(memory: RuntimeMemory[]): { ids: string[]; texts: string[] }[] {
  const groups = new Map<string, RuntimeMemory[]>();
  for (const item of memory) {
    const match = item.text.match(/(?:меня зовут|моё имя|мое имя)\s+(.+)/i);
    if (!match) continue;
    const key = "name";
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  return [...groups.values()]
    .filter((items) => items.length > 1 && new Set(items.map((item) => item.text.toLowerCase().trim())).size > 1)
    .map((items) => ({ ids: items.map((item) => item.id), texts: items.map((item) => item.text) }));
}

export function searchMessages(
  chats: Chat[],
  seek: string,
): { chatId: string; snippet: string }[] {
  const query = seek.trim().toLocaleLowerCase();
  if (!query) return [];
  const hits: { chatId: string; snippet: string }[] = [];
  for (const chat of chats) {
    for (const message of chat.messages) {
      if (message.text.toLocaleLowerCase().includes(query)) {
        hits.push({ chatId: chat.id, snippet: message.text.slice(0, 120) });
      }
    }
  }
  return hits.slice(0, 12);
}
