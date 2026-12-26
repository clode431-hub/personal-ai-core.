/** Stub runtime — full logic lives in the local prototype. */

type Memory = { id: string; text: string; kind?: string; createdAt?: string };
type Chat = { id: string; title: string; messages: { id: string; role: string; text: string }[] };

export function solve(_q: string, _memory: Memory[]): {
  text: string;
  via: string;
  neuralUser: boolean;
} {
  return {
    text: "Ядро ещё загружается. Попробуй ещё раз через несколько секунд.",
    via: "библиотека",
    neuralUser: false,
  };
}

export function remember(
  memory: Memory[],
  text: string,
  kind?: string,
): { items: Memory[]; note: string } {
  const item: Memory = {
    id: Math.random().toString(36).slice(2, 10),
    text,
    kind,
    createdAt: new Date().toISOString(),
  };
  return { items: [...memory, item], note: "Записало." };
}

export function searchMessages(
  chats: Chat[],
  seek: string,
): { chatId: string; snippet: string }[] {
  if (!seek.trim()) return [];
  const q = seek.toLowerCase();
  const hits: { chatId: string; snippet: string }[] = [];
  for (const c of chats) {
    for (const m of c.messages) {
      if (m.text.toLowerCase().includes(q)) {
        hits.push({ chatId: c.id, snippet: m.text.slice(0, 80) });
      }
    }
  }
  return hits.slice(0, 12);
}
