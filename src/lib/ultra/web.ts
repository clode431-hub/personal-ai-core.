export type SearchHit = { title: string; url: string; snippet: string };

const SEARCH_INTENT = /(?:найди(?:\s+мне)?(?:\s+(?:в\s+интернете|в\s+сети|информацию|сведения|источники))?|поищи(?:\s+(?:в\s+интернете|в\s+сети|информацию))?|загугли|поиск(?:\s+в\s+интернете)?|что\s+сейчас\s+происходит|последние\s+новости|свежие\s+новости|проверь\s+актуальность|актуальн(?:ая|ые|ое)\s+информац|исследуй|проведи\s+исследование|разберись\s+по\s+источникам|сравни\s+по\s+данным|search\s+the\s+web|look\s+up\s+online|latest\s+news|research\s+online)/i;

export function wantsSearch(text: string): boolean {
  return SEARCH_INTENT.test(text);
}

export function searchQuery(text: string): string {
  return text
    .replace(/(?:найди(?:\s+мне)?(?:\s+(?:в\s+интернете|в\s+сети|информацию|сведения|источники))?|поищи(?:\s+(?:в\s+интернете|в\s+сети|информацию))?|загугли|поиск(?:\s+в\s+интернете)?|что\s+сейчас\s+происходит|последние\s+новости|свежие\s+новости|проверь\s+актуальность|актуальн(?:ая|ые|ое)\s+информац|исследуй|проведи\s+исследование|разберись\s+по\s+источникам|сравни\s+по\s+данным|search\s+the\s+web|look\s+up\s+online|latest\s+news|research\s+online)/gi, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s:,-]+|[\s?!.]+$/g, "")
    .trim()
    .slice(0, 240);
}

export function formatHits(hits: SearchHit[]): string {
  if (!hits.length) return "В сети ничего не нашлось.";
  return hits.slice(0, 8).map((hit, index) =>
    String(index + 1) + ". " + hit.title + "\n" + hit.url + "\n" + hit.snippet
  ).join("\n\n");
}

export function parseSearchPayload(payload: unknown): SearchHit[] {
  if (!payload || typeof payload !== "object") return [];
  const raw = (payload as { results?: unknown }).results;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const title = (item as { title?: unknown }).title;
    const url = (item as { url?: unknown }).url;
    const snippet = (item as { snippet?: unknown }).snippet;
    if (typeof title !== "string" || typeof url !== "string") return [];
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) return [];
      return [{ title: title.slice(0, 180), url: parsed.toString().slice(0, 400), snippet: typeof snippet === "string" ? snippet.slice(0, 400) : "" }];
    } catch {
      return [];
    }
  });
}

export function outOfScope(_text: string): string | null {
  return null;
}
