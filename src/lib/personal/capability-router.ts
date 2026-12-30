/**
 * Capability Router for Personal AI Core.
 * Routes requests to appropriate tools based on intent.
 */

import { getCapability, isCapabilityReady, type Capability } from "./core-registry.ts";

export type RouteResult = {
  capability: Capability | null;
  confidence: number;
  reason: string;
};

const INTENT_PATTERNS: Record<string, RegExp[]> = {
  math: [/посчитай|вычисли|калькулятор|\d+\s*[+\-*/]\s*\d+/i],
  cache: [/кэш|запомни|сохрани временно/i],
  bytecode: [/байткод|скомпилируй|виртуальная машина/i],
  knowledge: [/запомни|вспомни|база знаний|что ты знаешь/i],
  compiler: [/скомпилируй|парсер|токен/i],
};

export function routeRequest(text: string): RouteResult {
  let bestMatch: { id: string; confidence: number } | null = null;
  
  for (const [capabilityId, patterns] of Object.entries(INTENT_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(text)) {
        const confidence = 0.8;
        if (!bestMatch || confidence > bestMatch.confidence) {
          bestMatch = { id: capabilityId, confidence };
        }
      }
    }
  }
  
  if (!bestMatch) {
    return { capability: null, confidence: 0, reason: "No matching capability" };
  }
  
  const capability = getCapability(bestMatch.id);
  if (!capability) {
    return { capability: null, confidence: 0, reason: "Capability not registered" };
  }
  
  if (!isCapabilityReady(bestMatch.id) && capability.status !== "partial") {
    return { capability, confidence: bestMatch.confidence, reason: "Capability not ready: " + capability.status };
  }
  
  return { capability, confidence: bestMatch.confidence, reason: "Matched" };
}

export function getAvailableRoutes(): string[] {
  return Object.keys(INTENT_PATTERNS);
}
