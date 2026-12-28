import { orchestrate } from "./orchestrator.ts";
import type { Memory } from "../ultra/mind.ts";

export type EvalCase = {
  id: string;
  question: string;
  expect: RegExp;
  memory?: Memory[];
};

export const CORE_EVAL: EvalCase[] = [
  { id: "percent", question: "20% от 150", expect: /30/ },
  { id: "average", question: "среднее 2, 4, 6", expect: /4/ },
  { id: "days", question: "сколько дней между 01.01.2026 и 11.01.2026", expect: /10 дней/ },
  {
    id: "chain",
    question: "сколько дней между 01.01.2026 и 11.01.2026 и 20% от 150",
    expect: /10 дней[\s\S]*30/,
  },
  {
    id: "memory",
    question: "как зовут моего кота",
    expect: /Барсик/,
    memory: [{ id: "cat", text: "Моего кота зовут Барсик", kind: "fact" }],
  },
  { id: "math", question: "посчитай 17 * 19", expect: /323/ },
  { id: "units", question: "сколько сантиметров в 2 метрах", expect: /200/ },
];

export type EvalReport = {
  passed: number;
  total: number;
  score: number;
  failed: string[];
};

export function runCoreEval(cases: EvalCase[] = CORE_EVAL): EvalReport {
  const failed: string[] = [];
  for (const item of cases) {
    const turn = orchestrate(item.question, item.memory ?? []);
    if (!item.expect.test(turn.text)) failed.push(item.id);
  }
  const passed = cases.length - failed.length;
  return {
    passed,
    total: cases.length,
    score: cases.length ? passed / cases.length : 0,
    failed,
  };
}
