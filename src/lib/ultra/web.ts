export type SearchHit = { title: string; url: string; snippet: string };

export function wantsSearch(text: string): boolean {
  return /(?:найди в интернете|поищи в сети|загугли|search the web|актуальн(?:ая|ые|ое) информац)/i.test(text);
}

export function searchQuery(text: string): string {
  return text
    .replace(/(?:найди в интернете|поищи в сети|загугли|search the web)/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

export function formatHits(hits: SearchHit[]): string {
  if (!hits.length) return "В сети ничего не нашлось.";
  return hits
    .slice(0, 5)
    .map((hit, index) => `${index + 1}. ${hit.title}\n${hit.url}\n${hit.snippet}`)
    .join("\n\n");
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
    if (!/^https?:\/\//i.test(url)) return [];
    return [{
      title: title.slice(0, 180),
      url: url.slice(0, 400),
      snippet: typeof snippet === "string" ? snippet.slice(0, 400) : "",
    }];
  });
}

/**
 * Blocks an operating system or a silicon chip. Apps and games stay allowed.
 */
export function outOfScope(text: string): string | null {
  if (/(игр|приложен|app\b)/i.test(text)) return null;
  if (/windows\s*10|систему windows|android.{0,12}(процессор|чип)|snapdragon|\bsoc\b/i.test(text) && /(создай|напиши|собери|build|create)/i.test(text)) {
    return [
      "Это не собрать в чате.",
      "Windows — закрытая система, её не написать здесь.",
      "Процессор — кремний чип. Его делают на фабрике, не в модели.",
      "Приложение и игру собрать могу. Скажи, для какой платформы.",
    ].join(" ");
  }
  return null;
}
