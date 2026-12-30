import type { Project } from "./coding-agent.ts";
import { openWorkspace } from "./workspace.ts";
import { runInDocker } from "./docker-runner.ts";

export type RunResult = { ok: boolean; command: string; output: string };

export function projectCommand(project: Project): string | null {
  const nativeProject = project.files.some((file) =>
    /^(?:boot\/|kernel\/|rtl\/|sim\/|linker\.ld$)/.test(file.path),
  );
  if (nativeProject) return null;

  const hasNodeEntry = project.files.some((file) => file.path === "src/main.js");
  const hasNodeTests = project.files.some((file) => file.path === "src/main.test.js");
  if (hasNodeEntry && hasNodeTests) return "node --test src/main.test.js";

  const hasPython = project.files.some((file) => file.path.endsWith(".py"));
  const hasPythonTests = project.files.some((file) => /(?:^|\/)test_[A-Za-z0-9_]+\.py$/.test(file.path));
  if (hasPython && hasPythonTests) return "python3 -m unittest discover -s . -p test_*.py";

  const cppSources = project.files
    .map((file) => file.path)
    .filter((path) => /\.(?:cpp|cc|cxx)$/.test(path) && /^[A-Za-z0-9_./-]{1,180}$/.test(path))
    .slice(0, 8);
  if (cppSources.length > 0) {
    return "g++ -std=c++20 -O2 -Wall -Wextra -o /tmp/personal-ai-build " + cppSources.join(" ");
  }

  return null;
}

/**
 * Executes supported generated projects only inside the disposable Docker
 * sandbox. There is deliberately no host-execution fallback.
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
  // Try Docker sandbox if available
  try {
    const result = await runInDocker(
      project.files,
      command,
      _timeoutMs,
    );
    const combined = [result.stdout, result.stderr].filter(Boolean).join("\n");
    const output = combined.includes("missing") || combined.includes("Sandbox image")
      ? "Запуск отключён: Docker недоступен. Для запуска нужен Docker с образом personal-ai-toolchain."
      : combined || (result.ok ? "" : "Ошибка выполнения");
    return { ok: result.ok, command, output };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    const output = msg.includes("missing") || msg.includes("Docker")
      ? "Запуск отключён: Docker недоступен. Для запуска нужен Docker с образом personal-ai-toolchain."
      : "Запуск отключён: " + msg;
    return { ok: false, command, output };
  }
}
