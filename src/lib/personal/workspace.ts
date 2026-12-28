import type { Project, ProjectFile } from "./coding-agent.ts";

export type Workspace = {
  files: Map<string, string>;
  checks: string[];
};

export type WorkspacePolicy = {
  maxFiles: number;
  maxFileBytes: number;
  maxTotalBytes: number;
};

const DEFAULT_POLICY: WorkspacePolicy = {
  maxFiles: 500,
  maxFileBytes: 1_000_000,
  maxTotalBytes: 20_000_000,
};

export type WorkspaceErrorCode =
  | "invalid_path"
  | "duplicate_path"
  | "too_many_files"
  | "file_too_large"
  | "workspace_too_large";

export class WorkspacePolicyError extends Error {
  readonly code: WorkspaceErrorCode;
  constructor(code: WorkspaceErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = "WorkspacePolicyError";
  }
}

/**
 * Workspace paths are portable relative POSIX paths. Reject traversal and
 * platform-specific absolute paths before any future filesystem adapter sees
 * them. This module deliberately does not touch the host filesystem.
 */
export function normalizeWorkspacePath(input: string): string {
  if (typeof input !== "string" || input.length === 0 || input.length > 240) {
    throw new WorkspacePolicyError("invalid_path", "Путь файла пустой или слишком длинный.");
  }
  if (input.includes("\0") || input.includes("\\") || input.startsWith("/") || /^[a-zA-Z]:/.test(input)) {
    throw new WorkspacePolicyError("invalid_path", "Разрешены только относительные пути в формате POSIX.");
  }
  const parts = input.split("/");
  if (parts.some((part) => !part || part === "." || part === "..")) {
    throw new WorkspacePolicyError("invalid_path", "Путь содержит пустой сегмент или обход каталога.");
  }
  if (parts.some((part) => part.startsWith("."))) {
    throw new WorkspacePolicyError("invalid_path", "Скрытые системные пути workspace запрещены.");
  }
  return parts.join("/");
}

function validateFiles(files: readonly ProjectFile[], policy: WorkspacePolicy): Map<string, string> {
  if (files.length > policy.maxFiles) {
    throw new WorkspacePolicyError("too_many_files", "Проект превышает лимит количества файлов.");
  }
  const result = new Map<string, string>();
  let totalBytes = 0;
  for (const file of files) {
    const path = normalizeWorkspacePath(file.path);
    if (result.has(path)) {
      throw new WorkspacePolicyError("duplicate_path", `Повторяющийся путь: ${path}`);
    }
    if (typeof file.content !== "string") {
      throw new WorkspacePolicyError("file_too_large", `Содержимое файла ${path} должно быть текстом.`);
    }
    const bytes = new TextEncoder().encode(file.content).byteLength;
    if (bytes > policy.maxFileBytes) {
      throw new WorkspacePolicyError("file_too_large", `Файл ${path} превышает лимит размера.`);
    }
    totalBytes += bytes;
    if (totalBytes > policy.maxTotalBytes) {
      throw new WorkspacePolicyError("workspace_too_large", "Проект превышает общий лимит размера.");
    }
    result.set(path, file.content);
  }
  return result;
}

export function openWorkspace(project: Project, policy: WorkspacePolicy = DEFAULT_POLICY): Workspace {
  return {
    files: validateFiles(project.files, policy),
    checks: [],
  };
}

export function applyFile(
  workspace: Workspace,
  file: ProjectFile,
  policy: WorkspacePolicy = DEFAULT_POLICY,
): Workspace {
  const path = normalizeWorkspacePath(file.path);
  const files = new Map(workspace.files);
  files.set(path, file.content);
  const validated = validateFiles(
    [...files.entries()].map(([filePath, content]) => ({ path: filePath, content })),
    policy,
  );
  return { files: validated, checks: [...workspace.checks] };
}

/** Return suggestions only; these strings are not executed by this module. */
export function verifyCommands(workspace: Workspace): string[] {
  const paths = [...workspace.files.keys()];
  const commands: string[] = [];
  if (paths.includes("package.json") && paths.some((path) => path.endsWith(".test.js"))) {
    commands.push("npm test");
  } else if (paths.includes("src/main.test.js") && paths.includes("src/main.js")) {
    commands.push("node --test src/main.test.js");
  }
  if (paths.includes("rtl/tiny8_cpu.sv") && paths.includes("sim/tiny8_cpu_tb.sv")) {
    commands.push("iverilog -g2012 -s tiny8_cpu_tb -o sim/tiny8.out rtl/tiny8_cpu.sv sim/tiny8_cpu_tb.sv && vvp sim/tiny8.out");
  }
  return commands;
}

export function formatWorkspace(workspace: Workspace): string {
  const files = [...workspace.files.entries()]
    .map(([path, content]) => `${path} (${new TextEncoder().encode(content).byteLength} байт)`)
    .join("\n");
  const checks = verifyCommands(workspace);
  const checkText = checks.length
    ? checks.map((command) => `- ${command}`).join("\\n")
    : "- Для этих файлов пока нет зарегистрированной команды проверки.";
  return `Файлы:\n${files}\n\nПроверки, доступные для запуска:\n${checkText}\n\nКоманды здесь только предложены; выполнение не подтверждено.`;
}
