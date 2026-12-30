/**
 * Pure planning helpers for Redis Cluster slot redistribution.
 * This module does not execute Redis commands or mutate a cluster.
 */
export type SlotRange = { start: number; end: number };
export type MigrationState = "pending" | "migrating" | "completed" | "failed";
export type SlotMigration = { slot: number; sourceNode: string; targetNode: string; state: MigrationState; keysTotal: number; keysMigrated: number };
export const TOTAL_SLOTS = 16384;

function validateRanges(ranges: SlotRange[], label: string): void {
  for (const range of ranges) {
    if (!Number.isInteger(range.start) || !Number.isInteger(range.end) || range.start < 0 || range.end >= TOTAL_SLOTS || range.start > range.end) {
      throw new RangeError(`Invalid ${label} slot range`);
    }
  }
}

function ownerAt(ranges: SlotRange[], slot: number): number {
  return ranges.findIndex(range => slot >= range.start && slot <= range.end);
}

export function calculateRebalance(nodeCount: number, _currentDistribution: SlotRange[]): SlotRange[] {
  if (!Number.isInteger(nodeCount) || nodeCount < 1 || nodeCount > TOTAL_SLOTS) throw new RangeError("Invalid node count");
  const base = Math.floor(TOTAL_SLOTS / nodeCount);
  const remainder = TOTAL_SLOTS % nodeCount;
  const ranges: SlotRange[] = [];
  let start = 0;
  for (let i = 0; i < nodeCount; i++) {
    const size = base + (i < remainder ? 1 : 0);
    ranges.push({ start, end: start + size - 1 });
    start += size;
  }
  return ranges;
}

export function planMigration(current: SlotRange[], target: SlotRange[], nodeIds: string[]): SlotMigration[] {
  validateRanges(current, "current");
  validateRanges(target, "target");
  if (current.length !== nodeIds.length || target.length !== nodeIds.length || nodeIds.length === 0) {
    throw new Error("Each current and target range must map to exactly one node id");
  }
  if (new Set(nodeIds).size !== nodeIds.length || nodeIds.some(id => !id.trim())) throw new Error("Node ids must be unique and non-empty");

  const result: SlotMigration[] = [];
  for (let slot = 0; slot < TOTAL_SLOTS; slot++) {
    const sourceIndex = ownerAt(current, slot);
    const targetIndex = ownerAt(target, slot);
    if (sourceIndex === -1 && targetIndex === -1) continue;
    if (sourceIndex === -1 || targetIndex === -1) throw new Error(`Slot ${slot} is not covered in both distributions`);
    if (sourceIndex !== targetIndex) {
      result.push({ slot, sourceNode: nodeIds[sourceIndex], targetNode: nodeIds[targetIndex], state: "pending", keysTotal: 0, keysMigrated: 0 });
    }
  }
  return result;
}

export function getMigrationProgress(migrations: SlotMigration[]): number {
  if (migrations.length === 0) return 100;
  const completed = migrations.filter(m => m.state === "completed").length;
  return Math.round((completed / migrations.length) * 100);
}

export const MIGRATION_STEPS = [
  "CLUSTER SETSLOT <slot> IMPORTING <source-node-id>",
  "CLUSTER SETSLOT <slot> MIGRATING <target-node-id>",
  "CLUSTER GETKEYSINSLOT и MIGRATE с ограниченным batch",
  "Проверить пустоту исходного слота и завершить CLUSTER SETSLOT NODE",
];
