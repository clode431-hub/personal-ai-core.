import assert from "node:assert/strict";
import { test } from "node:test";
import { formatRoute, languageGuidance, modelNameForRole, modelProfile, resolveModelProfile, routeTask, systemPrompt } from "./model-router.ts";

test("routes hardware, research and code apart from chat", () => {
  assert.equal(routeTask("создай проект процессора").role, "hardware");
  assert.equal(routeTask("исследуй документацию").role, "research");
  assert.equal(routeTask("исправь тест").role, "code");
  assert.equal(routeTask("напиши программу на Python").role, "code");
  assert.equal(routeTask("Объясни процессы Linux").role, "code");
  for (const language of ["C#", "PHP", "Ruby", "Dart", "Flutter", "MATLAB", "Scala", "Elixir", "Haskell", "Lua", "Perl", "Zig", "Solidity", "Assembly"]) {
    assert.equal(routeTask(`создай программу на ${language}`).role, "code", `${language} must route to code`);
  }
  for (const engine of ["Godot", "Unity", "Unreal"]) {
    assert.equal(routeTask(`создай игру на ${engine}`).role, "code", `${engine} must route to code`);
  }
  assert.equal(routeTask("найди в интернете актуальную документацию по WebGPU").role, "research");
  assert.equal(routeTask("сделай прогноз по данным за сезон").role, "research");
  assert.equal(routeTask("создай RTL процессора на SystemVerilog").role, "hardware");
  assert.equal(routeTask("привет").role, "chat");
});

test("uses deterministic specialist sampling for code and hardware", () => {
  assert.equal(modelProfile("code").temperature, 0.15);
  assert.equal(modelProfile("hardware").temperature, 0.1);
  assert.ok(modelProfile("code").maxTokens >= 16_384);
  assert.ok(modelProfile("chat").temperature > modelProfile("code").temperature);
});

test("resolves bounded role-specific generation parameters", () => {
  const values: Record<string, string> = {
    LLAMA_CODE_TEMPERATURE: "0.05",
    LLAMA_CODE_TOP_P: "0.8",
    LLAMA_CODE_MAX_TOKENS: "24576",
    LLAMA_CODE_REPEAT_PENALTY: "1.12",
    LLAMA_CODE_PRESENCE_PENALTY: "0.2",
    LLAMA_CODE_FREQUENCY_PENALTY: "0.1",
    LLAMA_CODE_MIN_P: "0.12",
    LLAMA_CODE_SEED: "42",
  };
  const profile = resolveModelProfile("code", (key) => values[key]);
  assert.equal(profile.temperature, 0.05);
  assert.equal(profile.topP, 0.8);
  assert.equal(profile.maxTokens, 24_576);
  assert.equal(profile.repeatPenalty, 1.12);
  assert.equal(profile.presencePenalty, 0.2);
  assert.equal(profile.frequencyPenalty, 0.1);
  assert.equal(profile.minP, 0.12);
  assert.equal(profile.seed, 42);
});

test("rejects malformed or out-of-range generation overrides", () => {
  const values: Record<string, string> = {
    LLAMA_CODE_TEMPERATURE: "9",
    LLAMA_CODE_TOP_P: "not-a-number",
    LLAMA_CODE_MAX_TOKENS: "1",
    LLAMA_CODE_MIN_P: "1.5",
    LLAMA_CODE_SEED: "-2",
  };
  const profile = resolveModelProfile("code", (key) => values[key]);
  assert.equal(profile.temperature, modelProfile("code").temperature);
  assert.equal(profile.topP, modelProfile("code").topP);
  assert.equal(profile.maxTokens, modelProfile("code").maxTokens);
  assert.equal(profile.minP, modelProfile("code").minP);
  assert.equal(profile.seed, modelProfile("code").seed);
});

test("selects role-specific local model aliases without requiring hosted APIs", () => {
  const values: Record<string, string> = {
    LLAMA_MODEL: "general-local",
    LLAMA_CODE_MODEL: "coder-local",
  };
  assert.equal(modelNameForRole("code", (key) => values[key]), "coder-local");
  assert.equal(modelNameForRole("hardware", (key) => values[key]), "general-local");
  assert.equal(modelNameForRole("chat", () => undefined), "local-model");
});

test("adds Linux, Java and Python engineering standards", () => {
  assert.match(languageGuidance("Напиши сервис на Python"), /type hints/);
  assert.match(languageGuidance("Напиши async API на Python"), /asyncio/);
  assert.match(languageGuidance("Сделай многопоточный сервис на Java"), /JVM/);
  assert.match(languageGuidance("Объясни процессы и права доступа Linux"), /POSIX/);
  assert.match(languageGuidance("Исправь C++ программу"), /C\+\+20/);
  assert.match(languageGuidance("Создай backend на TypeScript"), /strict typing/);
  assert.match(languageGuidance("Создай приложение на C#"), /nullable reference types/);
  assert.match(languageGuidance("Сделай мобильное приложение на Flutter"), /null safety/);
  assert.match(languageGuidance("Напиши контракт на Solidity"), /reentrancy protection/);
  assert.match(languageGuidance("Напиши модуль на C programming"), /C17\/C23/);
  assert.match(languageGuidance("Создай приложение на Objective-C"), /ARC/);
  assert.match(languageGuidance("Напиши скрипт PowerShell"), /Pester/);
  assert.match(languageGuidance("Создай Terraform инфраструктуру"), /remote state locking/);
  assert.match(languageGuidance("Подготовь Kubernetes manifests"), /readiness probes/);
  assert.match(languageGuidance("Создай HTML5 страницу"), /семантический HTML5/);
  assert.match(languageGuidance("Сделай CSS3 стили"), /mobile-first responsive layout/);
  assert.equal(routeTask("Напиши C programming module").role, "code");
  assert.equal(routeTask("Создай приложение на Objective-C").role, "code");
  assert.equal(routeTask("Напиши скрипт PowerShell").role, "code");
});

test("specialist prompts include verification and safety requirements", () => {
  assert.match(systemPrompt("code"), /тесты/);
  assert.match(systemPrompt("code"), /не выдумывай запуски/i);
  assert.match(systemPrompt("hardware"), /синтезируемые модули/);
  assert.match(systemPrompt("research"), /первоисточник/);
});

test("does not invent a model when the endpoint is missing", () => {
  assert.match(formatRoute(routeTask("исправь тест"), false), /не задан/);
});

test("chat profile favors natural conversational variation without changing specialist determinism", () => {
  assert.equal(modelProfile("chat").temperature, 0.68);
  assert.ok(modelProfile("chat").temperature > modelProfile("code").temperature);
  assert.equal(modelProfile("code").temperature, 0.15);
});

test("base prompt does not overstate model parity or unimplemented capabilities", () => {\n  const prompt = systemPrompt("chat");\n  assert.match(prompt, /не заявляй равенство или превосходство/i);\n  assert.match(prompt, /Генерация исходников не означает создание, запуск, сборку или проверку/i);\n  assert.match(prompt, /фактически подключённой моделью/i);\n});\n\ntest("chat system prompt preserves context and avoids robotic formatting", () => {
  const prompt = systemPrompt("chat");
  assert.match(prompt, /естественный диалог/i);
  assert.match(prompt, /историю диалога/i);
  assert.match(prompt, /не превращай каждый ответ в список/i);
  assert.match(prompt, /не выдумывай личные воспоминания/i);
});

test("chat prompt handles multi-part requests, colloquial speech and source-grounded current facts", () => {
  const prompt = systemPrompt("chat");
  assert.match(prompt, /несколько вопросов или поручений/);
  assert.match(prompt, /разговорные формулировки/);
  assert.match(prompt, /первоисточники/);
  assert.match(prompt, /голосовом диалоге/);
});
