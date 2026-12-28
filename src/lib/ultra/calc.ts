export function percentOf(percent: number, base: number): number | null {
  if (!Number.isFinite(percent) || !Number.isFinite(base)) return null;
  return (percent / 100) * base;
}

export function whatPercent(part: number, whole: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole === 0) return null;
  return (part / whole) * 100;
}

export function average(values: number[]): number | null {
  if (!values.length || values.some((value) => !Number.isFinite(value))) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function textStats(text: string): { chars: number; words: number; lines: number } {
  const trimmed = text.trim();
  return {
    chars: trimmed.length,
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    lines: trimmed ? trimmed.split(/\r?\n/).length : 0,
  };
}

export function parsePercent(text: string): { kind: "of"; percent: number; base: number } | { kind: "ratio"; part: number; whole: number } | null {
  const of = text.match(/(\d+(?:[.,]\d+)?)\s*%\s*(?:от|of)\s+(\d+(?:[.,]\d+)?)/i);
  if (of) return { kind: "of", percent: Number(of[1].replace(",", ".")), base: Number(of[2].replace(",", ".")) };
  const ratio = text.match(/(какой процент|what percent)\s+(\d+(?:[.,]\d+)?)\s+(от|of)\s+(\d+(?:[.,]\d+)?)/i);
  if (ratio) return { kind: "ratio", part: Number(ratio[2].replace(",", ".")), whole: Number(ratio[4].replace(",", ".")) };
  return null;
}

export function parseAverage(text: string): number[] | null {
  const named = text.match(/(?:среднее|average)\s+(.+)/i);
  if (!named) return null;
  const values = named[1].match(/-?\d+(?:[.,]\d+)?/g);
  if (!values || values.length < 2) return null;
  return values.map((value) => Number(value.replace(",", ".")));
}
