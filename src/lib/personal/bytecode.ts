/**
 * Bytecode generation for Personal AI Core.
 * Simple stack-based virtual machine bytecode.
 */

export type Opcode = 
  | "PUSH" | "POP" | "ADD" | "SUB" | "MUL" | "DIV"
  | "LOAD" | "STORE" | "CALL" | "RET" | "JMP" | "JZ" | "HALT";

export type Instruction = {
  opcode: Opcode;
  operand?: number | string;
};

export type Bytecode = {
  instructions: Instruction[];
  constants: (number | string)[];
};

export function createBytecode(): Bytecode {
  return { instructions: [], constants: [] };
}

export function emit(bc: Bytecode, opcode: Opcode, operand?: number | string): void {
  bc.instructions.push({ opcode, operand });
}

export function addConstant(bc: Bytecode, value: number | string): number {
  const index = bc.constants.length;
  bc.constants.push(value);
  return index;
}

export function compileExpression(expr: string): Bytecode {
  const bc = createBytecode();
  const tokens = expr.replace(/\s/g, "").split(/([+\-*/])/);
  
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;
    
    if ("+-*/".includes(token)) {
      const opMap: Record<string, Opcode> = { "+": "ADD", "-": "SUB", "*": "MUL", "/": "DIV" };
      emit(bc, opMap[token]);
    } else {
      const num = parseFloat(token);
      if (!isNaN(num)) {
        const idx = addConstant(bc, num);
        emit(bc, "PUSH", idx);
      }
    }
  }
  
  emit(bc, "HALT");
  return bc;
}

export function disassemble(bc: Bytecode): string {
  const lines: string[] = [];
  lines.push("Constants: " + JSON.stringify(bc.constants));
  lines.push("");
  for (let i = 0; i < bc.instructions.length; i++) {
    const inst = bc.instructions[i];
    const operand = inst.operand !== undefined ? " " + inst.operand : "";
    lines.push(i.toString().padStart(4, "0") + ": " + inst.opcode + operand);
  }
  return lines.join("\n");
}

export function execute(bc: Bytecode): number {
  const stack: number[] = [];
  let ip = 0;
  
  while (ip < bc.instructions.length) {
    const inst = bc.instructions[ip++];
    
    switch (inst.opcode) {
      case "PUSH":
        stack.push(bc.constants[inst.operand as number] as number);
        break;
      case "ADD": {
        const b = stack.pop() ?? 0;
        const a = stack.pop() ?? 0;
        stack.push(a + b);
        break;
      }
      case "SUB": {
        const b = stack.pop() ?? 0;
        const a = stack.pop() ?? 0;
        stack.push(a - b);
        break;
      }
      case "MUL": {
        const b = stack.pop() ?? 0;
        const a = stack.pop() ?? 0;
        stack.push(a * b);
        break;
      }
      case "DIV": {
        const b = stack.pop() ?? 1;
        const a = stack.pop() ?? 0;
        stack.push(a / b);
        break;
      }
      case "HALT":
        return stack[0] ?? 0;
    }
  }
  
  return stack[0] ?? 0;
}
