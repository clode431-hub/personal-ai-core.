/**
 * MessagePack utilities for Personal AI Core.
 * Efficient binary serialization format.
 */

export type MessagePackType = "nil" | "bool" | "int" | "float" | "string" | "binary" | "array" | "map" | "ext";

export const MSGPACK_FORMATS = {
  POSITIVE_FIXINT: 0x00,
  FIXMAP: 0x80,
  FIXARRAY: 0x90,
  FIXSTR: 0xa0,
  NIL: 0xc0,
  FALSE: 0xc2,
  TRUE: 0xc3,
  BIN8: 0xc4,
  BIN16: 0xc5,
  BIN32: 0xc6,
  FLOAT32: 0xca,
  FLOAT64: 0xcb,
  UINT8: 0xcc,
  UINT16: 0xcd,
  UINT32: 0xce,
  UINT64: 0xcf,
  INT8: 0xd0,
  INT16: 0xd1,
  INT32: 0xd2,
  INT64: 0xd3,
  STR8: 0xd9,
  STR16: 0xda,
  STR32: 0xdb,
  ARRAY16: 0xdc,
  ARRAY32: 0xdd,
  MAP16: 0xde,
  MAP32: 0xdf,
};

export function encodeNil(): Uint8Array {
  return new Uint8Array([MSGPACK_FORMATS.NIL]);
}

export function encodeBool(value: boolean): Uint8Array {
  return new Uint8Array([value ? MSGPACK_FORMATS.TRUE : MSGPACK_FORMATS.FALSE]);
}

export function encodePositiveInt(value: number): Uint8Array {
  if (value < 128) {
    return new Uint8Array([value]);
  }
  if (value < 256) {
    return new Uint8Array([MSGPACK_FORMATS.UINT8, value]);
  }
  if (value < 65536) {
    return new Uint8Array([MSGPACK_FORMATS.UINT16, value >> 8, value & 0xff]);
  }
  return new Uint8Array([
    MSGPACK_FORMATS.UINT32,
    (value >> 24) & 0xff,
    (value >> 16) & 0xff,
    (value >> 8) & 0xff,
    value & 0xff,
  ]);
}

export function encodeString(value: string): Uint8Array {
  const bytes = new TextEncoder().encode(value);
  if (bytes.length < 32) {
    return new Uint8Array([MSGPACK_FORMATS.FIXSTR | bytes.length, ...bytes]);
  }
  if (bytes.length < 256) {
    return new Uint8Array([MSGPACK_FORMATS.STR8, bytes.length, ...bytes]);
  }
  return new Uint8Array([MSGPACK_FORMATS.STR16, bytes.length >> 8, bytes.length & 0xff, ...bytes]);
}

export const MSGPACK_ADVANTAGES = [
  "Компактнее JSON",
  "Быстрее JSON",
  "Поддержка бинарных данных",
  "Кросс-языковая совместимость",
  "Простая спецификация",
];

export const MSGPACK_USE_CASES = [
  "Межпроцессное взаимодействие",
  "Кэширование данных",
  "Сетевые протоколы",
  "Хранение конфигураций",
];
