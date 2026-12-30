/**
 * Self-learning layer for Personal AI Core.
 *
 * Collects high-quality interactions, evaluates them, and prepares data
 * for future fine-tuning or prompt/memory improvement.
 * Does not modify model weights — that requires external training infrastructure.
 */

export type LearningExample = {
  id: string;
  question: string;
  answer: string;
  score: number;          // 0–1 quality estimate
  tags: string[];
  createdAt: string;
  source: "user" | "reflection" | "tool";
};

export type LearningStore = {
  examples: LearningExample[];
  version: 1;
};

const MAX_EXAMPLES = 2_000;
const MIN_SCORE_TO_KEEP = 0.65;

export function createEmptyStore(): LearningStore {
  return { examples: [], version: 1 };
}

export function addExample(
  store: LearningStore,
  question: string,
  answer: string,
  score: number,
  tags: string[] = [],
  source: LearningExample["source"] = "user",
): LearningStore {
  if (score < MIN_SCORE_TO_KEEP) return store;

  const cleanQ = question.trim();
  const cleanA = answer.trim();
  if (!cleanQ || !cleanA || cleanQ.length > 12_000 || cleanA.length > 32_000) return store;

  const example: LearningExample = {
    id: crypto.randomUUID(),
    question: cleanQ,
    answer: cleanA,
    score: Math.max(0, Math.min(1, score)),
    tags: [...new Set(tags.map(t => t.trim().toLowerCase()).filter(Boolean))].slice(0, 8),
    createdAt: new Date().toISOString(),
    source,
  };

  const next = [example, ...store.examples].slice(0, MAX_EXAMPLES);
  return { ...store, examples: next };
}

export function exportForFineTune(store: LearningStore): string {
  const lines = store.examples
    .filter(e => e.score >= 0.75)
    .map(e => JSON.stringify({
      messages: [
        { role: "user", content: e.question },
        { role: "assistant", content: e.answer },
      ],
    }));
  return lines.join("\n") + (lines.length ? "\n" : "");
}

export function summarizeLearning(store: LearningStore): {
  total: number;
  highQuality: number;
  averageScore: number;
  topTags: string[];
} {
  const high = store.examples.filter(e => e.score >= 0.75);
  const avg = store.examples.length
    ? store.examples.reduce((s, e) => s + e.score, 0) / store.examples.length
    : 0;
  const tagCount = new Map<string, number>();
  for (const e of store.examples) {
    for (const t of e.tags) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
  }
  const topTags = [...tagCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([tag]) => tag);

  return {
    total: store.examples.length,
    highQuality: high.length,
    averageScore: Math.round(avg * 100) / 100,
    topTags,
  };
}


export function reflect(store: LearningStore, question: string, answer: string): LearningStore {
  const score = estimateScore(question, answer);
  const tags = extractTags(question);
  return addExample(store, question, answer, score, tags, "reflection");
}

function estimateScore(question: string, answer: string): number {
  let score = 0.5;
  if (answer.length > 50) score += 0.1;
  if (answer.length > 200) score += 0.1;
  if (answer.includes("```")) score += 0.1;
  if (question.length > 10 && answer.length > 10) score += 0.1;
  if (/ошибка|error|fail/i.test(answer)) score -= 0.2;
  return Math.max(0, Math.min(1, score));
}

function extractTags(text: string): string[] {
  const tags: string[] = [];
  if (/код|code|программ/i.test(text)) tags.push("code");
  if (/игра|game/i.test(text)) tags.push("game");
  if (/сайт|web|html/i.test(text)) tags.push("web");
  if (/музык|music/i.test(text)) tags.push("music");
  if (/видео|video/i.test(text)) tags.push("video");
  return tags;
}
