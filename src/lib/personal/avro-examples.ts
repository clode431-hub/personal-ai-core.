/**
 * Avro code examples for Personal AI Core.
 * Demonstrates schema definition and data serialization.
 */

import { defineAvroSchema, avroSchemaToJson, encodeAvroLong, decodeAvroLong, type AvroSchema } from "./avro-utils.ts";

export const USER_SCHEMA: AvroSchema = defineAvroSchema("User", [
  { name: "id", type: "long", doc: "Unique user identifier" },
  { name: "name", type: "string", doc: "User display name" },
  { name: "email", type: "string", doc: "User email address" },
  { name: "active", type: "boolean", doc: "Account status", default: true },
  { name: "tags", type: "array", doc: "User tags" },
], "com.personalai");

export const MESSAGE_SCHEMA: AvroSchema = defineAvroSchema("Message", [
  { name: "id", type: "string" },
  { name: "sender", type: "long" },
  { name: "content", type: "string" },
  { name: "timestamp", type: "long" },
  { name: "metadata", type: "map" },
], "com.personalai");

export function exampleUserSchema(): string {
  return avroSchemaToJson(USER_SCHEMA);
}

export function exampleMessageSchema(): string {
  return avroSchemaToJson(MESSAGE_SCHEMA);
}

export function exampleEncodeLong(): { input: number; encoded: string }[] {
  const values = [0, 1, -1, 64, 127, 128, 1000];
  return values.map(v => ({
    input: v,
    encoded: Array.from(encodeAvroLong(v)).map(b => b.toString(16).padStart(2, "0")).join(" "),
  }));
}

export function exampleDecodeLong(): { encoded: number[]; decoded: number }[] {
  const testCases = [
    [0x00],
    [0x02],
    [0x01],
    [0x80, 0x01],
  ];
  return testCases.map(bytes => ({
    encoded: bytes,
    decoded: decodeAvroLong(new Uint8Array(bytes)).value,
  }));
}

export const AVRO_EXAMPLES = {
  userSchema: exampleUserSchema,
  messageSchema: exampleMessageSchema,
  encodeLong: exampleEncodeLong,
  decodeLong: exampleDecodeLong,
};
