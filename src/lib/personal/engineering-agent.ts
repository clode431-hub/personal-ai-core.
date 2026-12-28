export type EngineeringDomain = "software" | "operating_system" | "hardware" | "research" | "general";
export type EngineeringPhase = "requirements" | "research" | "design" | "implementation" | "verification" | "packaging";

export type EngineeringPlan = {
  domain: EngineeringDomain;
  goal: string;
  phases: EngineeringPhase[];
  deliverables: string[];
  verification: string[];
  caveats: string[];
};

const COMMON_PHASES: EngineeringPhase[] = [
  "requirements", "design", "implementation", "verification", "packaging",
];

export function classifyEngineeringDomain(input: string): EngineeringDomain {
  if (/(процессор|чип|схемотехник|fpga|systemverilog|verilog|rtl|микроархитектур)/i.test(input)) return "hardware";
  if (/(операционн(?:ая|ую) систем|\\bос\\b|ядро linux|bootloader|драйвер|kernel)/i.test(input)) return "operating_system";
  if (/(найди в интернете|поищи в интернете|исследуй|источники|актуальн|свежие данные|research)/i.test(input)) return "research";
  if (/(создай|разработай|напиши|собери|реализуй|программ|приложени|сайт|игр|компилятор|код)/i.test(input)) return "software";
  return "general";
}

export function createEngineeringPlan(input: string): EngineeringPlan {
  const goal = input.trim().slice(0, 2_000);
  const domain = classifyEngineeringDomain(goal);
  const phases = domain === "research" ? ["requirements", "research", "verification", "packaging"] as EngineeringPhase[]
    : domain === "general" ? ["requirements", "design"] as EngineeringPhase[] : [...COMMON_PHASES];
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
    software: ["Generated source is not a working application until built and tested."],
    operating_system: ["A bootable educational kernel is not Windows 10 and does not imply Windows compatibility."],
    hardware: ["RTL simulation is not silicon fabrication; Android support requires a complete compatible SoC platform and software stack."],
    research: ["Live search requires a configured search provider and network access."],
    general: ["The plan does not claim that external actions have already run."],
  };
  return { domain, goal, phases, deliverables: deliverables[domain], verification: verification[domain], caveats: caveats[domain] };
}

export function formatEngineeringPlan(plan: EngineeringPlan): string {
  return [
    `Инженерный режим: ${plan.domain}`,
    `Цель: ${plan.goal}`,
    "", "Этапы:",
    ...plan.phases.map((phase, index) => `${index + 1}. ${phase}`),
    "", "Ожидаемые артефакты:",
    ...plan.deliverables.map((item) => `- ${item}`),
    "", "Критерии проверки:",
    ...plan.verification.map((item) => `- ${item}`),
    "", "Ограничения:",
    ...plan.caveats.map((item) => `- ${item}`),
  ].join("\n");
}