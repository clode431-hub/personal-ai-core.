/**
 * Redis cluster architectures for Personal AI Core.
 */

export type ClusterMode = "standalone" | "sentinel" | "cluster";

export type ClusterNode = {
  id: string;
  role: "master" | "replica";
  slots?: number[];
  host: string;
  port: number;
};

export type ClusterConfig = {
  mode: ClusterMode;
  nodes: ClusterNode[];
  replicas: number;
  quorum?: number;
};

export const CLUSTER_MODES: Record<ClusterMode, { description: string; features: string[] }> = {
  standalone: {
    description: "Один сервер без репликации",
    features: ["Простота", "Нет отказоустойчивости", "Ограниченная память"],
  },
  sentinel: {
    description: "Мониторинг и автоматический failover",
    features: ["Автоматический failover", "Мониторинг", "Уведомления", "Один master"],
  },
  cluster: {
    description: "Шардирование данных по узлам",
    features: ["16384 слота", "Автоматический failover", "Горизонтальное масштабирование", "Нет multi-key транзакций"],
  },
};

export function calculateSlots(nodeCount: number): number[][] {
  const totalSlots = 16384;
  const slotsPerNode = Math.floor(totalSlots / nodeCount);
  const distribution: number[][] = [];
  
  for (let i = 0; i < nodeCount; i++) {
    const start = i * slotsPerNode;
    const end = i === nodeCount - 1 ? totalSlots - 1 : start + slotsPerNode - 1;
    distribution.push([start, end]);
  }
  
  return distribution;
}

export function getSlotForKey(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 16384;
}

export const CLUSTER_BEST_PRACTICES = [
  "Минимум 3 master узла",
  "Каждый master с replica",
  "Нечётное количество sentinel",
  "Мониторинг памяти и CPU",
  "Регулярные бэкапы",
];
