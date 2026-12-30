import { isSafeToolId, type JsonValue, type ToolContext, type ToolDefinition, type ToolPermission, type ToolResult } from "./tool-contracts.ts";

export type CapabilitySummary = { id: string; description: string; permission: ToolPermission };

export class CoreToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>();

  register<I extends JsonValue, O extends JsonValue>(tool: ToolDefinition<I, O>): void {
    if (!isSafeToolId(tool.id)) throw new Error("Invalid tool id");
    if (this.tools.has(tool.id)) throw new Error(`Tool already registered: ${tool.id}`);
    if (!Number.isInteger(tool.timeoutMs) || tool.timeoutMs < 1 || tool.timeoutMs > 120_000) {
      throw new RangeError("Tool timeout must be between 1 and 120000 ms");
    }
    this.tools.set(tool.id, tool as ToolDefinition);
  }

  list(): CapabilitySummary[] {
    return [...this.tools.values()]
      .map(({ id, description, permission }) => ({ id, description, permission }))
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  async execute(id: string, input: unknown, context: ToolContext): Promise<ToolResult> {
    const started = Date.now();
    const tool = this.tools.get(id);
    if (!tool) return { ok: false, error: { code: "INVALID_INPUT", message: "Unknown tool" }, durationMs: 0 };
    if (!context.permissions.has(tool.permission)) {
      return { ok: false, error: { code: "PERMISSION_DENIED", message: "Required permission is not granted" }, durationMs: Date.now() - started };
    }
    if (!tool.validate(input)) {
      return { ok: false, error: { code: "INVALID_INPUT", message: "Tool input failed validation" }, durationMs: Date.now() - started };
    }
    if (context.signal?.aborted) {
      return { ok: false, error: { code: "TIMEOUT", message: "Request was cancelled" }, durationMs: Date.now() - started };
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("TOOL_TIMEOUT")), tool.timeoutMs);
      });
      const data = await Promise.race([tool.execute(input, context), timeout]);
      return { ok: true, data, durationMs: Date.now() - started };
    } catch (error) {
      const timedOut = error instanceof Error && error.message === "TOOL_TIMEOUT";
      return {
        ok: false,
        error: {
          code: timedOut ? "TIMEOUT" : "EXECUTION_FAILED",
          message: timedOut ? "Tool execution timed out" : "Tool execution failed",
        },
        durationMs: Date.now() - started,
      };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}

export const coreToolRegistry = new CoreToolRegistry();
