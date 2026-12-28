import { CARDS, type Card } from "./cards.ts";
import { evaluateArithmeticExpression } from "./safe-math.ts";

export type MemoryKind = "fact" | "preference" | "project" | "note";

export type Memory = {
  id: string;
  text: string;
  kind?: MemoryKind;
  createdAt?: string;
};

export type Plan =
  | { kind: "final"; text: string; via: "библиотека" | "память" | "инструмент" }
  | { kind: "neural"; fallback: string; context?: string };

const STOP = new Set(
  "и в на как что это ты я а но или the a to of write напиши сделай функцию function мне для про из с по не да нет ты ли".split(
    " ",
  ),
);

function fold(s: string): string {
  return s.toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}

function tokens(s: string): string[] {
  return fold(s)
    .replace(/[^a-zа-я0-9+#.\s-]/gi, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

function wantedLang(q: string): string | null {
  const s = fold(q);
  if (/python|питон|пайтон/.test(s)) return "py";
  if (/javascript|\bjs\b|typescript|тайпскрипт/.test(s)) return "js";
  if (/\bhtml\b|страниц|лендинг|одностранич/.test(s)) return "html";
  if (/\bcss\b|стили|отцентр/.test(s)) return "css";
  if (/\bsql\b|join|select /.test(s)) return "sql";
  return null;
}

function scoreCard(query: string, card: Card): number {
  const qTokens = tokens(query);
  const qn = fold(query);
  if (!qTokens.length && qn.length < 2) return 0;
  let s = 0;
  for (const prompt of card.prompts) {
    const p = fold(prompt);
    if (qn === p) s += 8;
    else if (qn.includes(p) || p.includes(qn)) s += 4;
    const pt = tokens(prompt);
    if (!pt.length) continue;
    const hit = pt.filter((t) => qTokens.includes(t)).length;
    if (hit / pt.length >= 0.66) s += 1.6 * hit;
  }
  const hay = new Set(tokens(`${card.title} ${card.tags.join(" ")} ${card.prompts.join(" ")}`));
  for (const t of qTokens) {
    if (hay.has(t)) s += 1.1;
    else {
      for (const h of hay) {
        if (h.length > 3 && (h.startsWith(t) || t.startsWith(h))) {
          s += 0.45;
          break;
        }
      }
    }
  }
  return s / Math.sqrt(Math.max(1, qTokens.length));
}

export type MemoryHit = { memory: Memory; score: number };

/**
 * Lightweight BM25-style retrieval for personal notes. It ranks relevant
 * records instead of returning the first substring match; it does not invent
 * facts or modify stored memory.
 */
export function retrieveMemories(query: string, memory: Memory[], limit = 4): MemoryHit[] {
  const queryTerms = [...new Set(tokens(query))];
  if (!queryTerms.length || !Array.isArray(memory) || !memory.length) return [];
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 10) {
    throw new Error("Лимит поиска памяти должен быть от 1 до 10");
  }

  const source = memory.slice(-5_000).filter(
    (item): item is Memory => Boolean(item && typeof item.id === "string" && typeof item.text === "string"),
  );
  if (!source.length) return [];

  const documents = source.map((item) => {
    const terms = tokens(item.text);
    const frequencies = new Map<string, number>();
    for (const term of terms) frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
    return { memory: item, terms, frequencies, normalized: fold(item.text) };
  });
  const documentFrequency = new Map<string, number>();
  for (const doc of documents) {
    for (const term of doc.frequencies.keys()) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }

  const averageLength = documents.reduce((sum, doc) => sum + doc.terms.length, 0) / documents.length || 1;
  const normalizedQuery = fold(query);
  const ranked: MemoryHit[] = [];

  for (const doc of documents) {
    if (!doc.terms.length) continue;
    const length = doc.terms.length;
    let score = 0;
    for (const term of queryTerms) {
      const frequency = doc.frequencies.get(term) ?? 0;
      if (!frequency) continue;
      const count = documentFrequency.get(term) ?? 0;
      const inverseFrequency = Math.log(1 + (documents.length - count + 0.5) / (count + 0.5));
      const denominator = frequency + 1.2 * (0.25 + 0.75 * length / averageLength);
      score += inverseFrequency * (frequency * 2.2) / denominator;
    }
    if (normalizedQuery.length > 3 && doc.normalized.includes(normalizedQuery)) score += 1.5;
    if (doc.memory.kind === "fact" || doc.memory.kind === "preference") score *= 1.05;
    if (score > 0) ranked.push({ memory: doc.memory, score });
  }

  return ranked.sort((a, b) => b.score - a.score).slice(0, limit);
}

function formatNum(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 1e6) / 1e6);
}

function tryMath(q: string): string | null {
  const named = q.match(/(?:посчитай|вычисли|сколько будет|calculate)\s+(.+)/i);
  let expr = named ? named[1] : "";
  if (!expr && /^[\d\s.+*/()%,×÷-]+$/.test(q.trim())) expr = q.trim();
  if (!expr) return null;
  expr = expr
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/,/g, ".")
    .replace(/[?!=].*$/, "")
    .trim();
  if (expr.length > 160) return null;
  const value = evaluateArithmeticExpression(expr);
  return value === null ? null : `Получается ${formatNum(value)}.`;
}

function tryWhen(q: string): string | null {
  if (!/который час|сколько времени|какая сегодня|какое сегодня|какая дата|what time|today'?s date/i.test(q)) {
    return null;
  }
  const formatted = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
  return `Сейчас ${formatted}.`;
}

function tryPassword(q: string): string | null {
  if (!/парол|password/i.test(q)) return null;
  const alphabet = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  let password = "";
  for (const b of bytes) password += alphabet[b % alphabet.length];
  return `Собрала локально, никуда не отправляла:\n\n\`${password}\`\n\nВ нём нет похожих символов вроде 0 и O. Если нужно другое число знаков — скажи.`;
}

function explainCode(q: string): string | null {
  const fence = q.match(/```[a-zA-Z]*\n([\s\S]*?)```/);
  if (!fence) return null;
  if (!/объясн|что делает|разбер|review|проверь|зачем/i.test(q) && q.replace(fence[0], "").trim().length > 80) {
    return null;
  }
  const src = fence[1];
  const fns = new Set<string>();
  for (const m of src.matchAll(/function\s+([A-Za-z_$][\w$]*)/g)) fns.add(m[1]);
  for (const m of src.matchAll(/(?:const|let|def)\s+([A-Za-z_$][\w$]*)\s*(?:=|\()/g)) fns.add(m[1]);
  const loops = (src.match(/\b(for|while)\b/g) || []).length;
  const conds = (src.match(/\b(if|elif|else)\b/g) || []).length;
  const lines = src.split("\n").filter((l) => l.trim()).length;
  const names = [...fns].slice(0, 8);
  const bits = [
    `В этом фрагменте ${lines} непустых строк.`,
    names.length ? `Имена, которые держат логику: ${names.join(", ")}.` : "Отдельных имён функций я не вижу — код линейный.",
    loops ? `Циклов: ${loops}.` : "Циклов нет.",
    conds ? `Развилок: ${conds}.` : "Развилок нет.",
  ];
  if (/catch|try/.test(src)) bits.push("Есть обработка ошибки — это правильно, если она не глотает причину молча.");
  if (/eval\(/.test(src)) bits.push("`eval` исполняет строку как код. Оставляй его только на том, что собрал ты сам.");
  bits.push("Если скажешь, какой вход даёт не тот выход, сузим до одной строки.");
  return bits.join(" ");
}

function taskLike(q: string): boolean {
  return /напиши|сделай|помоги|помочь|продолжи|разработ|создай|код|функц|калькулятор|заметк|html|python|исправ|реализ|create|write|build|скрипт|программ|калькулятор|заметк|sql|css/i.test(
    q,
  );
}

const HONEST =
  "Этого ещё нет в моей библиотеке. Скажи язык, вход и что должно получиться — или запиши знание на вкладке «Память», и я буду на него опираться. Чужую модель я за ответом не пошлю.";

const MAX_CONTEXT = 8_000;
const MAX_LIST = 40;

function memoryContext(bestMem: number, relevantMemory: string[]): string | undefined {
  if (bestMem < 0.5 || !relevantMemory.length) return undefined;
  return relevantMemory.join("\n").slice(0, MAX_CONTEXT);
}

function memoryAnswer(lines: string[], intro: string, total?: number): string {
  const shown = lines.slice(0, MAX_LIST);
  const body = shown.map((item) => `— ${item.slice(0, 2_000)}`).join("\n");
  const hidden = (total ?? lines.length) - shown.length;
  const tail = hidden > 0 ? `\n\nЕщё ${hidden} записей не показал. Уточни запрос.` : "";
  return `${intro}\n\n${body}${tail}`.slice(0, MAX_CONTEXT);
}

export function planReply(raw: string, memory: Memory[]): Plan {
  const q = raw.trim();
  if (!q) return { kind: "final", text: "Я слушаю.", via: "инструмент" };

  const math = tryMath(q);
  if (math) return { kind: "final", text: math, via: "инструмент" };
  const when = tryWhen(q);
  if (when) return { kind: "final", text: when, via: "инструмент" };
  const password = tryPassword(q);
  if (password) return { kind: "final", text: password, via: "инструмент" };
  const explained = explainCode(q);
  if (explained) return { kind: "final", text: explained, via: "инструмент" };

  if (/что ты (помнишь|знаешь обо мне)|покажи память|what do you remember/i.test(q)) {
    if (!memory.length) {
      return {
        kind: "final",
        text: "Память пуста. Открой вкладку «Память» и запиши факт своими словами.",
        via: "память",
      };
    }
    return {
      kind: "final",
      text: memoryAnswer(memory.map((item) => item.text), "Вот что лежит в твоей памяти:", memory.length),
      via: "память",
    };
  }

  const memoryHits = retrieveMemories(q, memory, 4);
  const bestMem = memoryHits[0]?.score ?? 0;
  const relevantMemory = memoryHits
    .filter((hit) => hit.score >= bestMem * 0.65)
    .map((hit) => hit.memory.text);

  const lang = wantedLang(q);
  let best = 0;
  let bestCard: Card | null = null;
  for (const card of CARDS) {
    if (lang && card.lang !== "any" && card.lang !== lang) continue;
    const s = scoreCard(q, card);
    if (s > best) {
      best = s;
      bestCard = card;
    }
  }

  if (
    bestMem >= 0.18 &&
    !taskLike(q) &&
    (bestMem >= best || memoryHits[0]?.memory.kind === "fact" || memoryHits[0]?.memory.kind === "preference")
  ) {
    return { kind: "final", text: memoryAnswer(relevantMemory, "Из твоей памяти:"), via: "память" };
  }
  if (bestCard && best >= 1.85 && !taskLike(q)) {
    return { kind: "final", text: bestCard.body.trim(), via: "библиотека" };
  }
  const context = memoryContext(bestMem, relevantMemory);
  return {
    kind: "neural",
    fallback: HONEST,
    ...(context ? { context } : {}),
  };
}

export type NeuralStructuralResult = { ok: true } | { ok: false; reason: "empty" | "control_chars" | "unclosed_code_fence" | "malformed_json" | "low_letter_ratio" | "triple_repeat" };

/**
 * Structural integrity check for generated output.
 * ULTRA additionally applies token logprob checks in neuralOk().
 * The gateway has no per-token logprobs, so it intentionally uses only this
 * deterministic structural check. Do not copy ULTRA's confidence gate here.
 */
export function neuralOkStructural(text: string): NeuralStructuralResult {
  if (typeof text !== "string" || text.trim().length < 2) {
    return { ok: false, reason: "empty" };
  }

  const clean = text.trim();
  // eslint-disable-next-line no-control-regex -- reject non-printing control characters in generated output.
  if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(clean)) {
    return { ok: false, reason: "control_chars" };
  }

  const fence = "```";
  if ((clean.split(fence).length - 1) % 2 !== 0) {
    return { ok: false, reason: "unclosed_code_fence" };
  }

  const looksJson =
    (clean.startsWith("{") && clean.endsWith("}")) ||
    (clean.startsWith("[") && clean.endsWith("]"));
  if (looksJson) {
    try {
      JSON.parse(clean);
      return { ok: true };
    } catch {
      return { ok: false, reason: "malformed_json" };
    }
  }

  // Code blocks are not prose; whitespace and indentation do not lower prose quality.
  const prose = clean.replace(/```[\s\S]*?```/g, "");
  const nonWhitespace = prose.replace(/\s/g, "");
  const letters = (nonWhitespace.match(/\p{L}/gu) || []).length;
  const numeric = (nonWhitespace.match(/\p{N}/gu) || []).length;

  if (letters === 0 && numeric > 0) return { ok: true };
  if (nonWhitespace.length > 20 && letters < nonWhitespace.length * 0.4) {
    return { ok: false, reason: "low_letter_ratio" };
  }

  const counts = new Map<string, number>();
  for (const line of clean.split(/\r?\n/).map((value) => value.trim()).filter(Boolean)) {
    const key = line.toLowerCase().replace(/\s+/g, " ");
    const count = (counts.get(key) ?? 0) + 1;
    if (count >= 3) return { ok: false, reason: "triple_repeat" };
    counts.set(key, count);
  }
  return { ok: true };
}

export function neuralOk(text: string, meanLogprob: number): boolean {
  if (!Number.isFinite(meanLogprob) || !neuralOkStructural(text).ok) return false;
  const clean = text.trim();
  // ULTRA has token-level confidence; the gateway does not. This is intentionally
  // stricter than the gateway's structural-only validation.
  if (meanLogprob < -4.2 && clean.length < 12) return false;
  return true;
}
