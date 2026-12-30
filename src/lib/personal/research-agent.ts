export type ResearchStep = {
  query: string;
  lookFor: string;
};

export type ResearchPlan = {
  question: string;
  steps: ResearchStep[];
  compare: string;
};

export type ResearchSource = {
  title: string;
  url: string;
  snippet: string;
};

export type ResearchEvidence = {
  sources: ResearchSource[];
  corroborated: ResearchSource[];
  singleSource: ResearchSource[];
  rejected: string[];
};

const MAX_QUESTION_LENGTH = 240;
const MAX_SOURCES = 12;

export function wantsResearch(text: string): boolean {
  return /(?:исследуй|разберись|сравни|проверь факты|проведи анализ|источники по|documentation for|research|найди в интернете|поищи в интернете|найди информацию|проверь актуальность|последние новости|свежие новости|сделай прогноз|спрогнозируй|прогнозирован|рыночный анализ|анализ рынка|проанализируй рынок|обзор рынка)/i.test(text);
}

function cleanQuestion(text: string): string {
  return text
    .replace(/^(?:исследуй|разберись|проведи\s+исследование|проведи\s+анализ)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_QUESTION_LENGTH);
}

export function planResearch(text: string): ResearchPlan {
  const question = cleanQuestion(text);
  return {
    question,
    steps: [
      { query: question, lookFor: "первичные источники, официальная документация и прямые заявления" },
      { query: `${question} спецификация документация данные`, lookFor: "точные значения, версии, методика и ограничения" },
      { query: `${question} независимый анализ проблемы противоречия`, lookFor: "независимое подтверждение, критика и несовпадающие сведения" },
      { query: `${question} дата обновления актуальность`, lookFor: "дата публикации, дата обновления и применимость к текущей версии" },
    ],
    compare: "Разделить первичные и вторичные источники. Подтверждённым считать только то, что прямо поддерживается источниками; независимое подтверждение отмечать отдельно. Противоречия и пробелы не скрывать.",
  };
}

function normalizedUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();
    return url.toString();
  } catch {
    return null;
  }
}

function normalizedText(text: string): string {
  return text.toLowerCase().replace(/ё/g, "е").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Deduplicates search hits by canonical URL and rejects unsafe/non-web URLs. */
export function prepareResearchSources(input: readonly ResearchSource[]): ResearchEvidence {
  const sources: ResearchSource[] = [];
  const rejected: string[] = [];
  const seen = new Set<string>();

  for (const item of input) {
    if (sources.length >= MAX_SOURCES) break;
    const url = normalizedUrl(item.url);
    const title = typeof item.title === "string" ? item.title.trim().slice(0, 180) : "";
    const snippet = typeof item.snippet === "string" ? item.snippet.trim().slice(0, 2_000) : "";
    if (!url || !title) {
      rejected.push(item.url || "(пустой URL)");
      continue;
    }
    if (seen.has(url)) continue;
    seen.add(url);
    sources.push({ title, url, snippet });
  }

  // This is a conservative overlap signal, not semantic fact verification.
  const sourceTokens = sources.map((source) => new Set(
    normalizedText(source.snippet).split(" ").filter((token) => token.length >= 5),
  ));
  const corroborated: ResearchSource[] = [];
  const singleSource: ResearchSource[] = [];
  sources.forEach((source, index) => {
    const tokens = sourceTokens[index];
    const overlaps = sourceTokens.filter((other, otherIndex) =>
      otherIndex !== index &&
      tokens.size > 0 &&
      other.size > 0 &&
      new URL(sources[otherIndex].url).hostname !== new URL(source.url).hostname &&
      [...tokens].filter((token) => other.has(token)).length >= 3,
    ).length;
    (overlaps > 0 ? corroborated : singleSource).push(source);
  });

  return { sources, corroborated, singleSource, rejected };
}

export function formatResearch(plan: ResearchPlan): string {
  const steps = plan.steps
    .map((step, index) => `${index + 1}. Искать: ${step.query}\n   Проверять: ${step.lookFor}`)
    .join("\n");
  return `Вопрос: ${plan.question}\n\n${steps}\n\nСверка: ${plan.compare}\n\nПоисковые запросы подготовлены. Страницы и факты не считаются проверенными, пока исследовательский runtime не получил и не обработал содержимое источников.`;
}

export function formatResearchEvidence(evidence: ResearchEvidence): string {
  if (!evidence.sources.length) return "Подходящих источников не получено.";
  const render = (source: ResearchSource) => `- ${source.title}\n  ${source.url}\n  ${source.snippet}`;
  return [
    "Источники:",
    ...evidence.sources.map(render),
    "",
    `Есть текстовое пересечение с другими источниками: ${evidence.corroborated.length}.`,
    `Поддержка только одним источником: ${evidence.singleSource.length}.`,
    evidence.rejected.length ? `Отклонены некорректные записи: ${evidence.rejected.length}.` : "",
    "Важно: лексическое пересечение не доказывает истинность и независимость источников.",
  ].filter(Boolean).join("\n");
}
