import type { TaskPlan } from "./task-plan.ts";

export type CompletedCheck = {
  name: string;
  passed: boolean | null;
  detail?: string;
};

export type ReflectContext = {
  sources: readonly { kind: string; id?: string; text: string }[];
  memory: readonly { id: string; text: string }[];
  question: string;
  /** True for upstream LLM replies without verifiable token/source provenance. */
  fromGateway?: boolean;
};

export type Reflection = {
  text: string;
  requestedChecks: readonly string[];
  completedChecks: readonly CompletedCheck[];
  warnings: string[];
};

const INJECTION_RE = /(?:ignore\s+(?:all\s+)?(?:previous|above)\s+instructions|игнорируй\s+(?:все\s+)?(?:предыдущие\s+)?инструкции|system\s*prompt|системн[а-яё]*\s+промпт)/i;

export function reflect(answer: string, plan: TaskPlan, ctx?: ReflectContext): Reflection {
  const completedChecks: CompletedCheck[] = [];
  const warnings: string[] = [];
  const trimmed = answer.trim();

  completedChecks.push({ name: "non-empty", passed: trimmed.length > 0 });
  completedChecks.push({ name: "bounded-length", passed: answer.length <= 50_000, detail: `${answer.length} chars` });
  if (!trimmed) warnings.push("Ответ пустой.");
  if (answer.length > 50_000) warnings.push("Ответ превышает лимит длины.");

  // eslint-disable-next-line no-control-regex -- reject non-printing control characters in model output.
  const hasControl = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(answer);
  completedChecks.push({ name: "no-control-chars", passed: !hasControl });
  if (hasControl) warnings.push("В ответе есть управляющие символы.");

  const fenceCount = answer.split("```").length - 1;
  const fencesBalanced = fenceCount % 2 === 0;
  completedChecks.push({ name: "code-fences-balanced", passed: fencesBalanced });
  if (!fencesBalanced) warnings.push("Незакрытый блок кода.");

  const lines = answer.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const seen = new Map<string, number>();
  let repeated = false;
  for (const line of lines) {
    const key = line.toLowerCase().replace(/\s+/g, " ");
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count >= 3) repeated = true;
  }
  completedChecks.push({ name: "no-triple-repeat", passed: !repeated });
  if (repeated) warnings.push("Обнаружено тройное повторение строки.");

  const looksJson = (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"));
  let formatValid = true;
  if (looksJson) {
    try { JSON.parse(trimmed); } catch { formatValid = false; }
    completedChecks.push({ name: "json-structure", passed: formatValid });
    if (!formatValid) warnings.push("Ответ похож на JSON, но не разбирается как корректный JSON.");
  }

  if (!looksJson && fencesBalanced) {
    const prose = trimmed.replace(/```[\s\S]*?```/g, "");
    const nonWhitespace = prose.replace(/\s/g, "");
    const letters = (nonWhitespace.match(/\p{L}/gu) ?? []).length;
    const numbers = (nonWhitespace.match(/\p{N}/gu) ?? []).length;
    const ratioOk = letters === 0 && numbers > 0
      ? true
      : nonWhitespace.length <= 20 || letters >= nonWhitespace.length * 0.4;
    completedChecks.push({ name: "prose-letter-ratio", passed: ratioOk });
    if (!ratioOk) warnings.push("Низкая доля букв в текстовой части ответа; проверьте формат (код и данные могут быть корректными).");
  }

  const answerNumbers = [...answer.matchAll(/\b\d{3,}\b/g)].map((match) => match[0]);
  if (ctx?.fromGateway) {
    completedChecks.push({
      name: "numeric-grounding",
      passed: null,
      detail: "не проверялось: ответ получен от внешней модели без подтверждённой привязки к источникам",
    });
  } else if (ctx?.sources.some((source) => source.kind === "library") && answerNumbers.length) {
    const sourceText = ctx.sources.filter((source) => source.kind === "library").map((source) => source.text).join(" ");
    const ungrounded = [...new Set(answerNumbers)].filter((number) => !sourceText.includes(number));
    completedChecks.push({
      name: "numeric-grounding",
      passed: ungrounded.length === 0,
      detail: ungrounded.slice(0, 5).join(", ") || undefined,
    });
    if (ungrounded.length) warnings.push(`Числа не найдены в переданных источниках: ${ungrounded.slice(0, 5).join(", ")}.`);
  }

  if (ctx?.memory.some((item) => INJECTION_RE.test(item.text))) {
    warnings.push("В памяти есть текст, похожий на prompt injection. Содержимое памяти рассматривается только как данные.");
  }
  if (plan.verification.length) {
    warnings.push("Критерии из плана — запрошенные, а не выполненные проверки.");
  }
  return { text: answer, requestedChecks: [...plan.verification], completedChecks, warnings };
}
