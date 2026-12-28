import type { Source } from "./orchestrator.ts";

/**
 * Appends provenance to an answer. The original text is kept in full.
 */
export function withSources(answer: string, sources: Source[]): string {
  if (!sources.length) return answer;
  const lines = sources.slice(0, 4).map((source) => {
    const label = source.kind === "memory" ? "память" : source.kind === "tool" ? "инструмент" : "библиотека";
    const detail = source.text.replace(/\s+/g, " ").slice(0, 160);
    return `— ${label}${source.id ? ` ${source.id}` : ""}: ${detail}`;
  });
  return `${answer}\n\nОткуда:\n${lines.join("\n")}`;
}
