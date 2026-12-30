/**
 * Hot path optimization for Personal AI Core.
 * Techniques for optimizing frequently executed code.
 */

export type HotPathStats = {
  pathId: string;
  executionCount: number;
  totalTime: number;
  averageTime: number;
  lastExecuted: number;
};

export type OptimizationHint = {
  type: "inline" | "cache" | "specialize" | "unroll";
  target: string;
  reason: string;
  estimatedGain: number;
};

const pathStats = new Map<string, HotPathStats>();
const HOT_THRESHOLD = 100;

export function recordExecution(pathId: string, duration: number): void {
  let stats = pathStats.get(pathId);
  if (!stats) {
    stats = { pathId, executionCount: 0, totalTime: 0, averageTime: 0, lastExecuted: 0 };
    pathStats.set(pathId, stats);
  }
  stats.executionCount++;
  stats.totalTime += duration;
  stats.averageTime = stats.totalTime / stats.executionCount;
  stats.lastExecuted = Date.now();
}

export function isHotPath(pathId: string): boolean {
  const stats = pathStats.get(pathId);
  return stats ? stats.executionCount >= HOT_THRESHOLD : false;
}

export function getHotPaths(): HotPathStats[] {
  return [...pathStats.values()]
    .filter(s => s.executionCount >= HOT_THRESHOLD)
    .sort((a, b) => b.executionCount - a.executionCount);
}

export function suggestOptimizations(pathId: string): OptimizationHint[] {
  const stats = pathStats.get(pathId);
  if (!stats || stats.executionCount < HOT_THRESHOLD) return [];
  
  const hints: OptimizationHint[] = [];
  
  if (stats.averageTime > 10) {
    hints.push({
      type: "cache",
      target: pathId,
      reason: "High average execution time",
      estimatedGain: 0.3,
    });
  }
  
  if (stats.executionCount > 1000) {
    hints.push({
      type: "inline",
      target: pathId,
      reason: "Very frequent execution",
      estimatedGain: 0.2,
    });
  }
  
  return hints;
}

export function clearStats(): void {
  pathStats.clear();
}

export const OPTIMIZATION_TECHNIQUES = {
  inline: "Встраивание функции в место вызова",
  cache: "Кэширование результатов",
  specialize: "Специализация для конкретных типов",
  unroll: "Развёртывание циклов",
};
