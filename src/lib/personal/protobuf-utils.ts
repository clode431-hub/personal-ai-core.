/**
 * Protobuf and Cap'n Proto interfaces for Personal AI Core.
 * Provides schema definitions and serialization helpers.
 */

export type ProtoFieldType = "int32" | "int64" | "string" | "bool" | "bytes" | "float" | "double" | "message";

export type ProtoField = {
  name: string;
  type: ProtoFieldType;
  id: number;
  repeated?: boolean;
  optional?: boolean;
};

export type ProtoMessage = {
  name: string;
  fields: ProtoField[];
};

export function defineMessage(name: string, fields: ProtoField[]): ProtoMessage {
  return { name, fields };
}

export function encodeVarint(value: number): Uint8Array {
  const bytes: number[] = [];
  while (value > 127) {
    bytes.push((value & 0x7f) | 0x80);
    value >>>= 7;
  }
  bytes.push(value);
  return new Uint8Array(bytes);
}

export function decodeVarint(data: Uint8Array, offset = 0): { value: number; bytesRead: number } {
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
  return { value, bytesRead };
}

export type CapnProtoSegment = {
  id: number;
  data: Uint8Array;
};

export type CapnProtoMessage = {
  segments: CapnProtoSegment[];
};

export function createCapnProtoMessage(data: Uint8Array): CapnProtoMessage {
  return {
    segments: [{ id: 0, data }],
  };
}

export function getCapnProtoSize(message: CapnProtoMessage): number {
  return message.segments.reduce((sum, seg) => sum + seg.data.length, 0);
}
