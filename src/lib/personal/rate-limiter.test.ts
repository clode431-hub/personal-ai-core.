import assert from "node:assert/strict";
import test from "node:test";
import { checkRateLimit, cleanupExpired, resetRateLimit } from "./rate-limiter.ts";

test("rate limiter allows 30 requests and blocks the 31st", () => {
  const key = "test:burst";
  resetRateLimit(key);

  for (let i = 0; i < 30; i++) {
    const result = checkRateLimit(key);
    assert.equal(result.allowed, true);
    assert.equal(result.remaining, 29 - i);
  }

  assert.deepEqual(checkRateLimit(key), { allowed: false, remaining: 0 });
  resetRateLimit(key);
});

test("rate limiter keeps keys isolated and reset clears one key", () => {
  const first = "test:first";
  const second = "test:second";
  resetRateLimit(first);
  resetRateLimit(second);

  checkRateLimit(first);
  assert.deepEqual(checkRateLimit(second), { allowed: true, remaining: 29 });

  resetRateLimit(first);
  assert.deepEqual(checkRateLimit(first), { allowed: true, remaining: 29 });
  resetRateLimit(second);
  resetRateLimit(first);
});

test("cleanupExpired removes only expired entries", () => {
  const originalNow = Date.now;
  let now = 1_000_000;
  Date.now = () => now;

  try {
    const expired = "test:expired";
    const active = "test:active";
    resetRateLimit(expired);
    resetRateLimit(active);

    checkRateLimit(expired);
    now += 1;
    checkRateLimit(active);
    now += 60_001;

    assert.equal(cleanupExpired(), 2);
    assert.deepEqual(checkRateLimit(expired), { allowed: true, remaining: 29 });
    assert.deepEqual(checkRateLimit(active), { allowed: true, remaining: 29 });
  } finally {
    Date.now = originalNow;
    resetRateLimit("test:expired");
    resetRateLimit("test:active");
  }
});
