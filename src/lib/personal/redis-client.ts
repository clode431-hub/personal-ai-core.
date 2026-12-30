/**
 * Redis client interface for Personal AI Core.
 * Provides caching and data storage operations.
 */

export type RedisConfig = {
  host: string;
  port: number;
  password?: string;
  db?: number;
};

export type RedisValue = string | number | Buffer;

export interface RedisClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttl?: number): Promise<void>;
  del(key: string): Promise<number>;
  exists(key: string): Promise<boolean>;
  expire(key: string, seconds: number): Promise<boolean>;
  ttl(key: string): Promise<number>;
  incr(key: string): Promise<number>;
  hget(key: string, field: string): Promise<string | null>;
  hset(key: string, field: string, value: string): Promise<number>;
  hgetall(key: string): Promise<Record<string, string>>;
}

export function getRedisConfig(): RedisConfig {
  return {
    host: process.env.REDIS_HOST ?? "localhost",
    port: Number(process.env.REDIS_PORT ?? "6379"),
    password: process.env.REDIS_PASSWORD,
    db: Number(process.env.REDIS_DB ?? "0"),
  };
}

export function buildRedisUrl(config: RedisConfig): string {
  const auth = config.password ? ":" + config.password + "@" : "";
  return "redis://" + auth + config.host + ":" + config.port + "/" + (config.db ?? 0);
}

export const REDIS_COMMANDS = {
  GET: "GET",
  SET: "SET",
  DEL: "DEL",
  EXISTS: "EXISTS",
  EXPIRE: "EXPIRE",
  TTL: "TTL",
  INCR: "INCR",
  HGET: "HGET",
  HSET: "HSET",
  HGETALL: "HGETALL",
  KEYS: "KEYS",
  FLUSHDB: "FLUSHDB",
};

export const REDIS_USE_CASES = [
  "Кэширование сессий",
  "Очереди задач",
  "Счётчики и лимиты",
  "Pub/Sub сообщения",
  "Хранение временных данных",
];
