/**
 * Docker sandbox runner service.
 * Connects the application to the isolated Docker container for code execution.
 * Requires Docker to be available on the host.
 */

import { spawn } from "node:child_process";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

export type DockerRunResult = {
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
};

const SCRIPT = "scripts/sandbox/run-in-docker.sh";

export async function runInDocker(
  files: { path: string; content: string }[],
  command: string,
  timeoutMs = 30_000,
): Promise<DockerRunResult> {
  const dir = join(tmpdir(), `pai-sandbox-${Date.now()}`);
  try {
    await mkdir(dir, { recursive: true });
    for (const file of files) {
      const full = join(dir, file.path);
      await mkdir(join(full, ".."), { recursive: true });
      await writeFile(full, file.content);
    }

    const args = [dir, "bash", "-lc", command];
    const child = spawn("bash", [SCRIPT, ...args], {
      timeout: timeoutMs,
      env: { ...process.env, PERSONAL_AI_SANDBOX_TIMEOUT: String(Math.ceil(timeoutMs / 1000)) },
    });

    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d) => (stdout += d.toString()));
    child.stderr?.on("data", (d) => (stderr += d.toString()));

    const code = await new Promise<number>((resolve) => {
      child.on("close", (c) => resolve(c ?? 1));
      child.on("error", () => resolve(1));
    });

    return { ok: code === 0, exitCode: code, stdout, stderr, timedOut: false };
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
