/**
 * FlatBuffers utilities for Personal AI Core.
 * Zero-copy serialization for high-performance data access.
 */

export type FlatBufferType = "byte" | "ubyte" | "short" | "ushort" | "int" | "uint" | "long" | "ulong" | "float" | "double" | "string" | "vector" | "struct" | "table";

export type FlatBufferField = {
  name: string;
  type: FlatBufferType;
  offset: number;
  defaultValue?: unknown;
};

export type FlatBufferTable = {
  name: string;
  fields: FlatBufferField[];
  vtableOffset: number;
};

export class FlatBufferBuilder {
  private buffer: Uint8Array;
  private offset: number;
  
  constructor(initialSize = 1024) {
    this.buffer = new Uint8Array(initialSize);
    this.offset = initialSize;
  }
  
  private ensureSpace(size: number): void {
    if (this.offset < size) {
      const newSize = Math.max(this.buffer.length * 2, this.buffer.length + size);
      const newBuffer = new Uint8Array(newSize);
      newBuffer.set(this.buffer, newSize - this.buffer.length);
      this.offset += newSize - this.buffer.length;
      this.buffer = newBuffer;
    }
  }
  
  addInt32(value: number): number {
    this.ensureSpace(4);
    this.offset -= 4;
    const view = new DataView(this.buffer.buffer);
    view.setInt32(this.offset, value, true);
    return this.offset;
  }
  
  addFloat32(value: number): number {
    this.ensureSpace(4);
    this.offset -= 4;
    const view = new DataView(this.buffer.buffer);
    view.setFloat32(this.offset, value, true);
    return this.offset;
  }
  
  addString(value: string): number {
    const bytes = new TextEncoder().encode(value);
    this.ensureSpace(4 + bytes.length + 1);
    this.offset -= bytes.length + 1;
    this.buffer.set(bytes, this.offset);
    this.buffer[this.offset + bytes.length] = 0;
    const stringOffset = this.offset;
    this.offset -= 4;
    const view = new DataView(this.buffer.buffer);
    view.setUint32(this.offset, bytes.length, true);
    return stringOffset;
  }
  
  finish(): Uint8Array {
    return this.buffer.slice(this.offset);
  }
  
  getOffset(): number {
    return this.offset;
  }
}

export function createBuilder(size = 1024): FlatBufferBuilder {
  return new FlatBufferBuilder(size);
}

export function readInt32(buffer: Uint8Array, offset: number): number {
  const view = new DataView(buffer.buffer);
  return view.getInt32(offset, true);
}

export function readFloat32(buffer: Uint8Array, offset: number): number {
  const view = new DataView(buffer.buffer);
  return view.getFloat32(offset, true);
}

export function readString(buffer: Uint8Array, offset: number): string {
  const view = new DataView(buffer.buffer);
  const length = view.getUint32(offset, true);
  const bytes = buffer.slice(offset + 4, offset + 4 + length);
  return new TextDecoder().decode(bytes);
}
