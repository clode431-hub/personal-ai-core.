/**
 * Memory isolation utilities for Personal AI Core.
 * Ensures user data is isolated per session/user.
 */

export type MemoryScope = {
  userId: string;
  sessionId: string;
};

export type IsolatedMemory = {
  scope: MemoryScope;
  facts: Map<string, string>;
  preferences: Map<string, string>;
};

const stores = new Map<string, IsolatedMemory>();

export function getMemory(scope: MemoryScope): IsolatedMemory {
  const key = `${scope.userId}:${scope.sessionId}`;
  let memory = stores.get(key);
  if (!memory) {
    memory = { scope, facts: new Map(), preferences: new Map() };
    stores.set(key, memory);
  }
  return memory;
}

export function setFact(scope: MemoryScope, key: string, value: string): void {
  const memory = getMemory(scope);
  memory.facts.set(key, value);
}

export function getFact(scope: MemoryScope, key: string): string | undefined {
  return getMemory(scope).facts.get(key);
}

export function clearMemory(scope: MemoryScope): void {
  const key = `${scope.userId}:${scope.sessionId}`;
  stores.delete(key);
}
