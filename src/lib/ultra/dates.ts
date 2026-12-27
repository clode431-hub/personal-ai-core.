const DAY = 86_400_000;

function parseDate(raw: string): Date | null {
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const date = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const dmy = raw.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (dmy) {
    const date = new Date(Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

function format(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${day}.${month}.${date.getUTCFullYear()}`;
}

export function daysBetween(from: string, to: string): number | null {
  const a = parseDate(from);
  const b = parseDate(to);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / DAY);
}

export function shiftDate(from: string, days: number): string | null {
  const date = parseDate(from);
  if (!date || !Number.isFinite(days)) return null;
  date.setUTCDate(date.getUTCDate() + Math.trunc(days));
  return format(date);
}

export function parseDateRequest(text: string): { kind: "between"; from: string; to: string } | { kind: "shift"; from: string; days: number } | null {
  const between = text.match(/(?:сколько дней|дней между)\s+(\d{1,2}[./]\d{1,2}[./]\d{4}|\d{4}-\d{2}-\d{2})\s+(?:и|\u2014|-|до)\s+(\d{1,2}[./]\d{1,2}[./]\d{4}|\d{4}-\d{2}-\d{2})/i);
  if (between) return { kind: "between", from: between[1], to: between[2] };
  const shift = text.match(/(?:добавь|прибавь|вычти)\s+(-?\d+)\s+дней\s+(?:к|ot|from)\s+(\d{1,2}[./]\d{1,2}[./]\d{4}|\d{4}-\d{2}-\d{2})/i);
  if (shift) {
    const days = Number(shift[1]) * (/^вычти/i.test(text) ? -1 : 1);
    return { kind: "shift", from: shift[2], days };
  }
  return null;
}
