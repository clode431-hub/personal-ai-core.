/**
 * Redis data structure details for Personal AI Core.
 * Internal implementation and characteristics.
 */

export type RedisStructure = {
  name: string;
  internalName: string;
  encoding: string[];
  complexity: Record<string, string>;
  memoryOverhead: string;
};

export const REDIS_STRUCTURES: RedisStructure[] = [
  {
    name: "String",
    internalName: "SDS (Simple Dynamic String)",
    encoding: ["raw", "int", "embstr"],
    complexity: { GET: "O(1)", SET: "O(1)", INCR: "O(1)" },
    memoryOverhead: "Низкий",
  },
  {
    name: "List",
    internalName: "quicklist",
    encoding: ["quicklist"],
    complexity: { LPUSH: "O(1)", LINDEX: "O(N)", LRANGE: "O(S+N)" },
    memoryOverhead: "Средний",
  },
  {
    name: "Set",
    internalName: "intset / hashtable",
    encoding: ["intset", "hashtable"],
    complexity: { SADD: "O(1)", SISMEMBER: "O(1)", SMEMBERS: "O(N)" },
    memoryOverhead: "Средний",
  },
  {
    name: "Sorted Set",
    internalName: "skiplist + hashtable",
    encoding: ["ziplist", "skiplist"],
    complexity: { ZADD: "O(log N)", ZRANGE: "O(log N + M)", ZRANK: "O(log N)" },
    memoryOverhead: "Высокий",
  },
  {
    name: "Hash",
    internalName: "ziplist / hashtable",
    encoding: ["ziplist", "hashtable"],
    complexity: { HGET: "O(1)", HSET: "O(1)", HGETALL: "O(N)" },
    memoryOverhead: "Средний",
  },
  {
    name: "Stream",
    internalName: "radix tree",
    encoding: ["stream"],
    complexity: { XADD: "O(1)", XRANGE: "O(N)", XREAD: "O(N)" },
    memoryOverhead: "Средний",
  },
];

export function getStructureInfo(name: string): RedisStructure | undefined {
  return REDIS_STRUCTURES.find(s => s.name.toLowerCase() === name.toLowerCase());
}

export const REDIS_ENCODINGS = {
  raw: "Стандартное строковое представление",
  int: "Целое число как long",
  embstr: "Встроенная строка (до 44 байт)",
  ziplist: "Компактный список для малых данных",
  quicklist: "Связанный список ziplist",
  intset: "Множество целых чисел",
  hashtable: "Хеш-таблица",
  skiplist: "Список с пропусками",
  stream: "Радикс-дерево для потоков",
};
