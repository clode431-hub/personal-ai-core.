import { parseAverage, parsePercent } from "../ultra/calc.ts";
import { parseDateRequest } from "../ultra/dates.ts";
import { parseConversion } from "../ultra/units.ts";
import { runToolWithPolicy } from "./tool-policy.ts";
import type { Memory } from "../ultra/mind.ts";

export type ChainHit = { text: string; tool: string };

function windows(text: string): string[] {
  const cuts = text.split(/\s*(?:;|\n|а также|plus)\s+/i);
  return cuts.flatMap((cut) => {
    const split = cut.match(/^(.*?(?:дней между|сколько дней).*?)\s+и\s+(\d+\s*%.*)$/i);
    if (split) return [split[1], split[2]];
    const dated = cut.match(/.*?(?:дней между|сколько дней)[^.?!]*/i);
    if (!dated) return [cut];
    const rest = cut.slice(dated[0].length).replace(/^\s*(?:и|and)\s+/i, "");
    return rest ? [dated[0], rest] : [cut];
  });
}

/**
 * Runs every countable part of one question. Date phrases keep their и.
 */
export function chainCountable(question: string, memory: Memory[], now?: Date): ChainHit[] {
  const hits: ChainHit[] = [];
  const ctx = { memory, now };
  for (const part of windows(question)) {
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
