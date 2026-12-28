/**
 * Small deterministic arithmetic parser.
 *
 * Deliberately avoids eval/Function: user text is parsed as numbers and operators,
 * never executed as JavaScript. Supported operators: + - * / %, parentheses,
 * unary +/-. Decimal comma is normalized by the caller.
 */
export function evaluateArithmeticExpression(source: string): number | null {
  const expression = source.trim();
  if (!expression || expression.length > 160) return null;

  const tokens: string[] = [];
  const tokenPattern = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([()+\-*/%]))/y;
  let offset = 0;

  while (offset < expression.length) {
    tokenPattern.lastIndex = offset;
    const match = tokenPattern.exec(expression);
    if (!match) return null;
    tokens.push(match[1] ?? match[2]);
    offset = tokenPattern.lastIndex;
    if (tokens.length > 128) return null;
  }

  let index = 0;
  let depth = 0;

  const primary = (): number => {
    const token = tokens[index++];
    if (token === "(") {
      depth += 1;
      if (depth > 32) throw new Error("Expression nesting is too deep");
      const value = sum();
      if (tokens[index++] !== ")") throw new Error("Missing closing parenthesis");
      depth -= 1;
      return value;
    }
    if (token === "+") return primary();
    if (token === "-") return -primary();
    if (token === undefined || !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(token)) {
      throw new Error("Expected number");
    }
    return Number(token);
  };

  const product = (): number => {
    let value = primary();
    while (["*", "/", "%"].includes(tokens[index] ?? "")) {
      const operator = tokens[index++];
      const right = primary();
      if ((operator === "/" || operator === "%") && right === 0) {
        throw new Error("Division by zero");
      }
      value =
        operator === "*"
          ? value * right
          : operator === "/"
            ? value / right
            : value % right;
    }
    return value;
  };

  const sum = (): number => {
    let value = product();
    while (tokens[index] === "+" || tokens[index] === "-") {
      const operator = tokens[index++];
      const right = product();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  };

  try {
    const result = sum();
    return index === tokens.length && Number.isFinite(result) ? result : null;
  } catch {
    return null;
  }
}
