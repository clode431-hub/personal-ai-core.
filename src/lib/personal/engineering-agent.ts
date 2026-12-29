import { detectToolchainLanguage, getToolchainSpec } from "./toolchain-registry.ts";
import { detectEngineeringTools } from "./engineering-tool-registry.ts";
import { detectProjectEnvironment, type ProjectEnvironment } from "./project-environment.ts";
import { detectSpecializedLanguages } from "./specialized-language-registry.ts";
import { formatTargetProfile, resolveTargetProfile, type TargetProfile } from "./target-profile.ts";
export type EngineeringDomain = "software" | "operating_system" | "hardware" | "research" | "general";
export type EngineeringPhase = "requirements" | "research" | "design" | "implementation" | "verification" | "packaging";
export type EngineeringPlan = { domain: EngineeringDomain; goal: string; phases: EngineeringPhase[]; deliverables: string[]; verification: string[]; caveats: string[]; truncated: boolean; toolchain: { language: string; displayName: string; minimumVersion: string } | null; engineeringTools: { id: string; name: string; purpose: string }[]; projectEnvironment: ProjectEnvironment; specializedLanguages: { id: string; name: string; category: string; validationTool: string | null; purpose: string }[]; targetProfile: TargetProfile };
const COMMON_PHASES: EngineeringPhase[] = ["requirements", "design", "implementation", "verification", "packaging"];
const PHASE_LABEL: Record<EngineeringPhase, string> = { requirements: "требования", research: "исследование", design: "проектирование", implementation: "реализация", verification: "проверка", packaging: "упаковка" };
export function classifyEngineeringDomain(input: string): EngineeringDomain {
  if (/(процессор|чип|схемотехник|fpga|systemverilog|verilog|rtl|микроархитектур|ардуино|arduino|esp32|stm32|raspberry\s*pi|микроконтроллер|\bpcb\b|плат[ауы]|печатн)/i.test(input)) return "hardware";
  if (/(операционн[а-яё]*\s+систем|операционк|\bос\b|ядро\s+linux|bootloader|драйвер|kernel)/i.test(input)) return "operating_system";
  if (/(найди в интернете|поищи в интернете|исследуй|источник\w*|документац\w*|research)/i.test(input)) return "research";
  if (/(создай|разработай|напиши|собери|реализуй|программ|приложени|сайт|игр|компилятор|код)/i.test(input)) return "software";
  return "general";
}
export function createEngineeringPlan(input: string, projectFiles: readonly string[] = []): EngineeringPlan {
  const trimmed = input.trim();
  const goal = trimmed.slice(0, 2_000);
  const domain = classifyEngineeringDomain(goal);
  const phases = domain === "research" ? ["requirements", "research", "verification", "packaging"] as EngineeringPhase[] : domain === "general" ? ["requirements", "design"] as EngineeringPhase[] : [...COMMON_PHASES];
  const deliverables: Record<EngineeringDomain, string[]> = {
    software: ["Технические требования и критерии приёмки", "Архитектура и исходный код проекта", "Автоматизированные тесты и сборка", "Архив проекта, manifest и отчёт проверки"],
    operating_system: ["Спецификация целевой архитектуры и boot protocol", "Исходники bootloader/kernel, linker script и конфигурация сборки", "QEMU boot test, serial log и тесты подсистем", "Образ загрузки и отчёт совместимости"],
    hardware: ["Спецификация ISA и микроархитектуры", "Synthesizable RTL и reference model", "Testbench, directed/random tests и simulation logs", "Lint/synthesis/timing reports и ограничения целевой FPGA"],
    research: ["План поисковых запросов", "Список источников с URL и датами", "Сверка утверждений и противоречий", "Выводы с цитатами и уровнем уверенности"],
    general: ["Уточнённая цель", "План и критерии готовности"],
  };
  const verification: Record<EngineeringDomain, string[]> = {
    software: ["Typecheck, lint, tests and production build must return successful exit codes", "No path traversal, secret leakage or unreviewed destructive commands"],
    operating_system: ["Image boots in the declared emulator/target and emits an observable boot log", "Kernel claims are limited to implemented and tested subsystems"],
    hardware: ["RTL compiles and simulation assertions pass", "Synthesis and timing are reported only when their tools actually ran"],
    research: ["Every material factual claim maps to a retrieved source", "Conflicts and missing evidence are explicit"],
    general: ["Unknowns and assumptions are stated; no execution is implied"],
  };
  const caveats: Record<EngineeringDomain, string[]> = {
    software: ["Generated source is not a working application until built and tested.", "The current in-app runner does not execute generated code; an isolated container/VM runner is required."],
    operating_system: ["A bootable educational kernel is not Windows 10 and does not imply Windows compatibility.", "The current runner does not execute QEMU boot tests or native kernel builds."],
    hardware: ["RTL simulation is not silicon fabrication; Android support requires a complete compatible SoC platform and software stack.", "The current runner does not execute RTL simulation, synthesis or timing analysis."],
    research: ["Live search requires a configured search provider and network access."],
    general: ["The plan does not claim that external actions have already run."],
  };
  const detectedLanguage = detectToolchainLanguage(goal);
  const detectedToolchain = detectedLanguage ? getToolchainSpec(detectedLanguage) : null;
  return {
    domain, goal, phases, deliverables: deliverables[domain], verification: verification[domain],
    caveats: caveats[domain], truncated: trimmed.length > 2_000,
    engineeringTools: detectEngineeringTools(goal).map(({ id, name, purpose }) => ({ id, name, purpose })),
    projectEnvironment: detectProjectEnvironment(projectFiles),
    specializedLanguages: detectSpecializedLanguages(`${goal} ${projectFiles.join(" ")}`).map(({ id, name, category, validationTool, purpose }) => ({ id, name, category, validationTool, purpose })),
    targetProfile: resolveTargetProfile(`${goal} ${projectFiles.join(" ")}`),
    toolchain: detectedToolchain ? {
      language: detectedToolchain.language,
      displayName: detectedToolchain.displayName,
      minimumVersion: detectedToolchain.minimumVersion,
    } : null,
  };
}
export function formatEngineeringPlan(plan: EngineeringPlan): string {
  return [
    `Инженерный режим: ${plan.domain}`,
    `Цель: ${plan.goal}${plan.truncated ? " (описание обрезано до 2000 символов)" : ""}`,
    ...(plan.toolchain ? [`Toolchain: ${plan.toolchain.displayName} (${plan.toolchain.minimumVersion}; id: ${plan.toolchain.language})`] : []),
    ...(plan.engineeringTools.length ? [`Инструменты проекта: ${plan.engineeringTools.map((tool) => `${tool.name} — ${tool.purpose}`).join("; ")}`] : []),
     `Target profile: ${formatTargetProfile(plan.targetProfile)}`,
    ...(plan.specializedLanguages.length ? [`Специализированные технологии: ${plan.specializedLanguages.map((item) => `${item.name} (${item.category}; проверка: ${item.validationTool ?? "инструмент не задан"})`).join("; ")}`] : []),
    ...(plan.projectEnvironment.manifests.length ? [`Конфигурация проекта: ${plan.projectEnvironment.managers.join(", ")}; lockfiles: ${plan.projectEnvironment.lockfiles.join(", ") || "не найдены"}; воспроизводимость: ${plan.projectEnvironment.reproducible ? "подтверждена по найденным lockfile" : "не подтверждена"}`, ...plan.projectEnvironment.warnings.map((warning) => `- ${warning}`)] : []),
    "", "Этапы:",
    ...plan.phases.map((phase, index) => `${index + 1}. ${PHASE_LABEL[phase]}`),
    "", "Ожидаемые артефакты:",
    ...plan.deliverables.map((item) => `- ${item}`),
    "", "Критерии проверки:",
    ...plan.verification.map((item) => `- ${item}`),
    "", "Ограничения:",
    ...plan.caveats.map((item) => `- ${item}`),
  ].join("\n");
}