/**
 * Math utilities for Personal AI Core.
 * Provides calculation and mathematical operations.
 */


const MAX_EXPR_LENGTH = 1000;
const MAX_DEPTH = 50;

function validateExpression(expr: string): string | null {
  if (expr.length > MAX_EXPR_LENGTH) return "Выражение слишком длинное";
  
  let depth = 0;
  let maxDepth = 0;
  for (const c of expr) {
    if (c === "(") { depth++; maxDepth = Math.max(maxDepth, depth); }
    if (c === ")") depth--;
    if (depth < 0) return "Несогласованные скобки";
  }
  if (depth !== 0) return "Несогласованные скобки";
  if (maxDepth > MAX_DEPTH) return "Слишком глубокая вложенность";
  
  if (/[+\-*/]{2,}/.test(expr.replace(/\(-/g, "(0-"))) return "Некорректные операторы";
  if (/\d\(/.test(expr)) return "Отсутствует оператор";
  
  return null;
}

export function calculate(expression: string): number | string {
  const sanitized = expression.replace(/\s/g, "");
  if (!sanitized) return "Пустое выражение";
  if (!/^[0-9+\-*/().]+$/.test(sanitized)) return "Недопустимые символы";
  
  const validationError = validateExpression(sanitized);
  if (validationError) return validationError;
  
  try {
    const tokens = tokenize(sanitized);
    const result = evaluate(tokens);
    return isFinite(result) ? result : "Ошибка";
  } catch {
    return "Неверное выражение";
  }
}

function tokenize(expr: string): (number | string)[] {
  const tokens: (number | string)[] = [];
  let num = "";
  for (const c of expr) {
    if ("0123456789.".includes(c)) {
      num += c;
    } else {
      if (num) { tokens.push(parseFloat(num)); num = ""; }
      if ("+-*/()".includes(c)) tokens.push(c);
    }
  }
  if (num) tokens.push(parseFloat(num));
  return tokens;
}

function evaluate(tokens: (number | string)[]): number {
  const output: number[] = [];
  const ops: string[] = [];
  const prec: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2 };
  
  for (const t of tokens) {
    if (typeof t === "number") {
      output.push(t);
    } else if (t === "(") {
      ops.push(t);
    } else if (t === ")") {
      while (ops.length && ops[ops.length - 1] !== "(") {
        applyOp(output, ops.pop()!);
      }
      ops.pop();
    } else {
      while (ops.length && ops[ops.length - 1] !== "(" && prec[ops[ops.length - 1]] >= prec[t]) {
        applyOp(output, ops.pop()!);
      }
      ops.push(t);
    }
  }
  while (ops.length) applyOp(output, ops.pop()!);
  return output[0] ?? 0;
}

function applyOp(stack: number[], op: string): void {
  const b = stack.pop() ?? 0;
  const a = stack.pop() ?? 0;
  if (op === "+") stack.push(a + b);
  else if (op === "-") stack.push(a - b);
  else if (op === "*") stack.push(a * b);
  else if (op === "/") stack.push(b !== 0 ? a / b : NaN);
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
