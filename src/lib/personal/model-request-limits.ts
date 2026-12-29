export class ModelRequestLimitError extends Error {
  readonly reason: "request_too_large" | "busy";

  constructor(reason: "request_too_large" | "busy", message: string) {
    super(message);
    this.name = "ModelRequestLimitError";
    this.reason = reason;
  }
}

let activeRequests = 0;

/**
 * Enforces per-process request byte and concurrency limits around model work.
 * In multi-instance deployments each application process has its own budget.
 */
export async function withModelRequestLimits<T>(
  payload: unknown,
  maxRequestBytes: number,
  maxConcurrentRequests: number,
  task: () => Promise<T>,
): Promise<T> {
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < 1) {
    throw new RangeError("maxRequestBytes must be a positive safe integer");
  }
  if (!Number.isSafeInteger(maxConcurrentRequests) || maxConcurrentRequests < 1) {
    throw new RangeError("maxConcurrentRequests must be a positive safe integer");
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload)).byteLength;
  if (bytes > maxRequestBytes) {
    throw new ModelRequestLimitError("request_too_large", "Model request exceeds the configured byte limit.");
  }
  if (activeRequests >= maxConcurrentRequests) {
    throw new ModelRequestLimitError("busy", "Model request capacity is currently full.");
  }
  activeRequests += 1;
  try {
    return await task();
  } finally {
    activeRequests -= 1;
  }
}
