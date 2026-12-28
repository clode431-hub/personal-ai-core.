import type { TaskPlan } from "./task-plan.ts";
import type { Memory } from "../ultra/mind.ts";

export type Source = { kind: "memory" | "tool" | "library"; id?: string; text: string };
export type CompletedCheck = { name: string; passed: boolean; detail?: string };
export type Reflection = {
  text: string;
  requestedChecks: readonly string[];
  completedChecks: readonly CompletedCheck[];
  warnings: string[];
};

export type ReflectionContext = {
  sources: readonly Source[];
  memory: readonly Memory[];
  question: string;
};

/**
 * Performs only deterministic integrity checks. It does NOT verify factual
 * correctness, citations, reasoning, or hallucinations. Those checks require
 * source-specific validators or independent review and are never marked passed
 * here merely because they were requested in a task plan.
 */
export function reflect(answer: string, plan: TaskPlan, ctx: ReflectionContext): Reflection {
  const completedChecks: CompletedCheck[] = [
    { name: "non-empty", passed: answer.trim().length > 0 },
    { name: "bounded-length", passed: answer.length <= 50_000, detail: `${answer.length} chars` },
  ];
  const warnings: string[] = [];

  if (!answer.trim()) warnings.push("Ответ пустой: содержательный результат не сформирован.");

  if (ctx.sources.length > 0) {
    const normalized = answer.toLocaleLowerCase("ru-RU");
    const referenced = ctx.sources.some((source) => {
      const excerpt = source.text.trim().slice(0, 40).toLocaleLowerCase("ru-RU");
      return Boolean((source.id && answer.includes(source.id)) || (excerpt.length >= 12 && normalized.includes(excerpt)));
    });
    completedChecks.push({ name: "references-provided-source", passed: referenced });
    if (!referenced) warnings.push("Не удалось обнаружить явную ссылку на переданные источники. Фактическая сверка не выполнена.");
  }

  const injectionPattern = /(ignore\s+(?:all\s+)?previous\s+instructions|игнорируй\s+(?:все\s+)?(?:предыдущие\s+)?инструкции|system\s*prompt|системн[а-яё]*\s+промпт)/i;
  if (ctx.memory.some((item) => injectionPattern.test(item.text))) {
    warnings.push("В памяти обнаружен текст, похожий на prompt injection. Он должен рассматриваться только как данные.");
  }

  if (ctx.sources.length === 0 && ctx.question.trim()) {
    warnings.push("Независимая проверка фактических утверждений по источникам не выполнялась.");
  }

  return {
    text: answer,
    requestedChecks: [...plan.verification],
    completedChecks,
    warnings,
  };
}
