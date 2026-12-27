import { parseAverage, parsePercent } from "../ultra/calc.ts";
import { parseDateRequest } from "../ultra/dates.ts";
import { parseConversion } from "../ultra/units.ts";
import { runToolWithPolicy } from "./tool-policy.ts";
import type { Memory } from "../ultra/mind.ts";

export type ChainHit = { text: string; tool: string };

/**
 * Runs every countable part of one question. The original question is kept;
 * this only adds exact answers the tools can compute.
 */
export function chainCountable(question: string, memory: Memory[], now?: Date): ChainHit[] {
  const hits: ChainHit[] = [];
  const ctx = { memory, now };
  const parts = question.split(/\s*(?:\u0438|\u0430 также|plus|and)\s+/i);
  for (const part of parts) {
    const date = parseDateRequest(part);
    if (date) {
      const result = runToolWithPolicy("dates", date, ctx);
      if (result.ok) hits.push({ text: result.text, tool: "dates" });
      continue;
    }
    const percent = parsePercent(part);
    if (percent) {
      const result = runToolWithPolicy("calc", percent, ctx);
      if (result.ok) hits.push({ text: result.text, tool: "calc" });
      continue;
    }
    const values = parseAverage(part);
    if (values) {
      const result = runToolWithPolicy("calc", { kind: "average", values }, ctx);
      if (result.ok) hits.push({ text: result.text, tool: "calc" });
      continue;
    }
    const conversion = parseConversion(part);
    if (conversion) {
      const result = runToolWithPolicy("units", conversion, ctx);
      if (result.ok) hits.push({ text: result.text, tool: "units" });
    }
  }
  return hits.length > 1 ? hits : [];
}

export function formatChain(hits: ChainHit[]): string {
  return hits.map((hit, index) => `${index + 1}. ${hit.text}`).join("\n");
}
