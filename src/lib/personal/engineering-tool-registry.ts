export type EngineeringToolCategory = "build" | "container" | "orchestration" | "infrastructure" | "webassembly" | "gpu" | "hardware" | "emulation";

export type EngineeringToolSpec = {
  id: string;
  name: string;
  category: EngineeringToolCategory;
  platforms: readonly ("linux" | "macos" | "windows")[];
  purpose: string;
  projectFiles: readonly string[];
  commands: readonly { label: string; executable: string; args: readonly string[] }[];
  requiresProjectConfiguration: boolean;
};

const ALL = ["linux", "macos", "windows"] as const;
const UNIX = ["linux", "macos"] as const;

const SPECS: readonly EngineeringToolSpec[] = [
  { id: "cmake", name: "CMake", category: "build", platforms: ALL, purpose: "Configure cross-platform native builds", projectFiles: ["CMakeLists.txt", "CMakePresets.json"], commands: [{ label: "configure", executable: "cmake", args: ["-S", ".", "-B", "build"] }, { label: "build", executable: "cmake", args: ["--build", "build", "--parallel"] }], requiresProjectConfiguration: true },
  { id: "make", name: "GNU Make", category: "build", platforms: UNIX, purpose: "Run declarative Makefile targets", projectFiles: ["Makefile", "makefile"], commands: [{ label: "dry-run", executable: "make", args: ["-n"] }], requiresProjectConfiguration: true },
  { id: "ninja", name: "Ninja", category: "build", platforms: ALL, purpose: "Execute fast incremental build graphs", projectFiles: ["build.ninja"], commands: [{ label: "targets", executable: "ninja", args: ["-t", "targets"] }], requiresProjectConfiguration: true },
  { id: "bazel", name: "Bazel", category: "build", platforms: ALL, purpose: "Reproducible multi-language builds and tests", projectFiles: ["MODULE.bazel", "WORKSPACE", "BUILD"], commands: [{ label: "query", executable: "bazel", args: ["query", "//..."] }, { label: "test", executable: "bazel", args: ["test", "//..."] }], requiresProjectConfiguration: true },
  { id: "docker", name: "Docker", category: "container", platforms: ALL, purpose: "Build and run OCI containers", projectFiles: ["Dockerfile", "compose.yaml", "docker-compose.yml"], commands: [{ label: "validate-compose", executable: "docker", args: ["compose", "config", "--quiet"] }, { label: "build", executable: "docker", args: ["build", "."] }], requiresProjectConfiguration: true },
  { id: "podman", name: "Podman", category: "container", platforms: ALL, purpose: "Daemonless OCI container workflows", projectFiles: ["Containerfile", "podman-compose.yml"], commands: [{ label: "version", executable: "podman", args: ["version"] }], requiresProjectConfiguration: true },
  { id: "kubernetes", name: "Kubernetes", category: "orchestration", platforms: ALL, purpose: "Deploy and manage container workloads", projectFiles: ["deployment.yaml", "kustomization.yaml"], commands: [{ label: "validate-client", executable: "kubectl", args: ["version", "--client"] }, { label: "diff", executable: "kubectl", args: ["diff", "-f", "."] }], requiresProjectConfiguration: true },
  { id: "terraform", name: "Terraform", category: "infrastructure", platforms: ALL, purpose: "Provision infrastructure declaratively", projectFiles: ["main.tf", "terraform.tf"], commands: [{ label: "validate", executable: "terraform", args: ["validate"] }, { label: "plan", executable: "terraform", args: ["plan", "-input=false"] }], requiresProjectConfiguration: true },
  { id: "opentofu", name: "OpenTofu", category: "infrastructure", platforms: ALL, purpose: "Open-source infrastructure as code", projectFiles: ["main.tf", "tofu.tf"], commands: [{ label: "validate", executable: "tofu", args: ["validate"] }, { label: "plan", executable: "tofu", args: ["plan", "-input=false"] }], requiresProjectConfiguration: true },
  { id: "helm", name: "Helm", category: "orchestration", platforms: ALL, purpose: "Package and validate Kubernetes applications", projectFiles: ["Chart.yaml", "values.yaml"], commands: [{ label: "lint", executable: "helm", args: ["lint", "."] }, { label: "template", executable: "helm", args: ["template", "release", "."] }], requiresProjectConfiguration: true },
  { id: "wasm", name: "WebAssembly", category: "webassembly", platforms: ALL, purpose: "Compile portable sandboxed modules", projectFiles: ["*.wasm", "Cargo.toml", "package.json"], commands: [{ label: "inspect", executable: "wasm-tools", args: ["validate"] }], requiresProjectConfiguration: true },
  { id: "cuda", name: "CUDA", category: "gpu", platforms: UNIX, purpose: "Develop NVIDIA GPU compute kernels", projectFiles: ["*.cu", "CMakeLists.txt"], commands: [{ label: "compiler-version", executable: "nvcc", args: ["--version"] }], requiresProjectConfiguration: true },
  { id: "opencl", name: "OpenCL", category: "gpu", platforms: ALL, purpose: "Portable heterogeneous compute", projectFiles: ["*.cl"], commands: [{ label: "platform-info", executable: "clinfo", args: [] }], requiresProjectConfiguration: true },
  { id: "verilator", name: "Verilator", category: "hardware", platforms: ALL, purpose: "Lint and compile SystemVerilog RTL", projectFiles: ["*.sv", "*.v"], commands: [{ label: "lint", executable: "verilator", args: ["--lint-only", "--Wall"] }], requiresProjectConfiguration: true },
  { id: "yosys", name: "Yosys", category: "hardware", platforms: UNIX, purpose: "Synthesize digital hardware designs", projectFiles: ["*.v", "*.sv"], commands: [{ label: "version", executable: "yosys", args: ["-V"] }], requiresProjectConfiguration: true },
  { id: "qemu", name: "QEMU", category: "emulation", platforms: ALL, purpose: "Emulate target systems for OS and firmware tests", projectFiles: ["*.elf", "*.bin", "*.iso"], commands: [{ label: "version", executable: "qemu-system-x86_64", args: ["--version"] }], requiresProjectConfiguration: true },
];

const PATTERNS: readonly [string, RegExp][] = [
  ["cmake", /\bcmake\b|cmakelists\.txt/i], ["make", /\bgnu make\b|\bmakefile\b/i],
  ["ninja", /\bninja build\b|\bbuild\.ninja\b/i], ["bazel", /\bbazel\b/i],
  ["docker", /\bdocker\b|\bcontainerfile\b/i], ["podman", /\bpodman\b/i],
  ["kubernetes", /\bkubernetes\b|\bk8s\b|\bkubectl\b/i], ["terraform", /\bterraform\b/i],
  ["opentofu", /\bopentofu\b|\btofu\b/i], ["helm", /\bhelm chart\b|\bhelm\b/i],
  ["wasm", /\bwebassembly\b|\bwasm\b/i], ["cuda", /\bcuda\b|\bnvcc\b/i],
  ["opencl", /\bopencl\b/i], ["verilator", /\bverilator\b/i],
  ["yosys", /\byosys\b/i], ["qemu", /\bqemu\b/i],
];

export function listEngineeringTools(): readonly EngineeringToolSpec[] {
  return SPECS;
}

export function getEngineeringTool(id: string): EngineeringToolSpec | null {
  return SPECS.find((spec) => spec.id === id.toLowerCase()) ?? null;
}

export function detectEngineeringTools(input: string): EngineeringToolSpec[] {
  return PATTERNS
    .filter(([, pattern]) => pattern.test(input))
    .map(([id]) => getEngineeringTool(id))
    .filter((spec): spec is EngineeringToolSpec => spec !== null);
}
