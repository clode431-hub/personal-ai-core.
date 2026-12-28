import assert from "node:assert/strict";
import { test } from "node:test";
import { formatRoute, languageGuidance, modelNameForRole, modelProfile, routeTask, systemPrompt } from "./model-router.ts";

test("routes hardware, research and code apart from chat", () => {
  assert.equal(routeTask("создай проект процессора").role, "hardware");
  assert.equal(routeTask("исследуй документацию").role, "research");
  assert.equal(routeTask("исправь тест").role, "code");
  assert.equal(routeTask("напиши программу на Python").role, "code");
  assert.equal(routeTask("привет").role, "chat");
});

test("uses deterministic specialist sampling for code and hardware", () => {
  assert.equal(modelProfile("code").temperature, 0.15);
  assert.equal(modelProfile("hardware").temperature, 0.1);
  assert.ok(modelProfile("code").maxTokens >= 16_384);
  assert.ok(modelProfile("chat").temperature > modelProfile("code").temperature);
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

test("adds language-specific engineering standards", () => {
  assert.match(languageGuidance("Напиши сервис на Python"), /type hints/);
  assert.match(languageGuidance("Исправь C++ программу"), /C\+\+20/);
  assert.match(languageGuidance("Создай backend на TypeScript"), /strict typing/);
  assert.match(languageGuidance("Сделай многопоточный сервис на Java"), /JVM/);
  assert.match(languageGuidance("Напиши async API на Python"), /asyncio/);
  assert.match(languageGuidance("Объясни процессы и права доступа Linux"), /POSIX/);
  assert.equal(routeTask("Объясни процессы Linux").role, "code");\n  assert.match(languageGuidance("Сделай многопоточный сервис на Java"), /JVM/);\n  assert.match(languageGuidance("Напиши async API на Python"), /asyncio/);\n  assert.match(languageGuidance("Объясни процессы и права доступа Linux"), /POSIX/);\n  assert.equal(routeTask("Объясни процессы Linux").role, "code");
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
