/**
 * Personal Core Registry for Personal AI Core.
 * Central registry of capabilities and components.
 */

export type CapabilityStatus = "ready" | "partial" | "stub" | "disabled";

export type Capability = {
  id: string;
  name: string;
  description: string;
  status: CapabilityStatus;
  module: string;
  dependencies: string[];
};

const registry = new Map<string, Capability>();

export function registerCapability(cap: Capability): void {
  registry.set(cap.id, cap);
}

export function getCapability(id: string): Capability | undefined {
  return registry.get(id);
}

export function getAllCapabilities(): Capability[] {
  return [...registry.values()];
}

export function getCapabilitiesByStatus(status: CapabilityStatus): Capability[] {
  return [...registry.values()].filter(c => c.status === status);
}

export function isCapabilityReady(id: string): boolean {
  const cap = registry.get(id);
  return cap?.status === "ready";
}

const CORE_CAPABILITIES: Capability[] = [
  { id: "math", name: "Mathematics", description: "Expression evaluation", status: "ready", module: "math-utils", dependencies: [] },
  { id: "cache", name: "Cache", description: "LRU cache with TTL", status: "ready", module: "cache", dependencies: [] },
  { id: "bytecode", name: "Bytecode VM", description: "Sandboxed execution", status: "partial", module: "bytecode-sandbox", dependencies: ["bytecode"] },
  { id: "redis", name: "Redis", description: "Cache and storage", status: "stub", module: "redis-client", dependencies: [] },
  { id: "knowledge", name: "Knowledge Base", description: "Memory storage", status: "partial", module: "knowledge-base", dependencies: [] },
  { id: "compiler", name: "Compiler", description: "Tokenization and parsing", status: "partial", module: "compiler-utils", dependencies: [] },
];

export function initializeRegistry(): void {
  for (const cap of CORE_CAPABILITIES) {
    registerCapability(cap);
  }
}

export function getRegistryStats(): { total: number; ready: number; partial: number; stub: number } {
  const caps = getAllCapabilities();
  return {
    total: caps.length,
    ready: caps.filter(c => c.status === "ready").length,
    partial: caps.filter(c => c.status === "partial").length,
    stub: caps.filter(c => c.status === "stub").length,
  };
}
