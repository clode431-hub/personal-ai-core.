import type { TaskPlan } from "./task-plan.ts";

export type CompletedCheck = {
  name: "non-empty" | "bounded-length";
  passed: boolean;
  detail?: string;
};

export type Reflection = {
  text: string;
  requestedChecks: string[];
  completedChecks: CompletedCheck[];
  warnings: string[];
};

/**
 * Runs only deterministic output-integrity checks. Task-plan criteria are
 * requirements, not evidence that verification actually happened.
 * This function does not fact-check claims or detect hallucinations.
 */
export function reflect(answer: string, plan: TaskPlan): Reflection {
  const completedChecks: CompletedCheck[] = [
    { name: "non-empty", passed: answer.trim().length > 0 },
    { name: "bounded-length", passed: answer.length <= 50_000, detail: `${answer.length} chars` },
  ];
  const warnings: string[] = [];
  if (!answer.trim()) warnings.push("Ответ пустой.");
  if (answer.length > 50_000) warnings.push("Ответ превышает лимит длины.");
  if (plan.verification.length) {
    warnings.push("Критерии проверки из плана перечислены как запрошенные; фактическая проверка содержания не выполнялась.");
  }
  return {
    text: answer,
    requestedChecks: [...plan.verification],
    completedChecks,
    warnings,
  };
}
