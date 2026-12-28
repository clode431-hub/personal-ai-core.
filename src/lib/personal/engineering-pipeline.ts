import { buildProject, formatProject } from "./coding-agent.ts";
import { buildCompilerProject } from "./compiler.ts";
import { createEngineeringPlan, formatEngineeringPlan } from "./engineering-agent.ts";
import { buildOsProject } from "./os-kernel.ts";
import { runProject } from "./runner.ts";

export type PipelineResult = {
  text: string;
  ran: boolean;
  ok: boolean;
};

function projectFor(text: string) {
  if (/компилятор/i.test(text)) return buildCompilerProject();
  if (/операционн|свою ос|ядро/i.test(text)) return buildOsProject();
  return buildProject(text);
}

export async function runEngineeringPipeline(text: string): Promise<PipelineResult> {
  const plan = createEngineeringPlan(text);
  const project = projectFor(text);
  const runnable = project.files.some((file) => file.path.endsWith(".test.js"));
  if (!runnable) {
    return {
      text: `${formatEngineeringPlan(plan)}\n\n${formatProject(project)}\n\nТест здесь не запускался.`,
      ran: false,
      ok: false,
    };
  }
  const result = await runProject(project);
  return {
    text: `${formatEngineeringPlan(plan)}\n\n${formatProject(project)}\n\n${result.output.includes("Запуск отключён") ? "Проверка не запускалась: нет изолированной песочницы." : `Проверка: ${result.command}\nРезультат: ${result.ok ? "прошло" : "упало"}`}\n${result.output}`,
    ran: result.ok,
    ok: result.ok,
  };
}
