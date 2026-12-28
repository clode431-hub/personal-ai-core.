import { planReply, retrieveMemories, type Memory } from "../ultra/mind.ts";
import { parseConversion } from "../ultra/units.ts";
import { parseDateRequest } from "../ultra/dates.ts";
import { parseAverage, parsePercent } from "../ultra/calc.ts";
import { safetyBlock, searchQuery, wantsSearch } from "../ultra/web.ts";
import { buildStarter, wantsBuild } from "../ultra/builder.ts";
import { buildProject, formatProject, wantsProject } from "./coding-agent.ts";
import { buildCompilerProject, wantsCompiler } from "./compiler.ts";
import { buildIosProject, wantsIos } from "./ios-app.ts";
import { buildOsProject, wantsOs } from "./os-kernel.ts";
import { formatResearch, planResearch, wantsResearch } from "./research-agent.ts";
import { chainCountable, formatChain } from "./chain.ts";
import { runToolWithPolicy } from "./tool-policy.ts";
import { reflect } from "./reflect.ts";
import { withSources } from "./compose.ts";
import { classifyTask } from "./reasoning.ts";
import { createTaskPlan, type TaskPlan } from "./task-plan.ts";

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
  requestedChecks: readonly string[];
  completedChecks: import("./reflect.ts").CompletedCheck[];
  warnings: string[];
  sources: Source[];
  neuralUser: string | null;
  neuralContext?: string;
};

function wantsTime(question: string): boolean {
  return /который час|сколько времени|какая сегодня|какое сегодня|какая дата|what time|today'?s date/i.test(
    question,
  );
}

function mathExpression(question: string): string | null {
  const named = question.match(/(?:посчитай|вычисли|сколько будет|calculate)\s+(.+)/i);
  const candidate = named?.[1] ?? (/^[\d\s.+*/()%−-]+$/.test(question.trim()) ? question.trim() : "");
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

function finish(
  text: string,
  via: OrchestratedTurn["via"],
  mode: OrchestratedTurn["mode"],
  plan: TaskPlan,
  sources: Source[],
  neuralUser: string | null,
  neuralContext: string | undefined,
  context: { memory: Memory[]; question: string },
): OrchestratedTurn {
  const checked = reflect(withSources(text, sources), plan, { sources, memory: context.memory, question: context.question });
  return {
    text: checked.text,
    via,
    mode,
    plan,
    requestedChecks: checked.requestedChecks,
    completedChecks: [...checked.completedChecks],
    warnings: [...checked.warnings],
    sources,
    neuralUser,
    ...(neuralContext ? { neuralContext } : {}),
  };
}

export function orchestrate(question: string, memory: Memory[], now?: Date): OrchestratedTurn {
  const clean = question.trim();
  const mode = classifyTask(clean);
  const plan = createTaskPlan(mode);
  const ctx = { memory: [...memory], now };
  const done = (text: string, via: OrchestratedTurn["via"], plan: TaskPlan, sources: Source[], neuralUser: string | null, neuralContext?: string) =>
    finish(text, via, mode, plan, sources, neuralUser, neuralContext, { memory, question: clean });

  if (!clean) {
    return done("Я слушаю.", "инструмент", plan, [], null);
  }

  const safety = safetyBlock(clean);
  if (safety) return done(safety, "инструмент", plan, [], null);

  if (wantsCompiler(clean)) {
    const project = buildCompilerProject();
    return finish(formatProject(project), "инструмент", mode, plan, project.files.map((file) => ({ kind: "tool", id: "compiler", text: file.path })), null);
  }

  if (wantsIos(clean)) {
    const project = buildIosProject();
    return finish(formatProject(project), "инструмент", mode, plan, project.files.map((file) => ({ kind: "tool", id: "ios-app", text: file.path })), null);
  }

  if (wantsOs(clean)) {
    const project = buildOsProject();
    return finish(
      formatProject(project),
      "инструмент",
      plan,
      project.files.map((file) => ({ kind: "tool", id: "os-kernel", text: file.path })),
      null,
    );
  }

  if (wantsProject(clean)) {
    const project = buildProject(clean);
    return finish(
      formatProject(project),
      "инструмент",
      plan,
      project.files.map((file) => ({ kind: "tool", id: "coding-agent", text: file.path })),
      null,
    );
  }

  if (wantsResearch(clean)) {
    const research = planResearch(clean);
    return finish(
      formatResearch(research),
      "инструмент",
      plan,
      research.steps.map((step) => ({ kind: "tool", id: "research", text: step.query })),
      null,
    );
  }

  if (wantsBuild(clean)) {
    return finish(buildStarter(clean), "инструмент", mode, plan, [{ kind: "tool", id: "builder", text: clean }], null);
  }

  const blocked = outOfScope(clean);
  if (blocked) {
    return finish(blocked, "инструмент", mode, plan, [], null);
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
      `Пользователь просит найти в интернете: ${query || clean}`,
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
    );
  }

  if (wantsTime(clean)) {
    const result = runToolWithPolicy("time", {}, ctx);
    return finish(result.ok ? result.text : "Не удалось определить текущее время.", "инструмент", mode, plan, [{ kind: "tool", id: "time", text: result.ok ? result.text : "time tool unavailable" }], null);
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
    );
  }

  const percent = parsePercent(clean);
  if (percent) {
    const result = runToolWithPolicy("calc", percent, ctx);
    return finish(result.text, "инструмент", mode, plan, [{ kind: "tool", id: "calc", text: clean }], null);
  }

  const values = parseAverage(clean);
  if (values) {
    const result = runToolWithPolicy("calc", { kind: "average", values }, ctx);
    return finish(result.text, "инструмент", mode, plan, [{ kind: "tool", id: "calc", text: clean }], null);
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
    return finish(planResult.fallback, "ядро", mode, plan, sources, clean, planResult.context);
  }

  return finish(
    planResult.text,
    planResult.via === "инструмент" ? "инструмент" : planResult.via,
    mode,
    plan,
    sources,
    null,
  );
}
