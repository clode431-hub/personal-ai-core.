/**
 * Data caching for Personal AI Core.
 * LRU cache with TTL support.
 */

export type CacheEntry<T> = {
  value: T;
  createdAt: number;
  expiresAt: number;
  accessCount: number;
};

export type CacheStats = {
  hits: number;
  misses: number;
  size: number;
  hitRate: number;
};

export class LRUCache<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private hits = 0;
  private misses = 0;
  
  constructor(
    private maxSize = 100,
    private defaultTTL = 60000
  ) {}
  
  get(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }
    
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.misses++;
      return undefined;
    }
    
    this.hits++;
    entry.accessCount++;
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value;
  }
  
  set(key: string, value: T, ttl?: number): void {
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
    
    const now = Date.now();
    this.cache.set(key, {
      value,
      createdAt: now,
      expiresAt: now + (ttl ?? this.defaultTTL),
      accessCount: 0,
    });
  }
  
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return false;
    }
    return true;
  }
  
  delete(key: string): boolean {
    return this.cache.delete(key);
  }
  
  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }
  
  stats(): CacheStats {
    const total = this.hits + this.misses;
    return {
      hits: this.hits,
      misses: this.misses,
      size: this.cache.size,
      hitRate: total > 0 ? this.hits / total : 0,
    };
  }
}

export function createCache<T>(maxSize = 100, ttl = 60000): LRUCache<T> {
  return new LRUCache<T>(maxSize, ttl);
}
