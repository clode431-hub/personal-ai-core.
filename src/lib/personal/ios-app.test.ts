import assert from "node:assert/strict";
import { test } from "node:test";
import { buildIosProject, wantsIos } from "./ios-app.ts";

test("detects an iphone app request", () => {
  assert.equal(wantsIos("создай приложение для iPhone"), true);
  assert.equal(wantsIos("создай проект процессора"), false);
});

test("includes a SwiftUI view", () => {
  const project = buildIosProject();
  assert.match(project.files.find((file) => file.path === "App.swift")?.content ?? "", /struct ContentView/);
  assert.match(project.next, /Xcode|App Store|подпис/i);
});
