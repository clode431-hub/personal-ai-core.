/**
 * Redis data types for Personal AI Core.
 * Documentation and helpers for Redis structures.
 */

export type RedisDataType = "string" | "list" | "set" | "sorted_set" | "hash" | "stream";

export type RedisTypeInfo = {
  type: RedisDataType;
  description: string;
  commands: string[];
  useCases: string[];
};

export const REDIS_TYPES: RedisTypeInfo[] = [
  {
    type: "string",
    description: "Простая строка или число",
    commands: ["GET", "SET", "INCR", "DECR", "APPEND"],
    useCases: ["Кэш", "Счётчики", "Сессии"],
  },
  {
    type: "list",
    description: "Упорядоченный список строк",
    commands: ["LPUSH", "RPUSH", "LPOP", "RPOP", "LRANGE"],
    useCases: ["Очереди", "История", "Логи"],
  },
  {
    type: "set",
    description: "Неупорядоченное множество уникальных строк",
    commands: ["SADD", "SREM", "SMEMBERS", "SISMEMBER", "SUNION"],
    useCases: ["Теги", "Уникальные значения", "Права"],
  },
  {
    type: "sorted_set",
    description: "Множество с числовыми оценками",
    commands: ["ZADD", "ZRANGE", "ZRANK", "ZSCORE", "ZREM"],
    useCases: ["Рейтинги", "Лидерборды", "Приоритеты"],
  },
  {
    type: "hash",
    description: "Карта полей и значений",
    commands: ["HSET", "HGET", "HGETALL", "HDEL", "HINCRBY"],
    useCases: ["Объекты", "Профили", "Конфигурации"],
  },
  {
    type: "stream",
    description: "Журнал записей с ID",
    commands: ["XADD", "XREAD", "XRANGE", "XLEN", "XDEL"],
    useCases: ["События", "Логи", "Очереди сообщений"],
  },
];

export function getTypeInfo(type: RedisDataType): RedisTypeInfo | undefined {
  return REDIS_TYPES.find(t => t.type === type);
}

export function getCommandsForType(type: RedisDataType): string[] {
  return getTypeInfo(type)?.commands ?? [];
}

export const REDIS_TYPE_LIMITS = {
  string: "512 MB",
  list: "2^32 - 1 элементов",
  set: "2^32 - 1 элементов",
  sorted_set: "2^32 - 1 элементов",
  hash: "2^32 - 1 полей",
  stream: "Неограниченно",
};
