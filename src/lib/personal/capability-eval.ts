import { languageGuidance, routeTask, systemPrompt, type ModelRole } from "./model-router.ts";

export type CapabilityCheck = {
  id: string;
  area: "routing" | "language" | "prompt-contract";
  passed: boolean;
};

const ROUTE_CASES: Array<{ id: string; input: string; role: ModelRole }> = [
  { id: "chat-natural", input: "Давай обсудим эту идею", role: "chat" },
  { id: "research-web", input: "Найди в интернете свежую документацию по WebGPU", role: "research" },
  { id: "research-forecast", input: "Сделай прогноз по статистическим данным", role: "research" },
  { id: "research-latest-news", input: "Поищи в интернете последние новости", role: "research" },
  { id: "research-fact-check", input: "Найди информацию и проверь актуальность", role: "research" },
  { id: "code-objective-c", input: "Создай приложение на Objective-C", role: "code" },
  { id: "code-powershell", input: "Напиши скрипт на PowerShell", role: "code" },
  { id: "code-terraform", input: "Создай Terraform инфраструктуру", role: "code" },
  { id: "code-kubernetes", input: "Подготовь Kubernetes manifests", role: "code" },
  { id: "code-c", input: "Напиши C programming module", role: "code" },
  { id: "hardware-rtl", input: "Создай RTL процессора на SystemVerilog", role: "hardware" },
  { id: "code-python", input: "Напиши программу на Python", role: "code" },
  { id: "code-typescript", input: "Создай backend на TypeScript", role: "code" },
  { id: "code-csharp", input: "Разработай сервис на C#", role: "code" },
  { id: "code-php", input: "Напиши приложение на PHP", role: "code" },
  { id: "code-ruby", input: "Создай приложение на Ruby", role: "code" },
  { id: "code-dart", input: "Напиши приложение на Dart", role: "code" },
  { id: "code-r", input: "Напиши анализ на R", role: "code" },
  { id: "code-matlab", input: "Реализуй расчёт в MATLAB", role: "code" },
  { id: "code-scala", input: "Создай сервис на Scala", role: "code" },
  { id: "code-elixir", input: "Создай приложение на Elixir", role: "code" },
  { id: "code-haskell", input: "Напиши функцию на Haskell", role: "code" },
  { id: "code-lua", input: "Напиши скрипт на Lua", role: "code" },
  { id: "code-perl", input: "Напиши утилиту на Perl", role: "code" },
  { id: "code-zig", input: "Напиши программу на Zig", role: "code" },
  { id: "code-solidity", input: "Создай контракт на Solidity", role: "code" },
  { id: "code-assembly", input: "Напиши модуль на Assembly", role: "code" },
  { id: "code-bash", input: "Создай Bash shell script", role: "code" },
  { id: "code-html", input: "Создай HTML5 страницу", role: "code" },
  { id: "code-css", input: "Сделай CSS3 стили", role: "code" },
  { id: "code-matlab", input: "Реализуй расчёт в MATLAB", role: "code" },
  { id: "code-r-statistics", input: "Сделай статистический анализ на R", role: "code" },
  { id: "game-godot", input: "Создай игру на Godot", role: "code" },
  { id: "game-unity", input: "Создай игру на Unity", role: "code" },
  { id: "game-unreal", input: "Создай игру на Unreal Engine", role: "code" },
];

const LANGUAGE_CASES: Array<{ id: string; input: string; expected: RegExp }> = [
  { id: "python-guidance", input: "Python", expected: /type hints/ },
  { id: "cpp-guidance", input: "C++", expected: /C\+\+20/ },
  { id: "java-guidance", input: "Java", expected: /JVM/ },
  { id: "csharp-guidance", input: "C#", expected: /nullable reference types/ },
  { id: "flutter-guidance", input: "Flutter", expected: /null safety/ },
  { id: "solidity-guidance", input: "Solidity", expected: /reentrancy protection/ },
  { id: "assembly-guidance", input: "Assembly", expected: /ISA, ABI/ },
  { id: "bash-guidance", input: "Bash", expected: /Bash 5\+/ },
  { id: "html-guidance", input: "HTML5", expected: /семантический HTML5/ },
  { id: "css-guidance", input: "CSS3", expected: /mobile-first responsive layout/ },
  { id: "systemverilog-guidance", input: "SystemVerilog", expected: /synthesizable RTL and testbench/ },
  { id: "r-guidance", input: "R", expected: /воспроизводимый анализ/ },
  { id: "matlab-guidance", input: "MATLAB", expected: /численных методов/ },
  { id: "objective-c-guidance", input: "Objective-C", expected: /ARC/ },
  { id: "powershell-guidance", input: "PowerShell", expected: /Pester/ },
  { id: "terraform-guidance", input: "Terraform", expected: /remote state locking/ },
  { id: "kubernetes-guidance", input: "Kubernetes", expected: /readiness probes/ },
  { id: "c-guidance", input: "C programming", expected: /C17\/C23/ },
];

export function runCapabilityEval(): CapabilityCheck[] {
  const checks: CapabilityCheck[] = [];
  for (const item of ROUTE_CASES) {
    checks.push({
      id: item.id,
      area: "routing",
      passed: routeTask(item.input).role === item.role,
    });
  }
  for (const item of LANGUAGE_CASES) {
    checks.push({
      id: item.id,
      area: "language",
      passed: item.expected.test(languageGuidance(item.input)),
    });
  }
  const codePrompt = systemPrompt("code");
  const researchPrompt = systemPrompt("research");
  const chatPrompt = systemPrompt("chat");
  const hardwarePrompt = systemPrompt("hardware");
  const promptChecks: Array<{ id: string; passed: boolean }> = [
    { id: "code-requires-tests", passed: /тесты/.test(codePrompt) },
    { id: "code-covers-media-honestly", passed: /не утверждай, что создал медиафайл/i.test(codePrompt) },
    { id: "code-calibrates-forecasts", passed: /неопределённость и confidence/.test(codePrompt) },
    { id: "research-requires-primary-sources", passed: /первоисточник/.test(researchPrompt) },
    { id: "chat-preserves-context", passed: /историю диалога/.test(chatPrompt) },
    { id: "base-prompt-calibrates-model-capability", passed: /не заявляй равенство или превосходство/i.test(chatPrompt) && /фактически подключённой моделью/i.test(chatPrompt) },
    { id: "base-prompt-does-not-overclaim-tools", passed: /Генерация исходников не означает создание, запуск, сборку или проверку/i.test(chatPrompt) },
    { id: "chat-media-honesty", passed: /не описывай изображение, которое не получил/i.test(chatPrompt) },
    { id: "chat-forecast-calibration", passed: /неопределённость/.test(chatPrompt) && /ретроспективной проверки/.test(chatPrompt) },
    { id: "code-ecosystem-architecture", passed: /API-контракты/.test(codePrompt) && /резервное копирование/.test(codePrompt) },
    { id: "hardware-separates-simulation", passed: /не называй симуляцию синтезом/i.test(hardwarePrompt) },
  ];
  for (const item of promptChecks) {
    checks.push({ id: item.id, area: "prompt-contract", passed: item.passed });
  }
  return checks;
}

export function summarizeCapabilityEval(checks = runCapabilityEval()) {
  const failed = checks.filter((item) => !item.passed).map((item) => item.id);
  const areas = [...new Set(checks.map((item) => item.area))];
  const byArea = Object.fromEntries(areas.map((area) => {
    const group = checks.filter((item) => item.area === area);
    const passedInArea = group.filter((item) => item.passed).length;
    return [area, {
      passed: passedInArea,
      total: group.length,
      score: group.length ? passedInArea / group.length : 0,
      failed: group.filter((item) => !item.passed).map((item) => item.id),
    }];
  })) as Record<CapabilityCheck["area"], { passed: number; total: number; score: number; failed: string[] }>;
  return {
    passed: checks.length - failed.length,
    total: checks.length,
    score: checks.length ? (checks.length - failed.length) / checks.length : 0,
    byArea,
    failed,
  };
}
