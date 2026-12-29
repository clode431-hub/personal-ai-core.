export type SandboxTool = "node-test" | "python-unittest" | "cpp-build" | "verilog-sim" | "verilator-lint";

export type SandboxJob = {
  argv: string[];
  timeoutMs: number;
  memoryMb: number;
  cpuCount: number;
  network: "none";
  readOnlyRoot: true;
};

export type SandboxJobResult =
  | { ok: true; job: SandboxJob }
  | { ok: false; reason: string };

const LIMITS = {
  timeoutMs: { min: 1_000, max: 120_000 },
  memoryMb: { min: 128, max: 2_048 },
  cpuCount: { min: 1, max: 2 },
} as const;

const SAFE_PATH = /^(?!\/)(?![A-Za-z]:)(?!.*(?:^|\/)\.\.(?:\/|$))[A-Za-z0-9_./-]{1,180}$/;
const SAFE_TARGET = /^[A-Za-z0-9_.-]{1,80}$/;

function safePaths(args: string[]): boolean {
  return args.every((arg) => SAFE_PATH.test(arg) && !arg.startsWith("-") && !arg.includes("//"));
}

/**
 * Builds a narrow argv-only job description for the isolated Docker/VM service.
 * This module never executes commands and never accepts shell source.
 */
export function createSandboxJob(
  tool: SandboxTool,
  args: readonly string[] = [],
  limits: Partial<Pick<SandboxJob, "timeoutMs" | "memoryMb" | "cpuCount">> = {},
): SandboxJobResult {
  const timeoutMs = limits.timeoutMs ?? 30_000;
  const memoryMb = limits.memoryMb ?? 1_024;
  const cpuCount = limits.cpuCount ?? 1;

  if (!Number.isInteger(timeoutMs) || timeoutMs < LIMITS.timeoutMs.min || timeoutMs > LIMITS.timeoutMs.max) {
    return { ok: false, reason: "Тайм-аут должен быть целым числом от 1000 до 120000 мс." };
  }
  if (!Number.isInteger(memoryMb) || memoryMb < LIMITS.memoryMb.min || memoryMb > LIMITS.memoryMb.max) {
    return { ok: false, reason: "Лимит памяти должен быть от 128 до 2048 МБ." };
  }
  if (!Number.isInteger(cpuCount) || cpuCount < LIMITS.cpuCount.min || cpuCount > LIMITS.cpuCount.max) {
    return { ok: false, reason: "Число CPU должно быть 1 или 2." };
  }

  const values = [...args];
  if (values.some((arg) => typeof arg !== "string" || arg.length > 180 || /[\0\n\r;&|<>$\x60]/.test(arg))) {
    return { ok: false, reason: "Аргументы содержат недопустимые символы или превышают лимит." };
  }

  let argv: string[];
  switch (tool) {
    case "node-test":
      if (values.length > 12 || !safePaths(values) || values.some((path) => !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(path))) {
        return { ok: false, reason: "Node-профиль принимает только относительные пути к test/spec-файлам." };
      }
      argv = ["node", "--test", ...values];
      break;
    case "python-unittest":
      if (values.length > 12 || !safePaths(values) || values.some((path) => !/^[A-Za-z0-9_./-]+$/.test(path))) {
        return { ok: false, reason: "Python-профиль принимает только безопасные относительные имена модулей/путей." };
      }
      argv = ["python3", "-m", "unittest", ...values];
      break;
    case "cpp-build":
      if (values.length < 2 || values.length > 8 || !SAFE_TARGET.test(values[0]) || !safePaths(values.slice(1))) {
        return { ok: false, reason: "C++ профиль ожидает имя артефакта и относительные пути исходников." };
      }
      argv = ["g++", "-std=c++20", "-O2", "-Wall", "-Wextra", "-o", `.build/${values[0]}`, ...values.slice(1)];
      break;
    case "verilog-sim":
      if (values.length < 2 || values.length > 8 || !SAFE_TARGET.test(values[0]) || !safePaths(values.slice(1))) {
        return { ok: false, reason: "Verilog профиль ожидает имя testbench и относительные пути RTL." };
      }
      argv = ["iverilog", "-g2012", "-s", values[0], "-o", ".build/sim.out", ...values.slice(1)];
      break;
    case "verilator-lint":
      if (values.length < 1 || values.length > 8 || !safePaths(values)) {
        return { ok: false, reason: "Verilator принимает только относительные пути RTL." };
      }
      argv = ["verilator", "--lint-only", "--Wall", ...values];
      break;
    default: {
      const exhaustive: never = tool;
      return { ok: false, reason: `Неизвестный профиль: ${String(exhaustive)}` };
    }
  }

  return {
    ok: true,
    job: { argv, timeoutMs, memoryMb, cpuCount, network: "none", readOnlyRoot: true },
  };
}
