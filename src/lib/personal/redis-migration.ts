/**
 * Redis slot redistribution for Personal AI Core.
 * Slot migration and rebalancing mechanisms.
 */

export type SlotRange = {
  start: number;
  end: number;
};

export type MigrationState = "pending" | "migrating" | "completed" | "failed";

export type SlotMigration = {
  slot: number;
  sourceNode: string;
  targetNode: string;
  state: MigrationState;
  keysTotal: number;
  keysMigrated: number;
};

export const TOTAL_SLOTS = 16384;

export function calculateRebalance(nodeCount: number, currentDistribution: SlotRange[]): SlotRange[] {
  const slotsPerNode = Math.floor(TOTAL_SLOTS / nodeCount);
  const newDistribution: SlotRange[] = [];
  
  for (let i = 0; i < nodeCount; i++) {
    const start = i * slotsPerNode;
    const end = i === nodeCount - 1 ? TOTAL_SLOTS - 1 : start + slotsPerNode - 1;
    newDistribution.push({ start, end });
  }
  
  return newDistribution;
}

export function planMigration(
  current: SlotRange[],
  target: SlotRange[],
  nodeIds: string[]
): SlotMigration[] {
  const migrations: SlotMigration[] = [];
  
  for (let i = 0; i < current.length; i++) {
    const curr = current[i];
    const tgt = target[i];
    
    if (curr.start !== tgt.start || curr.end !== tgt.end) {
      const slotsToMove = Math.abs((curr.end - curr.start) - (tgt.end - tgt.start));
      for (let s = 0; s < slotsToMove && s < 10; s++) {
        migrations.push({
          slot: curr.start + s,
          sourceNode: nodeIds[i],
          targetNode: nodeIds[(i + 1) % nodeIds.length],
          state: "pending",
          keysTotal: 0,
          keysMigrated: 0,
        });
      }
    }
  }
  
  return migrations;
}

export function getMigrationProgress(migrations: SlotMigration[]): number {
  if (migrations.length === 0) return 100;
  const completed = migrations.filter(m => m.state === "completed").length;
  return Math.round((completed / migrations.length) * 100);
}

export const MIGRATION_STEPS = [
  "SETSLOT MIGRATING — пометить слот как мигрирующий",
  "GETKEYSINSLOT — получить ключи слота",
  "MIGRATE — перенести ключи на целевой узел",
  "SETSLOT NODE — завершить миграцию",
];
