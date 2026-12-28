const LENGTH: Record<string, number> = {
  mm: 0.001,
  мм: 0.001,
  cm: 0.01,
  см: 0.01,
  сантиметр: 0.01,
  сантиметра: 0.01,
  сантиметров: 0.01,
  m: 1,
  м: 1,
  метр: 1,
  метра: 1,
  метров: 1,
  метрах: 1,
  km: 1000,
  км: 1000,
  километр: 1000,
  километра: 1000,
  километров: 1000,
};

const MASS: Record<string, number> = {
  g: 0.001,
  г: 0.001,
  грамм: 0.001,
  грамма: 0.001,
  kg: 1,
  кг: 1,
  килограмм: 1,
  килограмма: 1,
  килограммов: 1,
};

const TIME: Record<string, number> = {
  s: 1,
  сек: 1,
  секунда: 1,
  секунд: 1,
  min: 60,
  мин: 60,
  минута: 60,
  минут: 60,
  h: 3600,
  ч: 3600,
  час: 3600,
  часа: 3600,
  часов: 3600,
};

const TEMP = new Set(["c", "celsius", "цельсий", "цельсия", "f", "fahrenheit", "фаренгейт"]);

function key(unit: string): string {
  return unit.toLowerCase().replace(/ё/g, "е").replace(/\.$/, "");
}

function inTable(unit: string, table: Record<string, number>): number | undefined {
  return table[key(unit)];
}

function format(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 1e6) / 1e6);
}

export function convertUnits(value: number, from: string, to: string): number | null {
  if (!Number.isFinite(value)) return null;
  const a = key(from);
  const b = key(to);
  if (TEMP.has(a) && TEMP.has(b)) {
    const fromC = a.startsWith("f") || a.startsWith("ф") ? (value - 32) * 5 / 9 : value;
    const toValue = b.startsWith("f") || b.startsWith("ф") ? fromC * 9 / 5 + 32 : fromC;
    return toValue;
  }
  for (const table of [LENGTH, MASS, TIME]) {
    const left = inTable(a, table);
    const right = inTable(b, table);
    if (left !== undefined && right !== undefined) return value * left / right;
  }
  return null;
}

export function parseConversion(text: string): { value: number; from: string; to: string } | null {
  const named = text.match(
    /(?:переведи|перевести|convert)\s+(-?\d+(?:[.,]\d+)?)\s*([a-zа-яё.]+)\s+(?:в|to)\s+([a-zа-яё.]+)/i,
  );
  if (named) {
    const value = Number(named[1].replace(",", "."));
    if (!Number.isFinite(value)) return null;
    return { value, from: named[2], to: named[3] };
  }
  const howMany = text.match(
    /сколько\s+([a-zа-яё.]+)\s+в\s+(-?\d+(?:[.,]\d+)?)\s*([a-zа-яё.]+)/i,
  );
  if (!howMany) return null;
  const value = Number(howMany[2].replace(",", "."));
  if (!Number.isFinite(value)) return null;
  return { value, from: howMany[3], to: howMany[1] };
}
