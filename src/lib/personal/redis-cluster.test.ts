import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculateSlots, getSlotForKey, redisCrc16 } from "./redis-cluster.ts";
import { calculateRebalance, getMigrationProgress, planMigration } from "./redis-migration.ts";

describe("Redis Cluster helpers", () => {
  it("uses the Redis CRC16/XMODEM test vector", () => {
    assert.equal(redisCrc16(new TextEncoder().encode("123456789")), 0x31c3);
  });
  it("uses Redis hash tags", () => {
    assert.equal(getSlotForKey("{user1000}.following"), getSlotForKey("{user1000}.followers"));
  });
  it("distributes all 16384 slots without gaps", () => {
    const ranges = calculateSlots(3);
    assert.equal(ranges[0][0], 0);
    assert.equal(ranges[2][1], 16383);
    assert.equal(ranges.reduce((sum, [a, b]) => sum + b - a + 1, 0), 16384);
    assert.throws(() => calculateSlots(0));
  });
  it("plans exact ownership changes without arbitrary truncation", () => {
    const current = [{ start: 0, end: 8191 }, { start: 8192, end: 16383 }];
    const target = [{ start: 0, end: 4095 }, { start: 4096, end: 16383 }];
    const plan = planMigration(current, target, ["node-a", "node-b"]);
    assert.equal(plan.length, 4096);
    assert.equal(plan[0].slot, 4096);
    assert.equal(plan[0].sourceNode, "node-a");
    assert.equal(plan[0].targetNode, "node-b");
    assert.equal(getMigrationProgress(plan), 0);
  });
  it("balances ranges and validates incomplete maps", () => {
    const ranges = calculateRebalance(3, []);
    assert.equal(ranges.length, 3);
    assert.equal(ranges[2].end, 16383);
    assert.throws(() => planMigration([{ start: 0, end: 10 }], [{ start: 0, end: 9 }], ["a"]));
  });
});
