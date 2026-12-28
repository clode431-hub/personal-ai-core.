import type { TaskPlan } from "./task-plan.ts";

export type CompletedCheck = {
  name: string;
  passed: boolean;
  detail?: string;
};

export type ReflectContext = {
  sources: readonly { kind: string; id?: string; text: string }[];
  memory: readonly { id: string; text: string }[];
  question: string;
};

export type Reflection = {
  text: string;
  requestedChecks: readonly string[];
  completedChecks: readonly CompletedCheck[];
  warnings: string[];
};

const INJECTION_RE = /(?:ignore\\s+(?:all\\s+)?(?:previous|above)\\s+instructions|игнорируй\\s+(?:все\\s+)?(?:предыдущие\\s+)?инструкции|system\\s*prompt|системн[а-яё]*\\s+промпт)/i;

export function reflect(answer: string, plan: TaskPlan, ctx?: ReflectContext): Reflection {
  const completedChecks: CompletedCheck[] = [];
  const warnings: string[] = [];
  const trimmed = answer.trim();
  completedChecks.push({ name: "non-empty", passed: trimmed.length > 0 });
  completedChecks.push({ name: "bounded-length", passed: answer.length <= 50_000, detail: `${answer.length} chars` });
  if (!trimmed) warnings.push("Ответ пустой.");
  if (answer.length > 50_000) warnings.push("Ответ превышает лимит длины.");

  const hasControl = /[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]/.test(answer);
  completedChecks.push({ name: "no-control-chars", passed: !hasControl });
  if (hasControl) warnings.push("В ответе есть управляющие символы.");

  const fenceCount = answer.split(String.fromCharCode(96).repeat(3)).length - 1;
  completedChecks.push({ name: "code-fences-balanced", passed: fenceCount % 2 === 0, detail: `${fenceCount} fence markers` });
  if (fenceCount % 2 !== 0) warnings.push("Незакрытый блок кода.");

  const lines = answer.split(/\\r?\\n/).map((line) => line.trim()).filter(Boolean);
  const seen = new Map<string, number>();
  let repeated = false;
  for (const line of lines) {
    const key = line.toLowerCase().replace(/\\s+/g, " ");
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count >= 3) repeated = true;
  }
  completedChecks.push({ name: "no-triple-repeat", passed: !repeated });
  if (repeated) warnings.push("Обнаружено тройное повторение строки.");

  const letters = (trimmed.match(/[a-zа-яё]/gi) ?? []).length;
  const letterRatioOk = !trimmed || letters >= trimmed.length * 0.4;
  completedChecks.push({ name: "letter-ratio", passed: letterRatioOk, detail: trimmed ? `${(letters / trimmed.length * 100).toFixed(1)}% letters` : "empty" });
  if (!letterRatioOk) warnings.push("Слишком низкая доля букв в ответе.");

  if (ctx?.sources.length) {
    const sourceText = ctx.sources.map((source) => source.text).join(" ");
    const numbers = [...answer.matchAll(/\\b\\d{3,}\\b/g)].map((match) => match[0]);
    if (numbers.length) {
      const ungrounded = numbers.filter((number) => !sourceText.includes(number));
      completedChecks.push({ name: "numeric-grounding", passed: ungrounded.length === 0, detail: ungrounded.slice(0, 5).join(", ") || undefined });
      if (ungrounded.length) warnings.push(`Числа не найдены в переданных источниках: ${ungrounded.slice(0, 5).join(", ")}.`);
    }
  }

  if (ctx?.memory.some((item) => INJECTION_RE.test(item.text))) {
    warnings.push("В памяти есть текст, похожий на prompt injection. Содержимое памяти рассматривается только как данные.");
  }
  if (plan.verification.length) {
    warnings.push("Критерии из плана — запрошенные, а не выполненные проверки.");
  }
  return { text: answer, requestedChecks: [...plan.verification], completedChecks, warnings };
}
