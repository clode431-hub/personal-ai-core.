export type ProjectManager =
  | "npm" | "pnpm" | "yarn" | "bun" | "cargo" | "go-modules"
  | "maven" | "gradle" | "composer" | "bundler" | "dotnet"
  | "cmake" | "bazel" | "docker-compose" | "terraform" | "unknown";

export type ProjectEnvironment = {
  managers: ProjectManager[];
  manifests: string[];
  lockfiles: string[];
  reproducible: boolean;
  platformHints: string[];
  warnings: string[];
};

const MANIFESTS: readonly { file: string; manager: ProjectManager; lockfiles: readonly string[] }[] = [
  { file: "package.json", manager: "npm", lockfiles: ["package-lock.json", "npm-shrinkwrap.json"] },
  { file: "pnpm-workspace.yaml", manager: "pnpm", lockfiles: ["pnpm-lock.yaml"] },
  { file: "yarn.lock", manager: "yarn", lockfiles: ["yarn.lock"] },
  { file: "bun.lockb", manager: "bun", lockfiles: ["bun.lockb", "bun.lock"] },
  { file: "Cargo.toml", manager: "cargo", lockfiles: ["Cargo.lock"] },
  { file: "go.mod", manager: "go-modules", lockfiles: ["go.sum"] },
  { file: "pom.xml", manager: "maven", lockfiles: [] },
  { file: "build.gradle", manager: "gradle", lockfiles: ["gradle.lockfile"] },
  { file: "build.gradle.kts", manager: "gradle", lockfiles: ["gradle.lockfile"] },
  { file: "composer.json", manager: "composer", lockfiles: ["composer.lock"] },
  { file: "Gemfile", manager: "bundler", lockfiles: ["Gemfile.lock"] },
  { file: "*.csproj", manager: "dotnet", lockfiles: ["packages.lock.json"] },
  { file: "CMakeLists.txt", manager: "cmake", lockfiles: [] },
  { file: "MODULE.bazel", manager: "bazel", lockfiles: ["MODULE.bazel.lock"] },
  { file: "compose.yaml", manager: "docker-compose", lockfiles: [] },
  { file: "docker-compose.yml", manager: "docker-compose", lockfiles: [] },
  { file: "main.tf", manager: "terraform", lockfiles: [".terraform.lock.hcl"] },
];

function normalize(path: string): string {
  return path.replace(/\\/g, "/").split("/").pop()?.toLowerCase() ?? "";
}

export function detectProjectEnvironment(paths: readonly string[]): ProjectEnvironment {
  const files = paths.map(normalize).filter(Boolean);
  const managers = new Set<ProjectManager>();
  const manifests: string[] = [];
  const lockfiles: string[] = [];
  const platformHints = new Set<string>();
  const warnings: string[] = [];

  for (const entry of MANIFESTS) {
    const found = files.some((file) => entry.file.startsWith("*.") ? file.endsWith(entry.file.slice(1)) : file === entry.file.toLowerCase());
    if (!found) continue;
    managers.add(entry.manager);
    manifests.push(entry.file);
    for (const lock of entry.lockfiles) {
      if (files.includes(lock.toLowerCase())) lockfiles.push(lock);
    }
  }

  if (files.some((file) => file === "podfile" || file === "project.pbxproj" || file.endsWith(".xcworkspace"))) platformHints.add("apple");
  if (files.some((file) => file === "gradlew" || file === "settings.gradle" || file === "settings.gradle.kts")) platformHints.add("jvm-android-or-server");
  if (files.some((file) => file === "cargo.toml" || file === "go.mod" || file.endsWith(".csproj"))) platformHints.add("native-or-server");
  if (files.some((file) => file === "dockerfile" || file === "containerfile")) platformHints.add("container");

  const reproducible = manifests.length > 0 && manifests.every((manifest) => {
    const entry = MANIFESTS.find((item) => item.file === manifest);
    return Boolean(entry && entry.lockfiles.length === 0 || entry?.lockfiles.some((lock) => lockfiles.includes(lock)));
  });
  if (manifests.length > 0 && !reproducible) warnings.push("Не для всех обнаруженных менеджеров зависимостей найден lockfile; воспроизводимость сборки не подтверждена.");
  if (managers.size > 1) warnings.push("Обнаружено несколько систем сборки/зависимостей; нужно определить границы монорепозитория и порядок сборки.");

  return { managers: [...managers], manifests, lockfiles, reproducible, platformHints: [...platformHints], warnings };
}
