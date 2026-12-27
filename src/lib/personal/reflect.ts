import type { TaskPlan } from "./task-plan.ts";

export type Reflection = {
  text: string;
  checks: string[];
};

/**
 * Adds a verification layer on top of an answer. The original text is kept
 * in full; checks are attached, never used to shorten the reply.
 */
export function reflect(answer: string, plan: TaskPlan): Reflection {
  return {
    text: answer,
    checks: [...plan.verification],
  };
}
