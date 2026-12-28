import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import type { Project } from "./coding-agent.ts";
import { openWorkspace } from "./workspace.ts";

export type RunResult = {
  ok: boolean;
  command: string;
  output: string;
};

export function projectCommand(project: Project): string | null {
  const hasEntry = project.files.some((file) => file.path === "src/main.js");
  const hasTests = project.files.some((file) => file.path === "src/main.test.js");
  return hasEntry && hasTests ? "node --test src/main.test.js" : null;
}

async function writeProject(root: string, project: Project): Promise<void> {
  const workspace = openWorkspace(project, {
    maxFiles: 40,
    maxFileBytes: 250_000,
    maxTotalBytes: 1_000_000,
  });
  for (const [path, content] of workspace.files) {
    const target = resolve(root, path);
    if (!target.startsWith(root + "/")) throw new Error("Путь проекта вышел за пределы workspace.");
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content, { encoding: "utf8", flag: "wx" });
  }
}

function runNodeTests(root: string, timeoutMs: number): Promise<RunResult> {
  const command = "node --test src/main.test.js";
  return new Promise((resolveResult) => {
    const child = spawn(
      process.execPath,
      [
        "--experimental-permission",
        `--allow-fs-read=${root}`,
        `--allow-fs-write=${root}`,
        "--test",
        "src/main.test.js",
      ],
      {
        cwd: root,
        shell: false,
        timeout: timeoutMs,
        windowsHide: true,
        env: { PATH: process.env.PATH ?? "", HOME: root, TMPDIR: root },
      },
    );
    let output = "";
    const take = (chunk: Buffer) => {
      if (output.length < 8_000) output += chunk.toString("utf8").slice(0, 8_000 - output.length);
    };
    child.stdout?.on("data", take);
    child.stderr?.on("data", take);
    child.on("error", (error) => resolveResult({ ok: false, command, output: error.message }));
    child.on("close", (code) => resolveResult({ ok: code === 0, command, output: output.trim() || "без вывода" }));
  });
}

/**
 * Only Node's permission-restricted test runner is enabled on the application
 * host. Other language toolchains must run in a separate container/VM sandbox;
 * a temporary working directory alone is not a security boundary.
 */
export async function runProject(project: Project, timeoutMs = 15_000): Promise<RunResult> {
  const command = projectCommand(project);
  if (!command) {
    return {
      ok: false,
      command: "",
      output: "Для этого проекта нет поддерживаемого Node.js test entry point. Verilog/RTL, Python, C/C++, Java, Kotlin, Rust, Go, PHP, Ruby, C#, Swift и SQL пока не запускаются на сервере: для них нужен отдельный изолированный toolchain runner.",
    };
  }
  const root = await mkdtemp(join(tmpdir(), "personal-ai-"));
  try {
    await writeProject(root, project);
    return await runNodeTests(root, timeoutMs);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
