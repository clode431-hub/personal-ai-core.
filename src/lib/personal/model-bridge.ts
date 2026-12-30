/**
 * Bridge between the authenticated model gateway and the project-controlled
 * local inference engine. No implicit endpoint or hosted-provider fallback.
 */

import { env } from "@/lib/env.server";
import {
  createLocalEngine,
  type InferenceEngine,
  type InferenceRequest,
  type InferenceResponse,
  type ChatInferenceRequest,
} from "./inference-engine.ts";

let engine: InferenceEngine | null = null;
let initialized = false;

export function getEngine(): InferenceEngine | null {
  if (initialized) return engine;
  initialized = true;

  const endpoint = env("LLAMA_SERVER_URL");
  if (!endpoint) return null;

  try {
    engine = createLocalEngine(endpoint);
  } catch {
    // Invalid or non-allowlisted endpoints fail closed. Never guess a host.
    engine = null;
  }
  return engine;
}

/** Clear the cached adapter after an operator changes runtime configuration. */
export function resetEngine(): void {
  engine = null;
  initialized = false;
}

export async function isModelAvailable(): Promise<boolean> {
  const local = getEngine();
  if (!local) return false;
  return local.isAvailable();
}

export async function generateLocalChat(req: ChatInferenceRequest): Promise<InferenceResponse> {
  const local = getEngine();
  if (!local) return { text: "", tokensUsed: 0, finishReason: "error" };
  return local.generateChat(req);
}

export async function generateLocal(req: InferenceRequest): Promise<InferenceResponse> {
  const local = getEngine();
  if (!local) {
    return { text: "", tokensUsed: 0, finishReason: "error" };
  }
  return local.generate(req);
}
