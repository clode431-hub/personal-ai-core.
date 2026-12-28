import { type Memory, type MemoryKind } from "../ultra/mind.ts";
import { orchestrate, type Source } from "./orchestrator.ts";
import type { TaskPlan } from "./task-plan.ts";
import type { CompletedCheck } from "./reflect.ts";

export type Chat = {
  id: string;
  title: string;
  messages: { id?: string; role: string; text: string }[];
};

export type PersonalTurn = {
  text: string;
  via: "библиотека" | "память" | "инструмент" | "проверка";
  neuralUser: string | null;
  neuralContext?: string;
  plan?: TaskPlan;
  sources?: Source[];
  requestedChecks?: readonly string[];
  completedChecks?: CompletedCheck[];
  warnings?: string[];
};

export type MemoryConflict = {
  leftId: string;
  rightId: string;
  leftText: string;
  rightText: string;
  claim: string;
};

function makeId(): string {
  return `mem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function fold(value: string): string {
  return value.toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}

type Claim = { key: string; value: string; negated: boolean };

function claimOf(text: string): Claim | null {
  const patterns: [RegExp, string][] = [
    [/^меня зовут\s+(не\s+)?(.+)$/i, "name"],
    [/^мне\s+(не\s+)?нравится\s+(.+)$/i, "preference"],
    [/^я\s+(не\s+)?живу\s+(?:в|на)\s+(.+)$/i, "residence"],
    [/^я\s+(не\s+)?работаю\s+(?:в|на)\s+(.+)$/i, "workplace"],
  ];
  const normalized = text.trim().replace(/[.!?]+$/, "");
  for (const [pattern, key] of patterns) {
    const match = normalized.match(pattern);
    if (match) return { key, negated: Boolean(match[1]), value: fold(match[2]) };
  }
  return null;
}

export function findConflicts(memory: Memory[]): MemoryConflict[] {
  const conflicts: MemoryConflict[] = [];
  for (let i = 0; i < memory.length; i += 1) {
    const left = claimOf(memory[i].text);
    if (!left) continue;
    for (let j = i + 1; j < memory.length; j += 1) {
      const right = claimOf(memory[j].text);
      if (!right) continue;
      const sameClaim = left.key === right.key;
      const contradictory =
        left.negated !== right.negated ||
        (left.key !== "preference" && left.value !== right.value);
      if (sameClaim && contradictory) {
        conflicts.push({
          leftId: memory[i].id,
          rightId: memory[j].id,
          leftText: memory[i].text,
          rightText: memory[j].text,
          claim: left.key,
        });
      }
    }
  }
  return conflicts;
}

function arithmeticExpression(question: string): string | null {
  const named = question.match(/(?:посчитай|вычисли|сколько будет|calculate)\s+(.+)/i);
  const candidate = named?.[1] ?? (/^[\d\s.+*/()%−-]+$/.test(question.trim()) ? question.trim() : "");
  if (!candidate) return null;
  const expression = candidate.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/,/g, ".").replace(/[?].*$/, "").trim();
  if (!expression || expression.length > 100 || !/^[\d\s.+*/()%+-]+$/.test(expression)) return null;
  return expression;
}

function evaluateArithmetic(expression: string): number | null {
  const tokens = expression.match(/\d+(?:\.\d+)?|[()+*/%-]/g) ?? [];
  if (tokens.join("") !== expression.replace(/\s+/g, "")) return null;
  let index = 0;

  const primary = (): number => {
    const token = tokens[index++];
    if (token === "(") {
      const value = sum();
      if (tokens[index++] !== ")") throw new Error("Missing closing parenthesis");
      return value;
    }
    if (token === "+") return primary();
    if (token === "-") return -primary();
    if (token === undefined || !/^\d/.test(token)) throw new Error("Expected number");
    return Number(token);
  };

  const product = (): number => {
    let value = primary();
    while (["*", "/", "%"].includes(tokens[index] ?? "")) {
      const op = tokens[index++];
      const rhs = primary();
      if ((op === "/" || op === "%") && rhs === 0) throw new Error("Division by zero");
      value = op === "*" ? value * rhs : op === "/" ? value / rhs : value % rhs;
    }
    return value;
  };

  const sum = (): number => {
    let value = product();
    while (tokens[index] === "+" || tokens[index] === "-") {
      const op = tokens[index++];
      const rhs = product();
      value = op === "+" ? value + rhs : value - rhs;
    }
    return value;
  };

  try {
    const result = sum();
    return index === tokens.length && Number.isFinite(result) ? result : null;
  } catch {
    return null;
  }
}

export function verifyMath(question: string, answer: string): boolean {
  const expression = arithmeticExpression(question);
  if (!expression) return false;
  const expected = evaluateArithmetic(expression);
  const match = answer.match(/-?\d+(?:[.,]\d+)?/);
  if (expected === null || !match) return false;
  const actual = Number(match[0].replace(",", "."));
  return Number.isFinite(actual) && Math.abs(expected - actual) <= 1e-9 * Math.max(1, Math.abs(expected));
}

export function solve(question: string, memory: Memory[]): PersonalTurn {
  const steps = question.split(/\s*(?:,?\s+затем\s+|,?\s+потом\s+|;\s*)/i).filter(Boolean);
  if (steps.length > 1 && steps.length <= 4) {
    const results = steps.map((step) => solveSingle(step, memory));
    if (results.every((result) => result.neuralUser === null)) {
      return {
        text: results.map((result, index) => `${index + 1}. ${result.text}`).join("\n"),
        via: "проверка",
        neuralUser: null,
      };
    }
  }
  return solveSingle(question, memory);
}

function solveSingle(question: string, memory: Memory[]): PersonalTurn {
  const turn = orchestrate(question, memory);
  if (turn.neuralUser) {
    return {
      text: turn.text,
      via: "библиотека",
      neuralUser: turn.neuralUser,
      ...(turn.neuralContext ? { neuralContext: turn.neuralContext } : {}),
      plan: turn.plan,
      sources: turn.sources,
      requestedChecks: turn.requestedChecks,
      completedChecks: turn.completedChecks,
      warnings: turn.warnings,
    };
  }
  return {
    text: turn.text,
    via: verifyMath(question, turn.text) ? "проверка" : turn.via === "ядро" ? "библиотека" : turn.via,
    neuralUser: null,
    plan: turn.plan,
    sources: turn.sources,
    requestedChecks: turn.requestedChecks,
    completedChecks: turn.completedChecks,
    warnings: turn.warnings,
  };
}

const MAX_MEMORY_ITEMS = 5_000;
const MAX_MEMORY_TEXT_CHARS = 20_000;

export function remember(
  memory: Memory[],
  text: string,
  kind: MemoryKind = "note",
): { items: Memory[]; note: string } {
  const clean = text.trim();
  if (!clean) return { items: memory, note: "Пустую запись не сохраняю." };
  if (clean.length > MAX_MEMORY_TEXT_CHARS) {
    return { items: memory, note: "Запись слишком длинная. Максимум — 20 000 символов." };
  }
  if (!["fact", "preference", "project", "note"].includes(kind)) {
    return { items: memory, note: "Неизвестный тип записи. Память не изменилась." };
  }

  const normalized = fold(clean);
  if (memory.some((item) => fold(item.text) === normalized)) {
    return { items: memory, note: "Такая запись уже есть в памяти. Дубликат не добавлен." };
  }

  const item: Memory = {
    id: makeId(),
    text: clean,
    kind,
    createdAt: new Date().toISOString(),
  };
  const atCapacity = memory.length >= MAX_MEMORY_ITEMS;
  const retained = atCapacity ? memory.slice(-(MAX_MEMORY_ITEMS - 1)) : memory;
  return {
    items: [...retained, item],
    note: atCapacity
      ? "Записано. Достигнут лимит памяти: удалена самая старая запись. Веса модели не изменились."
      : "Записано. Веса модели не изменились.",
  };
}

export function searchMessages(
  chats: Chat[],
  seek: string,
): { chatId: string; title: string; snippet: string }[] {
  const query = fold(seek);
  const terms = [...new Set(query.match(/[a-zа-я0-9+#]{2,}/gi) ?? [])];
  if (!terms.length || !Array.isArray(chats)) return [];

  const hits: { chatId: string; title: string; snippet: string; score: number }[] = [];
  let scanned = 0;
  const maxMessages = 100_000;

  for (const chat of chats) {
    if (!chat || typeof chat.id !== "string" || typeof chat.title !== "string" || !Array.isArray(chat.messages)) continue;
    for (const message of chat.messages) {
      if (++scanned > maxMessages) break;
      if (!message || typeof message.text !== "string") continue;
      const normalized = fold(message.text);
      if (!normalized) continue;

      const messageTerms = normalized.match(/[a-zа-я0-9+#]{2,}/gi) ?? [];
      const frequencies = new Map<string, number>();
      for (const term of messageTerms) frequencies.set(term, (frequencies.get(term) ?? 0) + 1);

      let matched = 0;
      let score = 0;
      for (const term of terms) {
        const occurrences = frequencies.get(term) ?? 0;
        if (occurrences > 0) {
          matched += 1;
          score += Math.min(3, occurrences);
        }
      }
      if (!matched) continue;
      score = (score / terms.length) * (matched / terms.length);
      if (normalized.includes(query)) score += 2;
      hits.push({
        chatId: chat.id,
        title: chat.title,
        snippet: message.text.slice(0, 120),
        score,
      });
    }
    if (scanned > maxMessages) break;
  }

  return hits
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map(({ chatId, title, snippet }) => ({ chatId, title, snippet }));
}
