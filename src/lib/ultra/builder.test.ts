import assert from "node:assert/strict";
import { test } from "node:test";
import { buildStarter, buildTarget, wantsBuild } from "./builder.ts";

test("detects an app or game request", () => {
  assert.equal(wantsBuild("сделай игру"), true);
  assert.equal(wantsBuild("какой час"), false);
});

test("picks the named platform", () => {
  assert.equal(buildTarget("создай приложение для android"), "android");
  assert.equal(buildTarget("напиши игру на ios"), "ios");
});

test("returns runnable html", () => {
  const text = buildStarter("сделай игру");
  assert.match(text, /<canvas/);
  assert.match(text, /заготовка|работает/);
});
