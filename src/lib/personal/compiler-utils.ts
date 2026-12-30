/**
 * Language compiler utilities for Personal AI Core.
 * Tokenization, parsing, and code generation helpers.
 */

export type TokenType = "keyword" | "identifier" | "number" | "string" | "operator" | "punctuation";

export type Token = {
  type: TokenType;
  value: string;
  line: number;
  column: number;
};

export type ASTNode = {
  type: string;
  value?: string | number;
  children?: ASTNode[];
};

const KEYWORDS = ["let", "const", "function", "if", "else", "return", "while", "for"];
const OPERATORS = ["+", "-", "*", "/", "=", "==", "!=", "<", ">", "<=", ">="];

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  const lines = source.split("\n");
  
  for (let lineNum = 0; lineNum < lines.length; lineNum++) {
    const line = lines[lineNum];
    let col = 0;
    
    while (col < line.length) {
      const char = line[col];
      
      if (/\s/.test(char)) {
        col++;
        continue;
      }
      
      if (/[0-9]/.test(char)) {
        let num = "";
        while (col < line.length && /[0-9.]/.test(line[col])) {
          num += line[col++];
        }
        tokens.push({ type: "number", value: num, line: lineNum + 1, column: col });
        continue;
      }
      
      if (/[a-zA-Z_]/.test(char)) {
        let ident = "";
        while (col < line.length && /[a-zA-Z0-9_]/.test(line[col])) {
          ident += line[col++];
        }
        const type = KEYWORDS.includes(ident) ? "keyword" : "identifier";
        tokens.push({ type, value: ident, line: lineNum + 1, column: col });
        continue;
      }
      
      if (char === '"' || char === "'") {
        const quote = char;
        let str = "";
        col++;
        while (col < line.length && line[col] !== quote) {
          str += line[col++];
        }
        col++;
        tokens.push({ type: "string", value: str, line: lineNum + 1, column: col });
        continue;
      }
      
      if ("+-*/=<>!".includes(char)) {
        let op = char;
        if (col + 1 < line.length && "=<>".includes(line[col + 1])) {
          op += line[++col];
        }
        col++;
        tokens.push({ type: "operator", value: op, line: lineNum + 1, column: col });
        continue;
      }
      
      if ("(){}[];,.".includes(char)) {
        tokens.push({ type: "punctuation", value: char, line: lineNum + 1, column: col });
        col++;
        continue;
      }
      
      col++;
    }
  }
  
  return tokens;
}

export function parseExpression(tokens: Token[]): ASTNode {
  if (tokens.length === 0) {
    return { type: "empty" };
  }
  
  if (tokens.length === 1) {
    const t = tokens[0];
    return { type: t.type, value: t.type === "number" ? parseFloat(t.value) : t.value };
  }
  
  return { type: "expression", children: tokens.map(t => ({ type: t.type, value: t.value })) };
}

export function generateCode(ast: ASTNode, target: "js" | "py" = "js"): string {
  if (ast.type === "number") return String(ast.value);
  if (ast.type === "string") return '"' + ast.value + '"';
  if (ast.type === "identifier") return String(ast.value);
  if (ast.type === "expression" && ast.children) {
    return ast.children.map(c => generateCode(c, target)).join(" ");
  }
  return "";
}
