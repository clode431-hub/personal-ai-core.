/**
 * Apache Avro utilities for Personal AI Core.
 * Schema-based serialization for big data.
 */

export type AvroType = "null" | "boolean" | "int" | "long" | "float" | "double" | "bytes" | "string" | "record" | "enum" | "array" | "map" | "union" | "fixed";

export type AvroField = {
  name: string;
  type: AvroType | AvroType[];
  doc?: string;
  default?: unknown;
  order?: "ascending" | "descending" | "ignore";
};

export type AvroSchema = {
  type: "record";
  name: string;
  namespace?: string;
  doc?: string;
  fields: AvroField[];
};

export function defineAvroSchema(name: string, fields: AvroField[], namespace?: string): AvroSchema {
  return { type: "record", name, namespace, fields };
}

export function avroSchemaToJson(schema: AvroSchema): string {
  return JSON.stringify(schema, null, 2);
}

export type AvroHeader = {
  magic: Uint8Array;
  meta: Map<string, Uint8Array>;
  sync: Uint8Array;
};

export function createAvroHeader(schema: AvroSchema): AvroHeader {
  const magic = new Uint8Array([0x4f, 0x62, 0x6a, 0x01]);
  const meta = new Map<string, Uint8Array>();
  meta.set("avro.schema", new TextEncoder().encode(avroSchemaToJson(schema)));
  const sync = crypto.getRandomValues(new Uint8Array(16));
  return { magic, meta, sync };
}

export function encodeAvroLong(value: number): Uint8Array {
  const bytes: number[] = [];
  let n = value;
  n = (n << 1) ^ (n >> 31);
  while ((n & ~0x7f) !== 0) {
    bytes.push((n & 0x7f) | 0x80);
    n >>>= 7;
  }
  bytes.push(n);
  return new Uint8Array(bytes);
}

export function decodeAvroLong(data: Uint8Array, offset = 0): { value: number; bytesRead: number } {
  let value = 0;
  let shift = 0;
  let bytesRead = 0;
  while (offset + bytesRead < data.length) {
    const byte = data[offset + bytesRead];
    value |= (byte & 0x7f) << shift;
    bytesRead++;
    if ((byte & 0x80) === 0) break;
    shift += 7;
  }
  value = (value >>> 1) ^ -(value & 1);
  return { value, bytesRead };
}

export const AVRO_ADVANTAGES = [
  "Схема хранится с данными",
  "Поддержка эволюции схемы",
  "Компактный бинарный формат",
  "Интеграция с Hadoop и Spark",
  "Поддержка сложных типов",
];
