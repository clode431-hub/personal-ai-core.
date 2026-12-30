import { planReply, retrieveMemories, type Memory } from "../ultra/mind.ts";
import { parseConversion } from "../ultra/units.ts";
import { parseDateRequest } from "../ultra/dates.ts";
import { parseAverage, parsePercent } from "../ultra/calc.ts";
import { outOfScope, searchQuery, wantsSearch } from "../ultra/web.ts";
import { buildStarter, wantsBuild } from "../ultra/builder.ts";
import { buildProject, formatProject, wantsProject } from "./coding-agent.ts";
import { buildLanguageProject } from "./language-lab.ts";
import { buildAdvancedLanguageProject } from "./advanced-language-lab.ts";
import { buildCompilerProject, wantsCompiler } from "./compiler.ts";
import { buildOsProject, wantsOs } from "./os-kernel.ts";
import { formatResearch, planResearch, wantsResearch } from "./research-agent.ts";
import { chainCountable, formatChain } from "./chain.ts";
import { runToolWithPolicy } from "./tool-policy.ts";
import { reflect } from "./reflect.ts";
import { withSources } from "./compose.ts";
import { classifyTask } from "./reasoning.ts";
import { createTaskPlan, type TaskPlan } from "./task-plan.ts";
import { safetyBlockRequest } from "./safety-block.ts";
import { addExample, createEmptyStore, type LearningStore } from "./self-learning.ts";
import { buildProduct, parseProductRequest } from "./product-builder.ts";
import { generateContent } from "./content-generator.ts";
import { generateProjectStructure } from "./project-structure.ts";
import { generateApiEndpoint } from "./api-generator.ts";
import { generateSchema } from "./schema-generator.ts";
import { generateCli } from "./cli-generator.ts";
import { generateTest } from "./test-generator.ts";
import { remember, searchMemory } from "./memory-search.ts";
import { detectLanguage, replyGuidance } from "./languages.ts";
import { plan as createActionPlan } from "./planner.ts";

export type Source = {
  kind: "memory" | "tool" | "library";
  id?: string;
  text: string;
};

export type OrchestratedTurn = {
  text: string;
  via: "инструмент" | "память" | "библиотека" | "ядро";
  mode: ReturnType<typeof classifyTask>;
  plan: TaskPlan;
  requestedChecks: string[];
  completedChecks: import("./reflect.ts").CompletedCheck[];
  warnings: string[];
  sources: Source[];
  neuralUser: string | null;
  neuralContext?: string;
  learningStore?: LearningStore;
};

function wantsTime(question: string): boolean {
  return /который час|сколько времени|какая сегодня|какое сегодня|какая дата|what time|today'?s date/i.test(
    question,
  );
}

function mathExpression(question: string): string | null {
  const named = question.match(/(?:посчитай|вычисли|сколько будет|calculate)\s+(.+)/i);
  const candidate = named?.[1] ?? (/^[\d\s.+*/()%−×÷-]+$/.test(question.trim()) ? question.trim() : "");
  if (!candidate) return null;
  const expression = candidate
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/,/g, ".")
    .replace(/[?].*$/, "")
    .trim();
  if (!expression || expression.length > 160 || !/^[\d\s.+*/()%+-]+$/.test(expression)) return null;
  return expression;
}

function estimateScore(warnings: string[], checks: readonly { passed: boolean | null }[]): number {
  if (warnings.length > 2) return 0.4;
  const failed = checks.filter(c => c.passed === false).length;
  if (failed > 1) return 0.55;
  if (warnings.length === 0 && failed === 0) return 0.9;
  return 0.75;
}

function finish(
  text: string,
  via: OrchestratedTurn["via"],
  mode: OrchestratedTurn["mode"],
  plan: TaskPlan,
  sources: Source[],
  neuralUser: string | null,
  neuralContext?: string,
  learningStore: LearningStore = createEmptyStore(),
): OrchestratedTurn {
  const checked = reflect(withSources(text, sources), plan, {
    sources,
    memory: sources.filter((source) => source.kind === "memory").map((source) => ({ id: source.id ?? "memory", text: source.text })),
    question: neuralUser ?? text,
    fromGateway: neuralUser !== null,
  });

  const score = estimateScore(checked.warnings, checked.completedChecks);
  const tags = [String(mode), via];
  const updatedStore = neuralUser
    ? addExample(learningStore, neuralUser, checked.text, score, tags, "reflection")
    : learningStore;

  return {
    text: checked.text,
    via,
    mode,
    plan,
    requestedChecks: [...checked.requestedChecks],
    completedChecks: [...checked.completedChecks],
    warnings: checked.warnings,
    sources,
    neuralUser,
    ...(neuralContext ? { neuralContext } : {}),
    learningStore: updatedStore,
  };
}

export function orchestrate(question: string, memory: Memory[], now?: Date, learningStore: LearningStore = createEmptyStore()): OrchestratedTurn {
  const clean = question.trim();
  const mode = classifyTask(clean);
  const plan = createTaskPlan(mode);
  const ctx = { memory, now };

  const actionPlan = createActionPlan(clean);
  if (actionPlan.steps.length > 1) {
    const summary = `План действий:\n\n${actionPlan.steps.map(s => "• " + s.action + " — " + s.reason).join("\n")}`;
    return finish(summary, "инструмент", mode, plan, [], null, undefined, learningStore);
  }

  if (!clean) {
    return finish("Я слушаю.", "инструмент", mode, plan, [], null, undefined, learningStore);
  }

  if (/что ты умеешь|возможности|capabilities|что можешь/i.test(clean)) {
    const summary = `Я — Personal AI. Сейчас доступны:

• Генерация стартовых проектов и шаблонов для web (Vite + React), iOS (SwiftUI), Android (Kotlin) и Windows (C#)
• Создание игровых и контентных заготовок
• Помощь с кодом, объяснениями и разбором задач
• Работа с подключённой локальной моделью, если она настроена

Важно: генерация каркаса не означает, что приложение уже собрано или протестировано. Поддерживаемые Node.js test-проекты запускаются только в изолированной Docker-песочнице, если доступен Docker и собран образ personal-ai-toolchain. Python, C++, Java, Rust и Swift пока не подключены к исполнительному контуру. Возможности зависят от настроенных компонентов.`;
    return finish(summary, "инструмент", mode, plan, [], null, undefined, learningStore);
  }

  const lang = detectLanguage(clean);
  const langHint = replyGuidance(lang);

  const safetyBlock = safetyBlockRequest(clean);
  if (safetyBlock) {
    return finish(safetyBlock.message, "инструмент", mode, plan, [], null, undefined, learningStore);
  }

  const advancedCompilerRequest = /\b(?:rust|c\+\+|zig|swift)\b|квант|оптимизир|полноценн|production/i.test(clean);
  if (wantsCompiler(clean) && !advancedCompilerRequest) {
    const project = buildCompilerProject();
    return finish(formatProject(project), "инструмент", mode, plan, project.files.map((file) => ({ kind: "tool", id: "compiler", text: file.path })), null, undefined, learningStore);
  }

  if (wantsOs(clean)) {
    const project = buildOsProject();
    return finish(
      formatProject(project),
      "инструмент",
      mode,
      plan,
      project.files.map((file) => ({ kind: "tool", id: "os-kernel", text: file.path })),
      null,
      undefined,
      learningStore,
    );
  }

  const languageProject = buildLanguageProject(clean) ?? buildAdvancedLanguageProject(clean);
  if (
    languageProject &&
    languageProject.title !== "js-lab" &&
    languageProject.title !== "rust-lab" &&
    /создай|сделай|напиши|разработай|сгенерируй|реализуй/i.test(clean) &&
    !/процессор|\bcpu\b|ядро/i.test(clean)
  ) {
    return finish(
      formatProject(languageProject),
      "инструмент",
      mode,
      plan,
      languageProject.files.map((file) => ({ kind: "tool", id: "language-lab", text: file.path })),
      null,
      undefined,
      learningStore,
    );
  }

  if (/(схем|schema|таблиц|table|баз данных|database)/i.test(clean) && /(сделай|создай|напиши|сгенерируй|разработай)/i.test(clean)) {
    const requestedName = clean.replace(/.*?(?:схем\w*|таблиц\w*|баз\w* данных|database schema)\s*/i, "").trim();
    const file = generateSchema(requestedName || "items");
    const summary = `Схема базы данных создана:\n\n• ${file.path}`;
    return finish(summary, "инструмент", mode, plan, [{ kind: "tool", id: "schema-generator", text: file.path }], null, undefined, learningStore);
  }

  if (/(?:cli|командн\w* утилит\w*|консольн\w* приложен\w*)/i.test(clean) && /создай|сделай|напиши|сгенерируй|разработай/i.test(clean)) {
    const file = generateCli(clean.slice(0, 100));
    return finish(
      `CLI-проект создан:\n\n• ${file.path}\n\nДобавлены команды help и version, обработка неизвестных команд и код ошибки.`,
      "инструмент",
      mode,
      plan,
      [{ kind: "tool", id: "cli-generator", text: file.path }],
      null,
      undefined,
      learningStore,
    );
  }

  if (/(?:тест\w* файл|unit test|тестов\w* модул\w*)/i.test(clean) && /создай|сделай|напиши|сгенерируй|разработай/i.test(clean)) {
    const framework = /node:test|встроенн\w* тест/i.test(clean) ? "node" : /jest/i.test(clean) ? "jest" : "vitest";
    const file = generateTest(clean.slice(0, 100), framework);
    return finish(
      `Тестовый файл создан (${framework}):\n\n• ${file.path}`,
      "инструмент",
      mode,
      plan,
      [{ kind: "tool", id: "test-generator", text: file.path }],
      null,
      undefined,
      learningStore,
    );
  }

  if (/(игра|музык|видео|ролик|сценарий|трек)/i.test(clean) && /(сделай|создай|напиши|сгенерируй)/i.test(clean)) {
    if (/api|эндпоинт|endpoint|роут|route/i.test(clean)) {
      const file = generateApiEndpoint(clean.slice(0, 30));
      const summary = `API-эндпоинт создан:\n\n• ${file.path}`;
      return finish(summary, "инструмент", mode, plan, [{ kind: "tool", id: "api-generator", text: file.path }], null, undefined, learningStore);
    }

    if (/структур|structure|каркас|scaffold/i.test(clean) && /проект|project/i.test(clean)) {
      const files = generateProjectStructure(clean.slice(0, 30));
      const summary = `Структура проекта:\n\n${files.map(f => "• " + f.path).join("\n")}`;
      return finish(summary, "инструмент", mode, plan, files.map(f => ({ kind: "tool", id: "project-structure", text: f.path })), null, undefined, learningStore);
    }

    if (/cli|команд|утилит/i.test(clean) && /создай|generate|напиши/i.test(clean)) {
      const file = generateCli(clean.slice(0, 30));
      const summary = `CLI создан:\n\n• ${file.path}`;
      return finish(summary, "инструмент", mode, plan, [{ kind: "tool", id: "cli-generator", text: file.path }], null, undefined, learningStore);
    }

    if (/тест|test/i.test(clean) && /создай|generate|напиши/i.test(clean)) {
      const file = generateTest(clean.slice(0, 30));
      const summary = `Тест создан:\n\n• ${file.path}`;
      return finish(summary, "инструмент", mode, plan, [{ kind: "tool", id: "test-generator", text: file.path }], null, undefined, learningStore);
    }

    const content = generateContent(clean);
    const summary = [
      `Контент: ${content.title} (${content.kind})`,
      content.description,
      "",
      "Файлы:",
      ...content.files.map(f => `- ${f.path}`),
      "",
      "Заметки:",
      ...content.notes.map(n => `- ${n}`),
    ].join("\n");
    return finish(summary, "инструмент", mode, plan, content.files.map(f => ({ kind: "tool", id: "content-generator", text: f.path })), null, undefined, learningStore);
  }

  if (/(сделай|создай|собери|напиши)\s+(приложение|продукт|сайт|игру|инструмент|app|продукт|ios|android|windows)/i.test(clean) && /полный|готовый|каркас|проект|с нуля/i.test(clean)) {
    const built = buildProduct(clean);
    const summary = [
      `Продукт: ${built.spec.name} (${built.spec.platform})`,
      built.readme,
      "",
      "Файлы:",
      ...built.files.map(f => `- ${f.path}`),
      "",
      "Следующие шаги:",
      ...built.nextSteps.map(s => `- ${s}`),
    ].join("\n");
    return finish(summary, "инструмент", mode, plan, built.files.map(f => ({ kind: "tool", id: "product-builder", text: f.path })), null, undefined, learningStore);
  }

  if (wantsProject(clean)) {
    const project = buildProject(clean);
    return finish(
      formatProject(project),
      "инструмент",
      mode,
      plan,
      project.files.map((file) => ({ kind: "tool", id: "coding-agent", text: file.path })),
      null,
      undefined,
      learningStore,
    );
  }

  if (wantsSearch(clean)) {
    const query = searchQuery(clean);
    return finish(
      `Запрос в сеть: ${query || clean}. Поиск идёт через SEARCH_URL. Пока адрес не задан, живых ссылок не выдумаю.`,
      "ядро",
      mode,
      plan,
      [{ kind: "tool", id: "web", text: query || clean }],
      clean,
      `Пользователь просит найти в интернете: ${query || clean}. ${langHint}`,
      learningStore,
    );
  }

  if (wantsResearch(clean)) {
    const research = planResearch(clean);
    return finish(
      formatResearch(research),
      "инструмент",
      mode,
      plan,
      research.steps.map((step) => ({ kind: "tool", id: "research", text: step.query })),
      null,
      undefined,
      learningStore,
    );
  }

  const chain = chainCountable(clean, memory, now);
  if (chain.length > 1) {
    return finish(
      formatChain(chain),
      "инструмент",
      mode,
      plan,
      chain.map((hit) => ({ kind: "tool", id: hit.tool, text: hit.text })),
      null,
      undefined,
      learningStore,
    );
  }

  if (wantsTime(clean)) {
    const result = runToolWithPolicy("time", {}, ctx);
    return finish(result.ok ? result.text : "Не удалось определить текущее время.", "инструмент", mode, plan, [{ kind: "tool", id: "time", text: result.ok ? result.text : "time tool unavailable" }], null, undefined, learningStore);
  }

  const dateRequest = parseDateRequest(clean);
  if (dateRequest) {
    const result = runToolWithPolicy("dates", dateRequest, ctx);
    return finish(
      result.ok ? result.text : "Не разобрал даты. Напиши 01.01.2026 или 2026-01-01.",
      "инструмент",
      mode,
      plan,
      [{ kind: "tool", id: "dates", text: clean }],
      null,
      undefined,
      learningStore,
    );
  }

  const percent = parsePercent(clean);
  if (percent) {
    const result = runToolWithPolicy("calc", percent, ctx);
    return finish(result.text, "инструмент", mode, plan, [{ kind: "tool", id: "calc", text: clean }], null, undefined, learningStore);
  }

  const values = parseAverage(clean);
  if (values) {
    const result = runToolWithPolicy("calc", { kind: "average", values }, ctx);
    return finish(result.text, "инструмент", mode, plan, [{ kind: "tool", id: "calc", text: clean }], null, undefined, learningStore);
  }

  const conversion = parseConversion(clean);
  if (conversion) {
    const result = runToolWithPolicy("units", conversion, ctx);
    return finish(
      result.ok ? result.text : "Такие единицы не сводятся. Могу длину, массу, время и температуру.",
      "инструмент",
      mode,
      plan,
      [{ kind: "tool", id: "units", text: `${conversion.value} ${conversion.from} → ${conversion.to}` }],
      null,
      undefined,
      learningStore,
    );
  }

  const expression = mathExpression(clean);
  if (expression) {
    const result = runToolWithPolicy("math", { expression }, ctx);
    return finish(
      result.ok ? result.text : "Выражение не сошлось. Проверь скобки и деление на ноль.",
      "инструмент",
      mode,
      plan,
      [{ kind: "tool", id: "math", text: expression }],
      null,
      undefined,
      learningStore,
    );
  }

  const planResult = planReply(clean, memory);
  const memoryHits = retrieveMemories(clean, memory, 4);
  const sources: Source[] = memoryHits.map((hit) => ({
    kind: "memory",
    id: hit.memory.id,
    text: hit.memory.text,
  }));

  if (planResult.kind === "neural") {
    return finish(planResult.fallback, "ядро", mode, plan, sources, clean, planResult.context, learningStore);
  }

  return finish(
    planResult.text,
    planResult.via === "инструмент" ? "инструмент" : planResult.via,
    mode,
    plan,
    sources,
    null,
    undefined,
    learningStore,
  );
}
