/** Shared, dependency-light contracts for core capabilities and tools. */
export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
export type ToolPermission = "read" | "write" | "execute" | "network";
export type ToolContext = {
  requestId: string;
  userId: string;
  permissions: ReadonlySet<ToolPermission>;
  signal?: AbortSignal;
};
export type ToolResult<T extends JsonValue = JsonValue> =
  | { ok: true; data: T; durationMs: number }
  | { ok: false; error: { code: "INVALID_INPUT" | "PERMISSION_DENIED" | "TIMEOUT" | "EXECUTION_FAILED"; message: string }; durationMs: number };

export type ToolDefinition<I extends JsonValue = JsonValue, O extends JsonValue = JsonValue> = {
  id: string;
  description: string;
  permission: ToolPermission;
  timeoutMs: number;
  validate(input: unknown): input is I;
  execute(input: I, context: ToolContext): Promise<O>;
};

export function isSafeToolId(id: string): boolean {
  return /^[a-z][a-z0-9._-]{1,63}$/.test(id);
}
