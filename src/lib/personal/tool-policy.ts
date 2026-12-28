import { findTool, runTool, type ToolContext, type ToolResult } from "../ultra/tools.ts";

const MAX_ARGUMENTS = 16;
const MAX_STRING_LENGTH = 4_000;
const MAX_RESULT_LENGTH = 12_000;
const MAX_MEMORY_ITEMS = 5_000;

export type ToolPolicyOptions = {
  approvedDangerous?: boolean;
};

function validArguments(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  const entries = Object.entries(value);
  if (entries.length > MAX_ARGUMENTS) return false;
  return entries.every(([key, item]) =>
    key.length > 0 &&
    key.length <= 80 &&
    (typeof item === "string"
      ? item.length <= MAX_STRING_LENGTH
      : item === null || typeof item === "number" || typeof item === "boolean"),
  );
}

function boundedResult(result: ToolResult): ToolResult {
  return {
    ...result,
    text: result.text.slice(0, MAX_RESULT_LENGTH),
    ...(typeof result.error === "string" ? { error: result.error.slice(0, 500) } : {}),
  };
}

/**
 * Validates tool invocation before dispatch. Dangerous tools require a separate
 * explicit approval signal. This wrapper does not implement a timeout; tools
 * remain synchronous and must enforce their own execution bounds.
 */
export function runToolWithPolicy(
  name: string,
  args: unknown,
  context: ToolContext,
  options: ToolPolicyOptions = {},
): ToolResult {
  if (typeof name !== "string" || name.length === 0 || name.length > 80) {
    return { ok: false, text: "Некорректное имя инструмента.", error: "invalid_name" };
  }
  const tool = findTool(name);
  if (!tool) return { ok: false, text: `Инструмент «${name}» не найден.`, error: "unknown" };
  if (!validArguments(args)) {
    return { ok: false, text: "Аргументы инструмента не прошли проверку.", error: "invalid_args" };
  }
  if (!context || !Array.isArray(context.memory) || context.memory.length > MAX_MEMORY_ITEMS) {
    return { ok: false, text: "Контекст инструмента некорректен или превышает лимит.", error: "invalid_context" };
  }
  if (tool.dangerous && options.approvedDangerous !== true) {
    return { ok: false, text: "Для этого действия требуется явное подтверждение.", error: "approval_required" };
  }
  const memorySnapshot = Object.freeze(context.memory.map((item) => Object.freeze({ ...item }))) as unknown as ToolContext["memory"];
  return boundedResult(runTool(name, args, { ...context, memory: memorySnapshot }));
}
