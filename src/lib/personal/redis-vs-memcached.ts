/**
 * Redis vs Memcached comparison for Personal AI Core.
 */

export type ComparisonAspect = {
  aspect: string;
  redis: string;
  memcached: string;
  winner: "redis" | "memcached" | "tie";
};

export const REDIS_VS_MEMCACHED: ComparisonAspect[] = [
  {
    aspect: "Типы данных",
    redis: "String, List, Set, Hash, Sorted Set, Stream",
    memcached: "Только строки",
    winner: "redis",
  },
  {
    aspect: "Персистентность",
    redis: "RDB, AOF, гибрид",
    memcached: "Нет",
    winner: "redis",
  },
  {
    aspect: "Репликация",
    redis: "Master-slave, кластер",
    memcached: "Нет встроенной",
    winner: "redis",
  },
  {
    aspect: "Скорость",
    redis: "Очень быстрый",
    memcached: "Очень быстрый",
    winner: "tie",
  },
  {
    aspect: "Память",
    redis: "Больше накладных расходов",
    memcached: "Эффективнее для простых данных",
    winner: "memcached",
  },
  {
    aspect: "Pub/Sub",
    redis: "Встроенный",
    memcached: "Нет",
    winner: "redis",
  },
  {
    aspect: "Транзакции",
    redis: "MULTI/EXEC",
    memcached: "Нет",
    winner: "redis",
  },
  {
    aspect: "Простота",
    redis: "Больше функций",
    memcached: "Проще",
    winner: "memcached",
  },
];

export function getRedisVsMemcached(): string {
  const lines: string[] = [];
  lines.push("## Redis vs Memcached");
  lines.push("");
  lines.push("| Аспект | Redis | Memcached | Победитель |");
  lines.push("|--------|-------|-----------|------------|");
  for (const c of REDIS_VS_MEMCACHED) {
    const winner = c.winner === "tie" ? "Ничья" : c.winner === "redis" ? "Redis" : "Memcached";
    lines.push("| " + c.aspect + " | " + c.redis + " | " + c.memcached + " | " + winner + " |");
  }
  return lines.join("\n");
}

export function recommendCache(needs: { persistence?: boolean; complexData?: boolean; simple?: boolean }): "redis" | "memcached" {
  if (needs.persistence || needs.complexData) return "redis";
  if (needs.simple) return "memcached";
  return "redis";
}
