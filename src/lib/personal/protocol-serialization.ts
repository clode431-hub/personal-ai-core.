/**
 * Protocol serialization for Personal AI Core.
 * Serialize and deserialize data in various formats.
 */

export type SerializationFormat = "json" | "msgpack" | "protobuf" | "custom";

export type Message = {
  type: string;
  id: string;
  timestamp: number;
  payload: unknown;
};

export function serializeJson(data: unknown): string {
  return JSON.stringify(data);
}

export function deserializeJson<T>(data: string): T | null {
  try {
    return JSON.parse(data) as T;
  } catch {
    return null;
  }
}

export function createMessage(type: string, payload: unknown): Message {
  return {
    type,
    id: "msg_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    timestamp: Date.now(),
    payload,
  };
}

export function serializeMessage(message: Message): string {
  return JSON.stringify(message);
}

export function deserializeMessage(data: string): Message | null {
  try {
    const parsed = JSON.parse(data);
    if (typeof parsed.type === "string" && typeof parsed.id === "string") {
      return parsed as Message;
    }
    return null;
  } catch {
    return null;
  }
}

export function encodeLengthPrefixed(data: string): Uint8Array {
  const bytes = new TextEncoder().encode(data);
  const result = new Uint8Array(4 + bytes.length);
  const view = new DataView(result.buffer);
  view.setUint32(0, bytes.length, true);
  result.set(bytes, 4);
  return result;
}

export function decodeLengthPrefixed(data: Uint8Array): string | null {
  if (data.length < 4) return null;
  const view = new DataView(data.buffer);
  const length = view.getUint32(0, true);
  if (data.length < 4 + length) return null;
  return new TextDecoder().decode(data.slice(4, 4 + length));
}
