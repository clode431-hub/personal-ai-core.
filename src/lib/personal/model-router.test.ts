import assert from "node:assert/strict";
import { test } from "node:test";
import { formatRoute, routeTask } from "./model-router.ts";

test("routes hardware, research and code apart from chat", () => {
  assert.equal(routeTask("создай проект процессора").role, "hardware");
  assert.equal(routeTask("исследуй документацию").role, "research");
  assert.equal(routeTask("исправь тест").role, "code");
  assert.equal(routeTask("привет").role, "chat");
});

test("does not invent a model when the endpoint is missing", () => {
  assert.match(formatRoute(routeTask("исправь тест"), false), /не задан/);
});
