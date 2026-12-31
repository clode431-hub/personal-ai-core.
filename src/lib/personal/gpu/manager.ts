/**
 * GPU Worker Manager — бюджетный контроль временных GPU-вычислений.
 * Не создаёт и не оплачивает GPU VM без явного подтверждения владельца.
 */

export const MONTHLY_BUDGET_RUB = 40_000;
export const MAX_PREDICTED_RUB = 35_000;
export const RESERVE_RUB = 5_000;
export const GPU_HOURS_SOFT_LIMIT = 120;

export const DATASPHERE_PRICES = {
  t4: { hour: 168.48, config: "gt4.1", vramGb: 16 },
  t4i: { hour: 234.0, config: "gt4i.1", vramGb: 24 },
  a100_80: { hour: 542.88, config: "g2.1", vramGb: 80 },
} as const;

export const COMPUTE_CLOUD_ESTIMATES = {
  t4i_8c_32r: { hour: 220.0, platform: "standard-v3-t4i", vcpus: 8, ramGb: 32, vramGb: 24 },
} as const;

export const MODEL_PROFILES = {
  "qwen-14b-q4": {
    name: "Qwen2.5-14B-Instruct Q4_K_M",
    approxVramGb: 9.5,
    recommendedGpu: "t4i" as const,
    loraCapable: true,
    notes: "Основной профиль. VRAM требует измерения на реальной карте.",
  },
  "qwen-32b-q4": {
    name: "Qwen2.5-32B-Instruct Q4_K_M",
    approxVramGb: 20.0,
    recommendedGpu: "t4i" as const,
    loraCapable: false,
    notes: "Экспериментальный. Может не поместиться на T4i.",
  },
} as const;

export type GpuId = keyof typeof DATASPHERE_PRICES;

export interface BudgetState {
  month: string;
  spentRub: number;
  gpuHoursUsed: number;
  predictedRub: number;
  lastUpdated: string;
}

export class GPUWorkerManager {
  private state: BudgetState;

  constructor(initial?: Partial<BudgetState>) {
    const now = new Date();
    this.state = {
      month: now.toISOString().slice(0, 7),
      spentRub: 0,
      gpuHoursUsed: 0,
      predictedRub: 0,
      lastUpdated: now.toISOString(),
      ...initial,
    };
  }

  checkBudget(additionalHours = 1, gpu: GpuId = "t4i") {
    const price = DATASPHERE_PRICES[gpu]?.hour ?? 250;
    const cost = additionalHours * price;
    const predictedAfter = this.state.spentRub + cost;
    const allowed = predictedAfter <= MAX_PREDICTED_RUB;
    const warning = predictedAfter > MAX_PREDICTED_RUB * 0.8;

    return {
      allowed,
      warning,
      currentSpent: Math.round(this.state.spentRub * 100) / 100,
      predictedAfter: Math.round(predictedAfter * 100) / 100,
      maxPredicted: MAX_PREDICTED_RUB,
      reserve: RESERVE_RUB,
      gpuHoursUsed: this.state.gpuHoursUsed,
      softLimitHours: GPU_HOURS_SOFT_LIMIT,
      message: allowed ? "OK" : "Превышен лимит прогнозируемых расходов. Требуется согласование.",
    };
  }

  estimateCost(hours: number, gpu: GpuId = "t4i", mode: "datasphere" | "compute" = "datasphere") {
    const rate =
      mode === "datasphere"
        ? DATASPHERE_PRICES[gpu]?.hour ?? 0
        : COMPUTE_CLOUD_ESTIMATES.t4i_8c_32r.hour;
    return {
      hours,
      gpu,
      mode,
      ratePerHour: rate,
      totalRub: Math.round(hours * rate * 100) / 100,
      source: mode === "datasphere" ? "DataSphere" : "Compute Cloud (оценка)",
    };
  }

  recordUsage(hours: number, costRub: number) {
    this.state.gpuHoursUsed += hours;
    this.state.spentRub += costRub;
    this.state.predictedRub = this.state.spentRub;
    this.state.lastUpdated = new Date().toISOString();
  }

  status() {
    return {
      budget: { ...this.state },
      limits: {
        monthly: MONTHLY_BUDGET_RUB,
        maxPredicted: MAX_PREDICTED_RUB,
        reserve: RESERVE_RUB,
        gpuHoursSoft: GPU_HOURS_SOFT_LIMIT,
      },
      prices: { datasphere: DATASPHERE_PRICES, computeCloudEstimates: COMPUTE_CLOUD_ESTIMATES },
      models: MODEL_PROFILES,
      note: "Никакие GPU VM не создаются автоматически. Требуется явное подтверждение владельца.",
    };
  }
}

export const gpuManager = new GPUWorkerManager();
