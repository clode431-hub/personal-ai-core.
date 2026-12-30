/**
 * Local search fallback for Personal AI Core.
 * Provides search results without external services when possible.
 */

export type SearchResult = {
  title: string;
  url: string;
  snippet: string;
};

const LOCAL_KNOWLEDGE: Record<string, SearchResult[]> = {
  "ai": [
    { title: "Artificial Intelligence", url: "https://en.wikipedia.org/wiki/Artificial_intelligence", snippet: "AI is intelligence demonstrated by machines." },
  ],
  "python": [
    { title: "Python Programming", url: "https://www.python.org", snippet: "Python is a high-level programming language." },
  ],
  "javascript": [
    { title: "JavaScript", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript", snippet: "JavaScript is a programming language for the web." },
  ],
};

export function searchLocal(query: string): SearchResult[] {
  const lower = query.toLowerCase();
  for (const [key, results] of Object.entries(LOCAL_KNOWLEDGE)) {
    if (lower.includes(key)) {
      return results;
    }
  }
  return [];
}

export function formatSearchResults(results: SearchResult[]): string {
  if (results.length === 0) {
    return "Результаты не найдены в локальной базе. Для поиска в интернете требуется SEARCH_URL.";
  }
  return results.map(r => `**${r.title}**\n${r.snippet}\n${r.url}`).join("\n\n");
}
