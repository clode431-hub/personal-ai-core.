/**
 * Bytecode execution sandbox for Personal AI Core.
 * Provides isolated execution with resource limits.
 */

import type { Bytecode } from "./bytecode.ts";

export type SandboxConfig = {
  maxInstructions: number;
  maxStackSize: number;
  timeoutMs: number;
  allowedOpcodes: string[];
};

export type SandboxResult = {
  success: boolean;
  result?: number;
  error?: string;
  instructionsExecuted: number;
  executionTime: number;
};

const DEFAULT_CONFIG: SandboxConfig = {
  maxInstructions: 10000,
  maxStackSize: 1000,
  timeoutMs: 5000,
  allowedOpcodes: ["PUSH", "POP", "ADD", "SUB", "MUL", "DIV", "HALT"],
};

export function validateBytecode(bc: Bytecode, config: SandboxConfig = DEFAULT_CONFIG): string | null {
  if (bc.instructions.length > config.maxInstructions) {
    return "Too many instructions";
  }
  for (const inst of bc.instructions) {
    if (!config.allowedOpcodes.includes(inst.opcode)) {
      return "Disallowed opcode: " + inst.opcode;
    }
  }
  return null;
}

export function executeSandboxed(bc: Bytecode, config: SandboxConfig = DEFAULT_CONFIG): SandboxResult {
  const startTime = Date.now();
  const validationError = validateBytecode(bc, config);
  if (validationError) {
    return { success: false, error: validationError, instructionsExecuted: 0, executionTime: 0 };
  }
  
  const stack: number[] = [];
  let ip = 0;
  let instructionsExecuted = 0;
  
  while (ip < bc.instructions.length) {
    if (Date.now() - startTime > config.timeoutMs) {
      return { success: false, error: "Timeout", instructionsExecuted, executionTime: Date.now() - startTime };
    }
    if (instructionsExecuted >= config.maxInstructions) {
      return { success: false, error: "Instruction limit", instructionsExecuted, executionTime: Date.now() - startTime };
    }
    if (stack.length > config.maxStackSize) {
      return { success: false, error: "Stack overflow", instructionsExecuted, executionTime: Date.now() - startTime };
    }
    
    const inst = bc.instructions[ip++];
    instructionsExecuted++;
    
    switch (inst.opcode) {
      case "PUSH":
        if (typeof inst.operand === "number" && inst.operand < bc.constants.length) {
          stack.push(bc.constants[inst.operand] as number);
        }
        break;
      case "ADD": { const b = stack.pop() ?? 0; const a = stack.pop() ?? 0; stack.push(a + b); break; }
      case "SUB": { const b = stack.pop() ?? 0; const a = stack.pop() ?? 0; stack.push(a - b); break; }
      case "MUL": { const b = stack.pop() ?? 0; const a = stack.pop() ?? 0; stack.push(a * b); break; }
      case "DIV": { const b = stack.pop() ?? 1; const a = stack.pop() ?? 0; stack.push(b !== 0 ? a / b : NaN); break; }
      case "HALT":
        return { success: true, result: stack[0] ?? 0, instructionsExecuted, executionTime: Date.now() - startTime };
    }
  }
  return { success: true, result: stack[0] ?? 0, instructionsExecuted, executionTime: Date.now() - startTime };
}
