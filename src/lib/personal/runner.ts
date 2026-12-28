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

type Step = { bin: string; args: string[] };

const ALLOWED: Record<string, Step[]> = {
  "node --test src/main.test.js": [{ bin: process.execPath, args: ["--test", "src/main.test.js"] }],
  "node --experimental-strip-types --test src/main.test.ts": [{ bin: process.execPath, args: ["--experimental-strip-types", "--test", "src/main.test.ts"] }],
  "python3 -m unittest test_main.py": [{ bin: "python3", args: ["-m", "unittest", "test_main.py"] }],
  "gcc -o app main.c && ./app": [{ bin: "gcc", args: ["-o", "app", "main.c"] }, { bin: "./app", args: [] }],
  "javac Main.java && java Main": [{ bin: "javac", args: ["Main.java"] }, { bin: "java", args: ["Main"] }],
  "rustc main.rs -o app && ./app": [{ bin: "rustc", args: ["main.rs", "-o", "app"] }, { bin: "./app", args: [] }],
  "go run main.go": [{ bin: "go", args: ["run", "main.go"] }],
  "php main.php": [{ bin: "php", args: ["main.php"] }],
  "ruby main.rb": [{ bin: "ruby", args: ["main.rb"] }],
};

export function projectCommand(project: Project): string | null {
  const paths = new Set(project.files.map((file) => file.path));
  if (paths.has("src/main.test.js")) return "node --test src/main.test.js";
  if (paths.has("src/main.test.ts")) return "node --experimental-strip-types --test src/main.test.ts";
  if (paths.has("test_main.py")) return "python3 -m unittest test_main.py";
  if (paths.has("main.c")) return "gcc -o app main.c && ./app";
  if (paths.has("Main.java")) return "javac Main.java && java Main";
  if (paths.has("main.rs")) return "rustc main.rs -o app && ./app";
  if (paths.has("main.go")) return "go run main.go";
  if (paths.has("main.php")) return "php main.php";
  if (paths.has("main.rb")) return "ruby main.rb";
  return null;
}

async function writeProject(root: string, project: Project): Promise<void> {
  const workspace = openWorkspace(project, { maxFiles: 40, maxFileBytes: 250_000, maxTotalBytes: 1_000_000 });
  for (const [path, content] of workspace.files) {
    const target = resolve(root, path);
    if (!target.startsWith(root + "/")) throw new Error("Путь проекта вышел за пределы workspace.");
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content, { encoding: "utf8", flag: "wx" });
  }
}

function runStep(root: string, step: Step, timeoutMs: number): Promise<RunResult> {
  const command = [step.bin, ...step.args].join(" ");
  return new Promise((resolveResult) => {
    const child = spawn(step.bin, step.args, {
      cwd: root,
      shell: false,
      timeout: timeoutMs,
      env: { PATH: process.env.PATH ?? "", HOME: root, TMPDIR: root },
    });
    let output = "";
    const take = (chunk: Buffer) => {
      if (output.length < 8000) output += chunk.toString("utf8");
    };
    child.stdout?.on("data", take);
    child.stderr?.on("data", take);
    child.on("error", (error) => resolveResult({ ok: false, command, output: error.message }));
    child.on("close", (code) => resolveResult({ ok: code === 0, command, output: output.trim() || "без вывода" }));
  });
}

export async function runProject(project: Project, timeoutMs = 20_000): Promise<RunResult> {
  const command = projectCommand(project);
  const steps = command ? ALLOWED[command] : null;
  if (!command || !steps) {
    return { ok: false, command: command ?? "", output: "Для этого языка нет разрешённой команды запуска. Verilog, Swift, Kotlin, C# и SQL здесь не исполняю." };
  }
  const root = await mkdtemp(join(tmpdir(), "personal-ai-"));
  try {
    await writeProject(root, project);
    let last: RunResult = { ok: false, command, output: "" };
    for (const step of steps) {
      last = await runStep(root, step, timeoutMs);
      if (!last.ok) return { ...last, command };
    }
    return { ...last, command };
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
