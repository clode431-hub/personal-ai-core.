import { evaluateArithmeticExpression } from "./safe-math.ts";
import { retrieveMemories, type Memory } from "./mind.ts";
import { convertUnits } from "./units.ts";
import { daysBetween, shiftDate } from "./dates.ts";

export type ToolResult = {
  ok: boolean;
  text: string;
  data?: unknown;
  error?: string;
};

export type ToolContext = {
  memory: Memory[];
  now?: Date;
};

export type Tool = {
  name: string;
  description: string;
  timeoutMs: number;
  dangerous: boolean;
  run: (args: Record<string, unknown>, ctx: ToolContext) => ToolResult;
};

function formatNum(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 1e6) / 1e6);
}

const math: Tool = {
  name: "math",
  description: "Вычисляет арифметическое выражение. Только числа и операторы + - * / % ().",
  timeoutMs: 50,
  dangerous: false,
  run(args) {
    const expression = typeof args.expression === "string" ? args.expression : "";
    const value = evaluateArithmeticExpression(expression);
    if (value === null) {
      return { ok: false, text: "Не получилось вычислить выражение.", error: "invalid" };
    }
    return { ok: true, text: `Получается ${formatNum(value)}.`, data: value };
  },
};

const time: Tool = {
  name: "time",
  description: "Текущие дата и время.",
  timeoutMs: 20,
  dangerous: false,
  run(_args, ctx) {
    const formatted = new Intl.DateTimeFormat("ru-RU", {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    }).format(ctx.now ?? new Date());
    return { ok: true, text: `Сейчас ${formatted}.` };
  },
};

const memorySearch: Tool = {
  name: "memory.search",
  description: "Ищет записи в личной памяти по запросу.",
  timeoutMs: 100,
  dangerous: false,
  run(args, ctx) {
    const query = typeof args.query === "string" ? args.query : "";
    const hits = retrieveMemories(query, ctx.memory, 4);
    if (!hits.length) {
      return { ok: true, text: "В памяти ничего подходящего нет.", data: [] };
    }
    const text = hits.map((hit) => `— ${hit.memory.text}`).join("\n");
    return {
      ok: true,
      text: `Из памяти:\n\n${text}`,
      data: hits.map((hit) => hit.memory.id),
    };
  },
};

const units: Tool = {
  name: "units",
  description: "Переводит длину, массу, время и температуру.",
  timeoutMs: 50,
  dangerous: false,
  run(args) {
    const value = typeof args.value === "number" ? args.value : Number(args.value);
    const from = typeof args.from === "string" ? args.from : "";
    const to = typeof args.to === "string" ? args.to : "";
    const converted = convertUnits(value, from, to);
    if (converted === null) {
      return { ok: false, text: "Такие единицы не сводятся.", error: "invalid" };
    }
    return { ok: true, text: `${formatNum(value)} ${from} = ${formatNum(converted)} ${to}.`, data: converted };
  },
};

const dates: Tool = {
  name: "dates",
  description: "Считает дни между датами и сдвигает дату.",
  timeoutMs: 50,
  dangerous: false,
  run(args) {
    if (args.kind === "between") {
      const days = daysBetween(String(args.from ?? ""), String(args.to ?? ""));
      if (days === null) return { ok: false, text: "Не разобрал даты.", error: "invalid" };
      return { ok: true, text: `Между датами ${days} дней.`, data: days };
    }
    const shifted = shiftDate(String(args.from ?? ""), Number(args.days));
    if (!shifted) return { ok: false, text: "Не разобрал дату.", error: "invalid" };
    return { ok: true, text: `Получается ${shifted}.`, data: shifted };
  },
};

export const TOOLS: Tool[] = [math, time, memorySearch, units, dates];

export function findTool(name: string): Tool | undefined {
  return TOOLS.find((tool) => tool.name === name);
}

export function runTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolContext,
): ToolResult {
  const tool = findTool(name);
  if (!tool) {
    return { ok: false, text: `Инструмент «${name}» не найден.`, error: "unknown" };
  }
  try {
    return tool.run(args, ctx);
  } catch (error) {
    return {
      ok: false,
      text: "Инструмент завершился с ошибкой.",
      error: error instanceof Error ? error.message : "error",
    };
  }
}
