/**
 * Task planner for Personal AI Core.
 * Breaks down complex requests into actionable steps.
 */

export type TaskStep = {
  id: number;
  action: string;
  reason: string;
  status: "pending" | "in_progress" | "done" | "failed";
};

export type TaskPlan = {
  goal: string;
  steps: TaskStep[];
  currentStep: number;
};

export function createPlan(goal: string, actions: string[]): TaskPlan {
  return {
    goal,
    steps: actions.map((action, i) => ({
      id: i + 1,
      action,
      reason: "Часть выполнения: " + goal,
      status: "pending" as const,
    })),
    currentStep: 0,
  };
}

export function advancePlan(plan: TaskPlan): TaskPlan {
  if (plan.currentStep < plan.steps.length) {
    plan.steps[plan.currentStep].status = "done";
    plan.currentStep++;
    if (plan.currentStep < plan.steps.length) {
      plan.steps[plan.currentStep].status = "in_progress";
    }
  }
  return plan;
}

export function formatPlan(plan: TaskPlan): string {
  const lines = ["План: " + plan.goal, ""];
  for (const step of plan.steps) {
    const marker = step.status === "done" ? "✓" : step.status === "in_progress" ? "→" : "○";
    lines.push(marker + " " + step.id + ". " + step.action);
  }
  return lines.join("\n");
}

export function isPlanComplete(plan: TaskPlan): boolean {
  return plan.steps.every(s => s.status === "done");
}
