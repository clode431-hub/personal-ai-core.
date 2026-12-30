/**
 * Math utilities for Personal AI Core.
 * Provides calculation and mathematical operations.
 */

export function calculate(expression: string): number | string {
  try {
    const sanitized = expression.replace(/[^0-9+\-*/().\s]/g, "");
    if (!sanitized.trim()) return "Пустое выражение";
    const result = Function('"use strict"; return (' + sanitized + ')')();
    return typeof result === "number" && isFinite(result) ? result : "Ошибка";
  } catch {
    return "Неверное выражение";
  }
}

export function percentage(value: number, total: number): number {
  return total === 0 ? 0 : (value / total) * 100;
}

export function average(numbers: number[]): number {
  return numbers.length === 0 ? 0 : numbers.reduce((a, b) => a + b, 0) / numbers.length;
}

export function round(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function formatNumber(value: number, locale = "ru-RU"): string {
  return value.toLocaleString(locale);
}

export function parseNumber(text: string): number | null {
  const cleaned = text.replace(/\s/g, "").replace(",", ".");
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}
