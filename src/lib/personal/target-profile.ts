export type CpuArchitecture = "arm64" | "x86_64" | "riscv64" | "wasm32" | "unknown";
export type TargetOperatingSystem = "ios" | "android" | "linux" | "windows" | "macos" | "web" | "bare-metal" | "unknown";
export type GpuBackend = "metal" | "cuda" | "rocm" | "vulkan" | "webgpu" | "opencl" | "none" | "unknown";

export type TargetProfile = {
  architecture: CpuArchitecture;
  operatingSystem: TargetOperatingSystem;
  gpuBackend: GpuBackend;
  memoryMb: number | null;
  optimization: "debug" | "balanced" | "release" | "size" | "unknown";
  confidence: "explicit" | "inferred" | "unspecified";
  unresolved: string[];
};

export type TargetProfileInput = {
  architecture?: CpuArchitecture;
  operatingSystem?: TargetOperatingSystem;
  gpuBackend?: GpuBackend;
  memoryMb?: number;
  optimization?: TargetProfile["optimization"];
};

export function resolveTargetProfile(input: string, overrides: TargetProfileInput = {}): TargetProfile {
  const value = input.toLowerCase();
  const detectedArchitecture: CpuArchitecture =
    /\\b(arm64|aarch64)\\b/.test(value) ? "arm64" :
    /\\b(x86[_ -]?64|amd64)\\b/.test(value) ? "x86_64" :
    /\\b(risc-v|riscv64)\\b/.test(value) ? "riscv64" :
    /\\bwasm32\\b|webassembly/.test(value) ? "wasm32" : "unknown";
  const detectedOS: TargetOperatingSystem =
    /ios|iphone|ipad/.test(value) ? "ios" :
    /android/.test(value) ? "android" :
    /windows|win32/.test(value) ? "windows" :
    /macos|mac os|darwin/.test(value) ? "macos" :
    /linux|ubuntu|debian/.test(value) ? "linux" :
    /browser|web\\s*(app|assembly|platform)/.test(value) ? "web" :
    /bare.?metal|без операционной системы/.test(value) ? "bare-metal" : "unknown";
  const detectedGpu: GpuBackend =
    /metal( api| shader| backend)?/.test(value) ? "metal" :
    /cuda/.test(value) ? "cuda" :
    /rocm|hip backend/.test(value) ? "rocm" :
    /vulkan/.test(value) ? "vulkan" :
    /webgpu|wgsl/.test(value) ? "webgpu" :
    /opencl/.test(value) ? "opencl" :
    /cpu.?only|без gpu|no gpu/.test(value) ? "none" : "unknown";
  const explicit = Object.keys(overrides).length > 0;
  const inferred = detectedArchitecture !== "unknown" || detectedOS !== "unknown" || detectedGpu !== "unknown";
  const architecture = overrides.architecture ?? detectedArchitecture;
  const operatingSystem = overrides.operatingSystem ?? detectedOS;
  const gpuBackend = overrides.gpuBackend ?? detectedGpu;
  const memoryMb = overrides.memoryMb !== undefined && Number.isFinite(overrides.memoryMb) && overrides.memoryMb > 0 ? Math.floor(overrides.memoryMb) : null;
  const optimization = overrides.optimization ?? (/release|production|релиз/.test(value) ? "release" : /debug|отладк/.test(value) ? "debug" : /минимальн.*размер|smallest binary|size optimized/.test(value) ? "size" : "unknown");
  const unresolved = [
    ...(architecture === "unknown" ? ["CPU architecture"] : []),
    ...(operatingSystem === "unknown" ? ["operating system"] : []),
    ...(gpuBackend === "unknown" ? ["GPU backend"] : []),
    ...(memoryMb === null ? ["memory budget"] : []),
    ...(optimization === "unknown" ? ["optimization target"] : []),
  ];
  return {
    architecture,
    operatingSystem,
    gpuBackend,
    memoryMb,
    optimization,
    confidence: explicit ? "explicit" : inferred ? "inferred" : "unspecified",
    unresolved,
  };
}

export function formatTargetProfile(profile: TargetProfile): string {
  return [
    `Target: ${profile.operatingSystem} / ${profile.architecture}`,
    `GPU: ${profile.gpuBackend}; memory budget: ${profile.memoryMb === null ? "not specified" : `${profile.memoryMb} MB`}`,
    `Optimization: ${profile.optimization}; confidence: ${profile.confidence}`,
    ...(profile.unresolved.length ? [`Unresolved target parameters: ${profile.unresolved.join(", ")}`] : []),
  ].join("\\n");
}
