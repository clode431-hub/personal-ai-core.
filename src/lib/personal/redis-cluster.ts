/**
 * Redis Cluster helpers. Slot calculation follows Redis CRC16/XMODEM and hash tags.
 */
export type ClusterMode = "standalone" | "sentinel" | "cluster";
export type ClusterNode = { id: string; role: "master" | "replica"; slots?: number[]; host: string; port: number };
export type ClusterConfig = { mode: ClusterMode; nodes: ClusterNode[]; replicas: number; quorum?: number };

export const REDIS_CLUSTER_SLOT_COUNT = 16384;

export const CLUSTER_MODES: Record<ClusterMode, { description: string; features: string[] }> = {
  standalone: { description: "Один сервер без репликации", features: ["Простота", "Нет отказоустойчивости"] },
  sentinel: { description: "Мониторинг и failover", features: ["Автоматический failover", "Мониторинг", "Один master"] },
  cluster: { description: "Шардирование по 16384 слотам", features: ["Failover", "Горизонтальное масштабирование", "Ограничения multi-key операций"] },
};

/** Redis Cluster uses CRC16/XMODEM (poly 0x1021, init 0) over the hash tag if present. */
export function redisCrc16(input: Uint8Array): number {
  let crc = 0;
  for (const byte of input) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}

export function redisHashKey(key: string): string {
  const open = key.indexOf("{");
  if (open < 0) return key;
  const close = key.indexOf("}", open + 1);
  if (close < 0 || close === open + 1) return key;
  return key.slice(open + 1, close);
}

export function getSlotForKey(key: string): number {
  const tagged = redisHashKey(key);
  return redisCrc16(new TextEncoder().encode(tagged)) % REDIS_CLUSTER_SLOT_COUNT;
}

export function calculateSlots(nodeCount: number): number[][] {
  if (!Number.isInteger(nodeCount) || nodeCount < 1 || nodeCount > REDIS_CLUSTER_SLOT_COUNT) {
    throw new RangeError("nodeCount must be an integer between 1 and 16384");
  }
  const base = Math.floor(REDIS_CLUSTER_SLOT_COUNT / nodeCount);
  const remainder = REDIS_CLUSTER_SLOT_COUNT % nodeCount;
  const result: number[][] = [];
  let start = 0;
  for (let i = 0; i < nodeCount; i++) {
    const size = base + (i < remainder ? 1 : 0);
    result.push([start, start + size - 1]);
    start += size;
  }
  return result;
}

export const CLUSTER_BEST_PRACTICES = [
  "Проверять покрытие всех 16384 слотов без пересечений",
  "Использовать replica для каждого master в production",
  "Не публиковать Redis в интернет; включать ACL и TLS",
  "Мониторить память, задержки, evictions и состояние репликации",
  "Регулярно проверять резервное копирование и восстановление",
];
