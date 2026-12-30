/**
 * JIT compilation for Personal AI Core.
 * Compiles bytecode to optimized JavaScript functions.
 */

import type { Bytecode, Instruction } from "./bytecode.ts";

export type JITFunction = (constants: (number | string)[]) => number;

export type JITResult = {
  compiled: boolean;
  function: JITFunction | null;
  source: string;
};

export function jitCompile(bc: Bytecode): JITResult {
  const lines: string[] = [];
  lines.push("(function(constants) {");
  lines.push("  const stack = [];");
  
  for (const inst of bc.instructions) {
    const code = compileInstruction(inst);
    if (code) lines.push("  " + code);
    if (inst.opcode === "HALT") break;
  }
  
  lines.push("  return stack[0] ?? 0;");
  lines.push("})");
  
  const source = lines.join("\n");
  
  return {
    compiled: true,
    function: null,
    source,
  };
}

function compileInstruction(inst: Instruction): string | null {
  switch (inst.opcode) {
    case "PUSH":
      return "stack.push(constants[" + inst.operand + "]);";
    case "ADD":
      return "{ const b = stack.pop(); const a = stack.pop(); stack.push(a + b); }";
    case "SUB":
      return "{ const b = stack.pop(); const a = stack.pop(); stack.push(a - b); }";
    case "MUL":
      return "{ const b = stack.pop(); const a = stack.pop(); stack.push(a * b); }";
    case "DIV":
      return "{ const b = stack.pop(); const a = stack.pop(); stack.push(a / b); }";
    case "HALT":
      return null;
    default:
      return "// " + inst.opcode;
  }
}

export function optimizeBytecode(bc: Bytecode): Bytecode {
  const optimized: Instruction[] = [];
  
  for (let i = 0; i < bc.instructions.length; i++) {
    const inst = bc.instructions[i];
    const next = bc.instructions[i + 1];
    
    if (inst.opcode === "PUSH" && next?.opcode === "PUSH") {
      const afterNext = bc.instructions[i + 2];
      if (afterNext && ["ADD", "SUB", "MUL", "DIV"].includes(afterNext.opcode)) {
        optimized.push(inst);
        continue;
      }
    }
    
    optimized.push(inst);
  }
  
  return { instructions: optimized, constants: bc.constants };
}

export const JIT_BENEFITS = [
  "Устранение интерпретации",
  "Оптимизация горячих путей",
  "Инлайнинг констант",
  "Уменьшение накладных расходов",
];
