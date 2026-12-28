import type { Memory, MemoryKind } from "../ultra/mind.ts";

const KINDS: MemoryKind[] = ["fact", "preference", "project", "note"];
const MAX_TEXT = 20_000;
const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const MAX_IMPORT_ITEMS = 5_000;

export function deleteMemory(memory: Memory[], id: string): { items: Memory[]; removed: boolean } {
  const next = memory.filter((item) => item.id !== id);
  return { items: next, removed: next.length !== memory.length };
}

export function updateMemory(memory: Memory[], id: string, text: string, kind?: MemoryKind): { items: Memory[]; note: string } {
  const clean = text.trim();
  if (!clean) return { items: memory, note: "Пустую запись не сохраняю." };
  if (clean.length > MAX_TEXT) return { items: memory, note: "Запись слишком длинная." };
  if (kind && !KINDS.includes(kind)) return { items: memory, note: "Неизвестный тип записи." };
  const index = memory.findIndex((item) => item.id === id);
  if (index < 0) return { items: memory, note: "Запись не найдена." };
  const next = memory.slice();
  next[index] = { ...next[index], text: clean, ...(kind ? { kind } : {}) };
  return { items: next, note: kind && kind !== memory[index].kind ? "Текст и тип записи обновлены. Веса модели не изменились." : "Обновлено. Веса модели не изменились." };
}

export function exportMemory(memory: Memory[]): string {
  return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), items: memory }, null, 2);
}

export function importMemory(raw: string): { items: Memory[]; note: string } {
  if (typeof raw !== "string" || new TextEncoder().encode(raw).byteLength > MAX_IMPORT_BYTES) {
    return { items: [], note: "Файл больше 10 МБ — импорт отклонён." };
  }
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return { items: [], note: "Файл не является JSON." }; }
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const version = (parsed as { version?: unknown }).version;
    if (version !== undefined && version !== 1) return { items: [], note: `Неизвестная версия файла: ${String(version)}.` };
  }
  const source = Array.isArray(parsed) ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { items?: unknown }).items)
      ? (parsed as { items: unknown[] }).items : null;
  if (!source) return { items: [], note: "Не нашёл массив записей." };
  if (source.length > MAX_IMPORT_ITEMS) return { items: [], note: `Больше ${MAX_IMPORT_ITEMS} записей — импорт отклонён.` };
  const items: Memory[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const entry of source) {
    if (!entry || typeof entry !== "object") { skipped++; continue; }
    const record = entry as Record<string, unknown>;
    if (typeof record.id !== "string" || !record.id.trim() || seen.has(record.id) || typeof record.text !== "string") { skipped++; continue; }
    if (record.text.length > MAX_TEXT) { skipped++; continue; }
    if (record.kind !== undefined && (typeof record.kind !== "string" || !KINDS.includes(record.kind as MemoryKind))) { skipped++; continue; }
    seen.add(record.id);
    const createdAt = typeof record.createdAt === "string" && !Number.isNaN(Date.parse(record.createdAt))
      ? record.createdAt : new Date().toISOString();
    items.push({ id: record.id, text: record.text, kind: (record.kind as MemoryKind | undefined) ?? "note", createdAt });
  }
  return { items, note: `Импортировано записей: ${items.length}; пропущено: ${skipped}.` };
}