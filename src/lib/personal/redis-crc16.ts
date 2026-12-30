/**
 * Redis CRC16 hash for slot calculation.
 * Compatible with Redis Cluster slot distribution.
 */

const CRC16_TABLE = new Uint16Array(256);
for (let i = 0; i < 256; i++) {
  let crc = i;
  for (let j = 0; j < 8; j++) {
    crc = (crc & 1) ? ((crc >> 1) ^ 0xa001) : (crc >> 1);
  }
  CRC16_TABLE[i] = crc;
}

export function crc16(data: string): number {
  let crc = 0;
  for (let i = 0; i < data.length; i++) {
    crc = (crc >> 8) ^ CRC16_TABLE[(crc ^ data.charCodeAt(i)) & 0xff];
  }
  return crc;
}

export function getRedisSlot(key: string): number {
  const start = key.indexOf("{");
  const end = key.indexOf("}", start + 1);
  
  if (start !== -1 && end !== -1 && end > start + 1) {
    const hashTag = key.slice(start + 1, end);
    return crc16(hashTag) % 16384;
  }
  
  return crc16(key) % 16384;
}

export function hasHashTag(key: string): boolean {
  const start = key.indexOf("{");
  const end = key.indexOf("}", start + 1);
  return start !== -1 && end !== -1 && end > start + 1;
}

export function extractHashTag(key: string): string | null {
  const start = key.indexOf("{");
  const end = key.indexOf("}", start + 1);
  if (start !== -1 && end !== -1 && end > start + 1) {
    return key.slice(start + 1, end);
  }
  return null;
}
