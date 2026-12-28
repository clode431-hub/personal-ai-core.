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

export function projectCommand(project: Project): string | null {
  const paths = project.files.map((file) => file.path);
  if (paths.some((path) => path.endsWith(".test.js"))) return "node --test src/main.test.js";
  if (paths.includes("test_main.py")) return "python3 -m unittest test_main.py";
  if (paths.includes("main.c")) return "gcc -o app main.c && ./app";
  if (paths.includes("Main.java")) return "javac Main.java && java Main";
  if (paths.includes("main.rs")) return "rustc main.rs -o app && ./app";
  if (paths.includes("main.swift")) return "swiftc main.swift -o app && ./app";
  return null;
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
    const child = spawn(command, {
      cwd: root,
      shell: true,
      timeout: timeoutMs,
      env: { PATH: process.env.PATH, HOME: root, TMPDIR: root },
    });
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

export async function runProject(project: Project, timeoutMs = 20_000): Promise<RunResult> {
  const command = projectCommand(project);
  if (!command) {
    return {
      ok: false,
      command: "",
      output: "Для этого проекта нет команды запуска. Verilog здесь не симулирую.",
    };
  }
  const root = await mkdtemp(join(tmpdir(), "personal-ai-"));
  try {
    await writeProject(root, project);
    return await runCommand(root, command, timeoutMs);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
