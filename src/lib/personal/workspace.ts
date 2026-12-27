import type { Project, ProjectFile } from "./coding-agent.ts";

export type Workspace = {
  files: Map<string, string>;
  checks: string[];
};

export function openWorkspace(project: Project): Workspace {
  return {
    files: new Map(project.files.map((file) => [file.path, file.content])),
    checks: [],
  };
}

export function applyFile(workspace: Workspace, file: ProjectFile): Workspace {
  const files = new Map(workspace.files);
  files.set(file.path, file.content);
  return { files, checks: workspace.checks };
}

export function verifyCommands(workspace: Workspace): string[] {
  const paths = [...workspace.files.keys()];
  const commands: string[] = [];
  if (paths.some((path) => path.endsWith(".test.js"))) {
    commands.push("node --test src/main.test.js");
  }
  if (paths.some((path) => path.endsWith(".sv") || path.endsWith(".v"))) {
    commands.push("iverilog -g2012 -s tiny8_cpu_tb -o sim/tiny8.out rtl/tiny8_cpu.sv sim/tiny8_cpu_tb.sv && vvp sim/tiny8.out");
  }
  return commands;
}

export function formatWorkspace(workspace: Workspace): string {
  const files = [...workspace.files.entries()]
    .map(([path, content]) => `${path} (${content.length} символов)`)
    .join("\n");
  const checks = verifyCommands(workspace);
  const checkText = checks.length
    ? checks.map((command) => `- ${command}`).join("\n")
    : "-Проверку для этих файлов ещё не знаю.";
  return `Файлы:\n${files}\n\nПроверка, которую нужно запустить:\n${checkText}\n\nКоманды здесь не выполнялись. Результат появится после запуска.`;
}
