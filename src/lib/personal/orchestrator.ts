import { planReply, retrieveMemories, type Memory } from "../ultra/mind.ts";
import { runToolWithPolicy } from "./tool-policy.ts";
import { classifyTask } from "./reasoning.ts";
import { createTaskPlan, type TaskPlan } from "./task-plan.ts";

export type Source = {
  kind: "memory" | "tool" | "library";
  id?: string;
  text: string;
};

export type OrchestratedTurn = {
  text: string;
  via: "инструмент" | "память" | "библиотека" | "ядро";
  mode: ReturnType<typeof classifyTask>;
  plan: TaskPlan;
  sources: Source[];
  neuralUser: string | null;
  neuralContext?: string;
};

function wantsTime(question: string): boolean {
  return /который час|сколько времени|какая сегодня|какое сегодня|какая дата|what time|today'?s date/i.test(
    question,
  );
}

function mathExpression(question: string): string | null {
  const named = question.match(/(?:посчитай|вычисли|сколько будет|calculate)\s+(.+)/i);
  const candidate = named?.[1] ?? (/^[\d\s.+*/()%−-]+$/.test(question.trim()) ? question.trim() : "");
  if (!candidate) return null;
  const expression = candidate
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/,/g, ".")
    .replace(/[?].*$/, "")
    .trim();
  if (!expression || expression.length > 160 || !/^[\d\s.+*/()%+-]+$/.test(expression)) return null;
  return expression;
}

export function orchestrate(question: string, memory: Memory[], now?: Date): OrchestratedTurn {
  const clean = question.trim();
  const mode = classifyTask(clean);
  const plan = createTaskPlan(mode);
  const ctx = { memory, now };

  if (!clean) {
    return { text: "Я слушаю.", via: "инструмент", mode, plan, sources: [], neuralUser: null };
  }

  if (wantsTime(clean)) {
    const result = runToolWithPolicy("time", {}, ctx);
    return {
      text: result.text,
      via: "инструмент",
      mode,
      plan,
      sources: [{ kind: "tool", id: "time", text: result.text }],
      neuralUser: null,
    };
  }

  const expression = mathExpression(clean);
  if (expression) {
    const result = runToolWithPolicy("math", { expression }, ctx);
    return {
      text: result.ok ? result.text : "Выражение не сошлось. Проверь скобки и деление на ноль.",
      via: "инструмент",
      mode,
      plan,
      sources: [{ kind: "tool", id: "math", text: expression }],
      neuralUser: null,
    };
  }

  const planResult = planReply(clean, memory);
  const memoryHits = retrieveMemories(clean, memory, 4);
  const sources: Source[] = memoryHits.map((hit) => ({
    kind: "memory",
    id: hit.memory.id,
    text: hit.memory.text,
  }));

  if (planResult.kind === "neural") {
    return {
      text: planResult.fallback,
      via: "ядро",
      mode,
      plan,
      sources,
      neuralUser: clean,
      ...(planResult.context ? { neuralContext: planResult.context } : {}),
    };
  }

  return {
    text: planResult.text,
    via: planResult.via === "инструмент" ? "инструмент" : planResult.via,
    mode,
    plan,
    sources,
    neuralUser: null,
  };
}
