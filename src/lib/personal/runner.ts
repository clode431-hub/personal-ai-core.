import type { Project } from "./coding-agent.ts";
import { openWorkspace } from "./workspace.ts";

export type RunResult = { ok: boolean; command: string; output: string };

export function projectCommand(project: Project): string | null {
  const nativeProject = project.files.some((file) =>
    /^(?:boot\/|kernel\/|rtl\/|sim\/|Makefile$|linker\.ld$)/.test(file.path),
  );
  if (nativeProject) return null;
  const hasEntry = project.files.some((file) => file.path === "src/main.js");
  const hasTests = project.files.some((file) => file.path === "src/main.test.js");
  return hasEntry && hasTests ? "node --test src/main.test.js" : null;
}

/**
 * Deliberately disabled: Node's permission model does not provide a complete
 * network/process isolation boundary for hostile generated code. Do not execute
 * model-generated projects on the application host. Re-enable only behind a
 * dedicated container/VM runner with network-deny, resource limits and a
 * read-only host boundary.
 */
export async function runProject(project: Project, _timeoutMs = 15_000): Promise<RunResult> {
  const command = projectCommand(project);
  if (!command) {
    const rtl = project.files.some((file) => /\.(?:sv|v)$/.test(file.path));
    const kernel = project.files.some((file) => /^(?:boot\/|kernel\/|Makefile$|linker\.ld$)/.test(file.path));
    return {
      ok: false,
      command: "",
      output: rtl
        ? "Запуск отключён: RTL/Verilog-проект распознан, но симулятор (например, Icarus Verilog) не запускается без изолированного hardware toolchain runner."
        : kernel
          ? "Запуск отключён: нативная сборка ядра и QEMU boot test требуют отдельного изолированного native toolchain runner."
          : "Для этого проекта нет поддерживаемого Node.js test entry point. Для остальных языков нужен отдельный изолированный toolchain runner.",
    };
  }
  try {
    openWorkspace(project, { maxFiles: 40, maxFileBytes: 250_000, maxTotalBytes: 1_000_000 });
  } catch (error) {
    return { ok: false, command, output: error instanceof Error ? error.message : "Проект не прошёл проверку workspace." };
  }
  return {
    ok: false,
    command,
    output: "Запуск отключён: текущий Node permission runner не гарантирует сетевую и системную изоляцию недоверенного кода. Нужен отдельный container/VM runner с network-deny и лимитами ресурсов.",
  };
}
