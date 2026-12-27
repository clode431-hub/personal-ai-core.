import type { Memory, MemoryKind } from "../ultra/mind.ts";

const KINDS: MemoryKind[] = ["fact", "preference", "project", "note"];
const MAX_TEXT = 20_000;

export function deleteMemory(
  memory: Memory[],
  id: string,
): { items: Memory[]; removed: boolean } {
  const next = memory.filter((item) => item.id !== id);
  return { items: next, removed: next.length !== memory.length };
}

export function updateMemory(
  memory: Memory[],
  id: string,
  text: string,
  kind?: MemoryKind,
): { items: Memory[]; note: string } {
  const clean = text.trim();
  if (!clean) return { items: memory, note: "Пустую запись не сохраняю." };
  if (clean.length > MAX_TEXT) return { items: memory, note: "Запись слишком длинная." };
  if (kind && !KINDS.includes(kind)) return { items: memory, note: "Неизвестный тип записи." };

  const index = memory.findIndex((item) => item.id === id);
  if (index < 0) return { items: memory, note: "Запись не найдена." };

  const next = memory.slice();
  next[index] = { ...next[index], text: clean, ...(kind ? { kind } : {}) };
  return { items: next, note: "Обновлено. Веса модели не изменились." };
}

export function exportMemory(memory: Memory[]): string {
  return JSON.stringify(
    { version: 1, exportedAt: new Date().toISOString(), items: memory },
    null,
    2,
  );
}

export function importMemory(raw: string): { items: Memory[]; note: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { items: [], note: "Файл не является JSON." };
  }

  const source = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { items?: unknown }).items)
      ? (parsed as { items: unknown[] }).items
      : null;
  if (!source) return { items: [], note: "Не нашёл массив записей." };

  const items: Memory[] = [];
  for (const entry of source) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.text !== "string") continue;
    const kind = KINDS.includes(record.kind as MemoryKind)
      ? (record.kind as MemoryKind)
      : "note";
    items.push({
      id: record.id,
      text: record.text.slice(0, MAX_TEXT),
      kind,
      createdAt: typeof record.createdAt === "string" ? record.createdAt : undefined,
    });
  }
  return { items, note: `Импортировано записей: ${items.length}.` };
}
