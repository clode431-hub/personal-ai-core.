/**
 * Load balancing for Personal AI Core.
 * Distributes requests across multiple servers.
 */

export type LoadBalanceStrategy = "round-robin" | "least-connections" | "random" | "weighted";

export type Server = {
  id: string;
  host: string;
  port: number;
  weight: number;
  connections: number;
  healthy: boolean;
};

export type LoadBalancerConfig = {
  strategy: LoadBalanceStrategy;
  healthCheckInterval: number;
  maxRetries: number;
};

const servers: Server[] = [];
let currentIndex = 0;

export function addServer(server: Server): void {
  servers.push(server);
}

export function removeServer(id: string): boolean {
  const index = servers.findIndex(s => s.id === id);
  if (index === -1) return false;
  servers.splice(index, 1);
  return true;
}

export function getHealthyServers(): Server[] {
  return servers.filter(s => s.healthy);
}

export function selectServer(strategy: LoadBalanceStrategy = "round-robin"): Server | null {
  const healthy = getHealthyServers();
  if (healthy.length === 0) return null;
  
  switch (strategy) {
    case "round-robin":
      currentIndex = (currentIndex + 1) % healthy.length;
      return healthy[currentIndex];
    
    case "least-connections":
      return healthy.reduce((min, s) => s.connections < min.connections ? s : min);
    
    case "random":
      return healthy[Math.floor(Math.random() * healthy.length)];
    
    case "weighted": {
      const totalWeight = healthy.reduce((sum, s) => sum + s.weight, 0);
      let random = Math.random() * totalWeight;
      for (const server of healthy) {
        random -= server.weight;
        if (random <= 0) return server;
      }
      return healthy[0];
    }
    
    default:
      return healthy[0];
  }
}

export function incrementConnections(serverId: string): void {
  const server = servers.find(s => s.id === serverId);
  if (server) server.connections++;
}

export function decrementConnections(serverId: string): void {
  const server = servers.find(s => s.id === serverId);
  if (server && server.connections > 0) server.connections--;
}

export function setServerHealth(serverId: string, healthy: boolean): void {
  const server = servers.find(s => s.id === serverId);
  if (server) server.healthy = healthy;
}

export const LOAD_BALANCE_STRATEGIES: Record<LoadBalanceStrategy, string> = {
  "round-robin": "Последовательное распределение",
  "least-connections": "Сервер с минимумом соединений",
  "random": "Случайный выбор",
  "weighted": "По весу сервера",
};
