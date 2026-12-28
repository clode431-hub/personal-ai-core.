import assert from "node:assert/strict";
import { test } from "node:test";
import { formatRoute, modelProfile, routeTask, systemPrompt } from "./model-router.ts";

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

test("specialist prompts include verification and safety requirements", () => {
  assert.match(systemPrompt("code"), /тесты/);
  assert.match(systemPrompt("code"), /не выдумывай запуски/i);
  assert.match(systemPrompt("hardware"), /синтезируемые модули/);
  assert.match(systemPrompt("research"), /первоисточник/);
});

test("does not invent a model when the endpoint is missing", () => {
  assert.match(formatRoute(routeTask("исправь тест"), false), /не задан/);
});
