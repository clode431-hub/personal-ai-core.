/**
 * Memory search utility.
 * Provides simple keyword-based search over stored memories.
 */

export type MemoryItem = { id: string; text: string; tags: string[]; createdAt: string };

const store: MemoryItem[] = [];

export function remember(text: string, tags: string[] = []): MemoryItem {
  const item: MemoryItem = {
    id: crypto.randomUUID?.() || String(Date.now()),
    text,
    tags,
    createdAt: new Date().toISOString(),
  };
  store.push(item);
  return item;
}

export function searchMemory(query: string, limit = 5): MemoryItem[] {
  const q = query.toLowerCase();
  return store
    .filter(m => m.text.toLowerCase().includes(q) || m.tags.some(t => t.toLowerCase().includes(q)))
    .slice(-limit)
    .reverse();
}

export function getRecent(limit = 10): MemoryItem[] {
  return store.slice(-limit).reverse();
}
