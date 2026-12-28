import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawn } from "node:child_process";
import type { Project } from "./coding-agent.ts";

export type RunResult = {
  ok: boolean;
  command: string;
  output: string;
};

function runnable(project: Project): boolean {
  return project.files.some((file) => file.path.endsWith(".test.js"));
}

async function writeProject(root: string, project: Project): Promise<void> {
  for (const file of project.files) {
    const target = join(root, file.path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file.content, "utf8");
  }
}

function runCommand(root: string, command: string, timeoutMs: number): Promise<RunResult> {
  return new Promise((resolve) => {
    const child = spawn(command, { cwd: root, shell: true, timeout: timeoutMs });
    let output = "";
    const take = (chunk: Buffer) => {
      if (output.length < 8000) output += chunk.toString("utf8");
    };
    child.stdout?.on("data", take);
    child.stderr?.on("data", take);
    child.on("error", (error) => resolve({ ok: false, command, output: error.message }));
    child.on("close", (code) => resolve({ ok: code === 0, command, output: output.trim() || "без вывода" }));
  });
}

export async function runProject(project: Project, timeoutMs = 15_000): Promise<RunResult> {
  if (!runnable(project)) {
    return {
      ok: false,
      command: "",
      output: "Для этого проекта нет запускаемого JS-теста. Verilog здесь не симулирую.",
    };
  }
  const root = await mkdtemp(join(tmpdir(), "personal-ai-"));
  const command = "node --test src/main.test.js";
  try {
    await writeProject(root, project);
    return await runCommand(root, command, timeoutMs);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
