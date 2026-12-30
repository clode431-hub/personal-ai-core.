/**
 * Bridge between model gateway and local inference engine.
 * Provides unified interface for local model access.
 */

import { createLocalEngine, type InferenceEngine, type InferenceRequest, type InferenceResponse } from "./inference-engine.ts";

let engine: InferenceEngine | null = null;

export function getEngine(): InferenceEngine | null {
  if (!engine) {
    const endpoint = process.env.LLAMA_SERVER_URL ?? "http://localhost:8080";
    engine = createLocalEngine(endpoint);
  }
  return engine;
}

export async function isModelAvailable(): Promise<boolean> {
  const e = getEngine();
  if (!e) return false;
  return e.isAvailable();
}

export async function generateLocal(req: InferenceRequest): Promise<InferenceResponse> {
  const e = getEngine();
  if (!e) {
    return { text: "", tokensUsed: 0, finishReason: "error" };
  }
  return e.generate(req);
}
