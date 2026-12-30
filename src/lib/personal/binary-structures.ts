/**
 * Binary data structures for Personal AI Core.
 * Parse and create structured binary data.
 */

export type FieldType = "uint8" | "uint16" | "uint32" | "int32" | "float32" | "string";

export type Field = {
  name: string;
  type: FieldType;
  length?: number;
};

export type StructDefinition = {
  name: string;
  fields: Field[];
};

export class BinaryReader {
  private offset = 0;
  
  constructor(private data: DataView) {}
  
  readUint8(): number {
    const value = this.data.getUint8(this.offset);
    this.offset += 1;
    return value;
  }
  
  readUint16(littleEndian = true): number {
    const value = this.data.getUint16(this.offset, littleEndian);
    this.offset += 2;
    return value;
  }
  
  readUint32(littleEndian = true): number {
    const value = this.data.getUint32(this.offset, littleEndian);
    this.offset += 4;
    return value;
  }
  
  readFloat32(littleEndian = true): number {
    const value = this.data.getFloat32(this.offset, littleEndian);
    this.offset += 4;
    return value;
  }
  
  readString(length: number): string {
    const bytes = new Uint8Array(this.data.buffer, this.offset, length);
    this.offset += length;
    return new TextDecoder().decode(bytes).replace(/\0/g, "");
  }
  
  getOffset(): number {
    return this.offset;
  }
  
  seek(offset: number): void {
    this.offset = offset;
  }
}

export class BinaryWriter {
  private buffer: ArrayBuffer;
  private view: DataView;
  private offset = 0;
  
  constructor(size: number) {
    this.buffer = new ArrayBuffer(size);
    this.view = new DataView(this.buffer);
  }
  
  writeUint8(value: number): void {
    this.view.setUint8(this.offset, value);
    this.offset += 1;
  }
  
  writeUint16(value: number, littleEndian = true): void {
    this.view.setUint16(this.offset, value, littleEndian);
    this.offset += 2;
  }
  
  writeUint32(value: number, littleEndian = true): void {
    this.view.setUint32(this.offset, value, littleEndian);
    this.offset += 4;
  }
  
  writeFloat32(value: number, littleEndian = true): void {
    this.view.setFloat32(this.offset, value, littleEndian);
    this.offset += 4;
  }
  
  getBuffer(): ArrayBuffer {
    return this.buffer.slice(0, this.offset);
  }
}

export function createReader(data: ArrayBuffer): BinaryReader {
  return new BinaryReader(new DataView(data));
}

export function createWriter(size: number): BinaryWriter {
  return new BinaryWriter(size);
}
