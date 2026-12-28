import { formatProject, type Project } from "./coding-agent.ts";
import { buildCompilerProject } from "./compiler.ts";
import { createEngineeringPlan } from "./engineering-agent.ts";
import { buildOsProject } from "./os-kernel.ts";
import { buildProject } from "./coding-agent.ts";
import { planResearch } from "./research-agent.ts";
import { repairAndRerun } from "./repair.ts";
import { runProject } from "./runner.ts";

export type CycleReport = {
  text: string;
  ok: boolean;
  ran: boolean;
};

function pickProject(text: string): Project {
  if (/компилятор/i.test(text)) return buildCompilerProject();
  if (/операционн|свою ос|ядро|windows/i.test(text)) return buildOsProject();
  return buildProject(text);
}

export async function runEngineeringCycle(text: string): Promise<CycleReport> {
  const plan = createEngineeringPlan(text);
  const research = planResearch(text);
  const project = pickProject(text);
  const runnable = project.files.some((file) => file.path.endsWith(".test.js"));
  const windows = /windows|\u0432индовс/i.test(text);

  const lines = [
    "1. Задача: " + plan.goal,
    "2. Исследование: " + research.steps.map((step) => step.query).join("; ") + ". Страницы не открыты, пока нет SEARCH_URL.",
    "3. Архитектура: " + plan.domain,
    "4-5. Файлы:",
    formatProject(project),
  ];

  if (!runnable) {
    lines.push("6. Компилятор здесь не запускался.");
    lines.push("7-8. Править нечего: проверки не было.");
    lines.push("9. Готов проект и инструкция. Сборка не подтверждена.");
    if (windows) lines.push("Это учебное ядро, не Windows 10.");
    return { text: lines.join("\n\n"), ok: false, ran: false };
  }

  const first = await runProject(project);
  lines.push(`6. Запуск: ${first.command}`);
  lines.push(`7. Первая проверка: ${first.ok ? "прошло" : "упало"}`);
  if (!first.ok) {
    const repaired = await repairAndRerun(project);
    lines.push(repaired.after ? `8. Правка ${repaired.changed}: ${repaired.after.ok ? "прошло" : "снова упало"}` : "8. Автоправки нет.");
    lines.push(`9. Итог: ${repaired.after?.ok ? "проект прошёл проверку" : "проект выдан, проверка не прошла"}.`);
    if (windows) lines.push("Это учебное ядро, не Windows 10.");
    return { text: lines.join("\n\n"), ok: Boolean(repaired.after?.ok), ran: true };
  }
  lines.push("8. Правка не понадобилась.");
  lines.push("9. Проект, исходники и проверка готовы.");
  if (windows) lines.push("Это учебное ядро, не Windows 10.");
  return { text: lines.join("\n\n"), ok: true, ran: true };
}
