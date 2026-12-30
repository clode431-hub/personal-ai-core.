/**
 * Docker sandbox runner service.
 * Model output is never interpreted by a shell: only a narrow argv contract
 * can cross the host/container boundary.
 */
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep, join } from "node:path";
import { tmpdir } from "node:os";

export type DockerRunResult = {
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
};

const SCRIPT = "scripts/sandbox/run-in-docker.sh";
const MAX_FILES = 40;
const MAX_FILE_BYTES = 250_000;
const MAX_TOTAL_BYTES = 1_000_000;
const MAX_OUTPUT_CHARS = 32_000;

function safeProjectPath(path: string): boolean {
  if (!path || path.length > 180 || isAbsolute(path) || path.includes("\\") || path.startsWith("-")) return false;
  const parts = path.split("/");
  return parts.every((part) => part.length > 0 && part !== "." && part !== ".." && /^[A-Za-z0-9_.-]+$/.test(part));
}

/** Translate only fixed, validated toolchain commands into argv. Never parse shell syntax. */
export function sandboxArgv(command: string): string[] | null {
  const node = /^node --test ([A-Za-z0-9_./-]{1,180})$/.exec(command);
  if (node && safeProjectPath(node[1]) && /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(node[1])) {
    return ["node", "--test", node[1]];
  }

  if (command === "python3 -m unittest discover -s . -p test_*.py") {
    return ["python3", "-m", "unittest", "discover", "-s", ".", "-p", "test_*.py"];
  }

  const cpp = /^g\+\+ -std=c\+\+20 -O2 -Wall -Wextra -o \/tmp\/personal-ai-build ([A-Za-z0-9_./-]{1,180}(?: [A-Za-z0-9_./-]{1,180}){0,7})$/.exec(command);
  if (cpp) {
    const sources = cpp[1].split(" ");
    if (sources.every((source) => safeProjectPath(source) && /\.(?:cpp|cc|cxx)$/.test(source))) {
      return ["g++", "-std=c++20", "-O2", "-Wall", "-Wextra", "-o", "/tmp/personal-ai-build", ...sources];
    }
  }
  return null;
}

function appendBounded(current: string, chunk: unknown): string {
  if (current.endsWith("\n[output truncated]")) return current;
  const value = String(chunk);
  const remaining = MAX_OUTPUT_CHARS - current.length;
  if (value.length <= remaining) return current + value;
  return current + value.slice(0, Math.max(0, remaining)) + "\n[output truncated]";
}

export async function runInDocker(
  files: { path: string; content: string }[],
  command: string,
  timeoutMs = 30_000,
): Promise<DockerRunResult> {
  const argv = sandboxArgv(command);
  if (!argv) {
    return { ok: false, exitCode: 64, stdout: "", stderr: "Команда не входит в разрешённый профиль песочницы.", timedOut: false };
  }
  if (!Array.isArray(files) || files.length < 1 || files.length > MAX_FILES) {
    return { ok: false, exitCode: 64, stdout: "", stderr: "Недопустимое количество файлов проекта.", timedOut: false };
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 120_000) {
    return { ok: false, exitCode: 64, stdout: "", stderr: "Тайм-аут песочницы должен быть от 1000 до 120000 мс.", timedOut: false };
  }

  const seen = new Set<string>();
  let totalBytes = 0;
  for (const file of files) {
    if (!file || typeof file.path !== "string" || typeof file.content !== "string" || !safeProjectPath(file.path)) {
      return { ok: false, exitCode: 64, stdout: "", stderr: "Проект содержит небезопасный путь или содержимое файла.", timedOut: false };
    }
    if (seen.has(file.path)) {
      return { ok: false, exitCode: 64, stdout: "", stderr: "Проект содержит повторяющиеся пути файлов.", timedOut: false };
    }
    seen.add(file.path);
    const bytes = Buffer.byteLength(file.content, "utf8");
    if (bytes > MAX_FILE_BYTES) {
      return { ok: false, exitCode: 64, stdout: "", stderr: "Размер файла превышает лимит песочницы.", timedOut: false };
    }
    totalBytes += bytes;
    if (totalBytes > MAX_TOTAL_BYTES) {
      return { ok: false, exitCode: 64, stdout: "", stderr: "Общий размер проекта превышает лимит песочницы.", timedOut: false };
    }
  }

  const dir = await mkdtemp(join(tmpdir(), "pai-sandbox-"));
  try {
    const root = resolve(dir);
    for (const file of files) {
      const full = resolve(root, file.path);
      const rel = relative(root, full);
      if (!rel || rel.startsWith(".." + sep) || rel === ".." || isAbsolute(rel)) {
        throw new Error("Путь файла выходит за пределы временного workspace.");
      }
      await mkdir(dirname(full), { recursive: true });
      await writeFile(full, file.content, { flag: "wx", mode: 0o600 });
    }

    const child = spawn("bash", [SCRIPT, dir, ...argv], {
      timeout: timeoutMs,
      killSignal: "SIGKILL",
      env: { ...process.env, PERSONAL_AI_SANDBOX_TIMEOUT: String(Math.ceil(timeoutMs / 1000)) },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let spawnError: Error | null = null;
    child.stdout?.on("data", (chunk: Buffer) => { stdout = appendBounded(stdout, chunk.toString("utf8")); });
    child.stderr?.on("data", (chunk: Buffer) => { stderr = appendBounded(stderr, chunk.toString("utf8")); });
    child.on("error", (error) => { spawnError = error; });

    const outcome = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolveOutcome) => {
      child.once("close", (code, signal) => resolveOutcome({ code, signal }));
    });
    const timedOut = outcome.signal === "SIGKILL" || outcome.code === 124;
    const exitCode = outcome.code ?? (timedOut ? 124 : 1);
    if (spawnError && !stderr) stderr = (spawnError as Error).message;
    return { ok: exitCode === 0, exitCode, stdout, stderr, timedOut };
  } catch (error) {
    return {
      ok: false,
      exitCode: 1,
      stdout: "",
      stderr: error instanceof Error ? error.message : "Ошибка запуска",
      timedOut: false,
    };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
