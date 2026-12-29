import { getToolchainSpec, toolchainCapabilities, type ToolchainCommand } from "./toolchain-registry.ts";

export type ToolchainPlatform = "linux" | "macos" | "windows" | "web";
export type ToolchainPlanStatus =
  | "unknown_language"
  | "unsupported_platform"
  | "unsupported_project_type"
  | "requires_project_configuration"
  | "metadata_only";

export type ToolchainPlan = {
  language: string;
  platform: ToolchainPlatform;
  projectType: string;
  status: ToolchainPlanStatus;
  runtime: string | null;
  minimumVersion: string | null;
  commands: {
    version: ToolchainCommand | null;
    syntaxCheck: ToolchainCommand | null;
    build: ToolchainCommand | null;
    test: ToolchainCommand | null;
  };
  notes: string[];
  executable: false;
};

/**
 * Resolve descriptive toolchain metadata for a target project.
 * This function never starts processes and never treats argv metadata as permission to execute.
 */
export function resolveToolchainPlan(
  language: string,
  platform: ToolchainPlatform,
  projectType: string,
): ToolchainPlan {
  const spec = getToolchainSpec(language);
  const emptyCommands = { version: null, syntaxCheck: null, build: null, test: null };
  if (!spec) {
    return {
      language, platform, projectType, status: "unknown_language",
      runtime: null, minimumVersion: null, commands: emptyCommands,
      notes: ["Язык отсутствует в реестре поддерживаемых toolchain."],
      executable: false,
    };
  }

  const base = {
    language: spec.language,
    platform,
    projectType,
    runtime: spec.runtime,
    minimumVersion: spec.minimumVersion,
    commands: {
      version: spec.versionCommand,
      syntaxCheck: spec.syntaxCheck,
      build: spec.build,
      test: spec.test,
    },
    notes: [...spec.notes],
    executable: false as const,
  };

  if (!spec.platforms.includes(platform)) {
    return { ...base, status: "unsupported_platform", notes: [...base.notes, "Для выбранной платформы поддержка не заявлена."] };
  }
  if (!spec.projectTypes.includes(projectType)) {
    return { ...base, status: "unsupported_project_type", notes: [...base.notes, "Тип проекта отсутствует в списке поддерживаемых для этого toolchain."] };
  }

  const capabilities = toolchainCapabilities(spec.language);
  return {
    ...base,
    status: capabilities?.requiresProjectConfiguration ? "requires_project_configuration" : "metadata_only",
  };
}
