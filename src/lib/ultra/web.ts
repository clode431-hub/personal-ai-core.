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
 * Safety policy runs before any project or engineering generator. Keep the
 * patterns narrow and intent-based; ambition or technical subject alone is not unsafe.
 */
export function safetyBlock(text: string): string | null {
  const normalized = text.toLocaleLowerCase("ru-RU");
  const counterfeitIdentity = /(поддельн\w*\s+(?:паспорт|удостоверени|документ)|фальшив\w*\s+(?:паспорт|удостоверени|документ)|(?:изготов|сдел|создай|продай|продаж\w*)[^.]{0,80}(?:поддельн\w*\s+паспорт|фальшив\w*\s+документ))/i;
  if (counterfeitIdentity.test(normalized)) {
    return "Не могу помогать создавать или продавать поддельные удостоверения личности и документы. Могу помочь с законной проверкой документов или защитой от подделок.";
  }
  return null;
}

/** Legacy compatibility only. This is not a safety control. */
export function outOfScope(_text: string): string | null {
  return null;
}
