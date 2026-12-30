/** Strict arithmetic parser. No eval, Function constructor, or dynamic execution. */
const MAX_EXPRESSION_LENGTH = 256;
const MAX_NESTING = 32;

class Parser {
  private index = 0;
  private depth = 0;
  private readonly input: string;
  constructor(input: string) { this.input = input; }

  parse(): number {
    const value = this.expression();
    this.skipSpace();
    if (this.index !== this.input.length) throw new Error("Unexpected token");
    return value;
  }

  private expression(): number {
    let value = this.term();
    while (true) {
      this.skipSpace();
      const op = this.input[this.index];
      if (op !== "+" && op !== "-") return value;
      this.index++;
      const rhs = this.term();
      value = op === "+" ? value + rhs : value - rhs;
    }
  }

  private term(): number {
    let value = this.unary();
    while (true) {
      this.skipSpace();
      const op = this.input[this.index];
      if (op !== "*" && op !== "/") return value;
      this.index++;
      const rhs = this.unary();
      if (op === "/" && rhs === 0) throw new Error("Division by zero");
      value = op === "*" ? value * rhs : value / rhs;
    }
  }

  private unary(): number {
    this.skipSpace();
    const op = this.input[this.index];
    if (op === "+" || op === "-") {
      this.index++;
      const value = this.unary();
      return op === "-" ? -value : value;
    }
    return this.primary();
  }

  private primary(): number {
    this.skipSpace();
    if (this.input[this.index] === "(") {
      this.depth++;
      if (this.depth > MAX_NESTING) throw new Error("Nesting limit");
      this.index++;
      const value = this.expression();
      this.skipSpace();
      if (this.input[this.index] !== ")") throw new Error("Missing close parenthesis");
      this.index++;
      this.depth--;
      return value;
    }

    const start = this.index;
    let dotSeen = false;
    while (this.index < this.input.length) {
      const c = this.input[this.index];
      if (c >= "0" && c <= "9") this.index++;
      else if (c === "." && !dotSeen) { dotSeen = true; this.index++; }
      else break;
    }
    if (start === this.index) throw new Error("Expected number");
    const raw = this.input.slice(start, this.index);
    if (raw === ".") throw new Error("Invalid number");
    const value = Number(raw);
    if (!Number.isFinite(value)) throw new Error("Invalid number");
    return value;
  }

  private skipSpace(): void {
    while (this.index < this.input.length && /\s/.test(this.input[this.index])) this.index++;
  }
}

export function calculate(expression: string): number | string {
  if (typeof expression !== "string" || !expression.trim()) return "Пустое выражение";
  if (expression.length > MAX_EXPRESSION_LENGTH) return "Выражение слишком длинное";
  if (!/^[\d\s.+*/()\-]+$/.test(expression)) return "Недопустимые символы";
  try {
    const result = new Parser(expression).parse();
    return Number.isFinite(result) ? result : "Ошибка";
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
  if (!Number.isFinite(value) || !Number.isInteger(decimals)) return NaN;
  const factor = Math.pow(10, Math.max(0, Math.min(12, decimals)));
  return Math.round(value * factor) / factor;
}

export function formatNumber(value: number, locale = "ru-RU"): string {
  return value.toLocaleString(locale);
}

export function parseNumber(text: string): number | null {
  const cleaned = text.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}
