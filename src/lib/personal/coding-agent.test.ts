import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProject, wantsProject } from "./coding-agent.ts";

test("detects a project request", () => {
  assert.equal(wantsProject("разработай проект заметок"), true);
  assert.equal(wantsProject("который час"), false);
});

test("builds a verilog project for a processor request", () => {
  const project = buildProject("создай проект процессора");
  assert.equal(project.files.some((file) => file.path === "rtl/alu.v"), true);
  assert.match(project.next, /фабрика/i);
});

test("builds a software project otherwise", () => {
  const project = buildProject("разработай проект заметок");
  assert.equal(project.files.some((file) => file.path === "src/main.test.js"), true);
});
