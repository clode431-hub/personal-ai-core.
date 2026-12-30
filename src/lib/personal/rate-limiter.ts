/**
 * Rate limiter for Personal AI Core API endpoints.
 * Prevents abuse by limiting requests per user/IP.
 */

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const limits = new Map<string, RateLimitEntry>();

const WINDOW_MS = 60_000; // 1 minute
const MAX_REQUESTS = 30;

export function checkRateLimit(key: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  let entry = limits.get(key);

  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + WINDOW_MS };
    limits.set(key, entry);
  }

  entry.count++;
  const remaining = Math.max(0, MAX_REQUESTS - entry.count);
  return { allowed: entry.count <= MAX_REQUESTS, remaining };
}

export function cleanupExpired(): number {
  const now = Date.now();
  let cleaned = 0;
  for (const [key, entry] of limits) {
    if (now > entry.resetAt) {
      limits.delete(key);
      cleaned++;
    }
  }
  return cleaned;
}

export function resetRateLimit(key: string): void {
  limits.delete(key);
}
