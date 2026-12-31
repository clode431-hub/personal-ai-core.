/**
 * Intelligent Compute Router — определяет LOCAL / HYBRID / GPU.
 * Не создаёт платные ресурсы без разрешения.
 */

import { gpuManager, type GpuId } from "./manager";

export type ComputeMode = "LOCAL" | "HYBRID" | "GPU";

export interface TaskAnalysis {
  complexity: "low" | "medium" | "high";
  estimatedTokens: number;
  requiresReasoning: boolean;
  requiresLargeContext: boolean;
}

export interface RoutingDecision {
  mode: ComputeMode;
  reason: string;
  estimatedVramGb?: number;
  recommendedGpu?: GpuId;
  budgetCheck?: ReturnType<typeof gpuManager.checkBudget>;
  requiresApproval: boolean;
}

function analyzeTask(prompt: string): TaskAnalysis {
  const len = prompt.length;
  const lower = prompt.toLowerCase();
  const requiresReasoning =
    /\b(объясни|почему|как работает|анализ|сравни|рассчитай|докажи)\b/.test(lower) ||
    /\b(explain|why|how does|analyze|compare|calculate|prove)\b/.test(lower);
  const requiresLargeContext = len > 2000 || /\b(длинн|long|context|document)\b/.test(lower);

  let complexity: TaskAnalysis["complexity"] = "low";
  if (requiresReasoning || requiresLargeContext || len > 800) complexity = "medium";
  if ((requiresReasoning && requiresLargeContext) || len > 4000) complexity = "high";

  return {
    complexity,
    estimatedTokens: Math.ceil(len / 4),
    requiresReasoning,
    requiresLargeContext,
  };
}

export function routeTask(prompt: string, forceMode?: ComputeMode): RoutingDecision {
  const analysis = analyzeTask(prompt);

  if (forceMode === "LOCAL" || analysis.complexity === "low") {
    return {
      mode: "LOCAL",
      reason: "Небольшая задача — локальная модель достаточна",
      requiresApproval: false,
    };
  }

  if (forceMode === "HYBRID" || analysis.complexity === "medium") {
    return {
      mode: "HYBRID",
      reason: "Средняя сложность — локальная + внешние модели при необходимости",
      requiresApproval: false,
    };
  }

  // high complexity or forced GPU
  const budgetCheck = gpuManager.checkBudget(1, "t4i");
  return {
    mode: "GPU",
    reason: "Высокая сложность — требуется мощная модель на GPU",
    estimatedVramGb: 9.5,
    recommendedGpu: "t4i",
    budgetCheck,
    requiresApproval: true,
  };
}
