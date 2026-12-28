import type { Project } from "./coding-agent.ts";
import { runProject, type RunResult } from "./runner.ts";

export type RepairReport = {
  before: RunResult;
  after: RunResult | null;
  changed: string | null;
};

function fixedMain(): string {
  return "export function run(input) {\n  return String(input ?? \"\").trim();\n}\n";
}

export function repairProject(project: Project): { project: Project; changed: string | null } {
  const main = project.files.find((file) => file.path === "src/main.js");
  if (!main || main.content.includes(".trim()")) return { project, changed: null };
  return {
    project: {
      ...project,
      files: project.files.map((file) =>
        file.path === "src/main.js" ? { ...file, content: fixedMain() } : file,
      ),
    },
    changed: "src/main.js",
  };
}

export async function repairAndRerun(project: Project): Promise<RepairReport> {
  const before = await runProject(project);
  const executionUnavailable =
    before.output.includes("Запуск отключён") ||
    before.output.includes("нет поддерживаем");
  if (before.ok || executionUnavailable) {
    return { before, after: null, changed: null };
  }
  const repaired = repairProject(project);
  if (!repaired.changed) return { before, after: null, changed: null };
  return { before, after: await runProject(repaired.project), changed: repaired.changed };
}

export function formatRepair(report: RepairReport): string {
  const unavailable = report.before.output.includes("Запуск отключён") ||
    report.before.output.includes("нет поддерживаем");
  const first = `До: ${report.before.ok ? "прошло" : unavailable ? "не запускалось" : "упало"}\n${report.before.output}`;
  if (!report.after) {
    return `${first}\n\n${unavailable ? "Автоисправление не выполнялось: нет результата запуска." : "Правку не применял."}`;
  }
  return `${first}\n\nИзменил ${report.changed}.\nПосле: ${report.after.ok ? "прошло" : "снова упало"}\n${report.after.output}`;
}
