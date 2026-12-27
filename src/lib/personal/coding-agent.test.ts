import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProject, wantsProject } from "./coding-agent.ts";

test("detects a project request", () => {
  assert.equal(wantsProject("разработай проект заметок"), true);
  assert.equal(wantsProject("который час"), false);
});

test("builds a CPU RTL project with a simulation testbench", () => {
  const project = buildProject("создай проект процессора");
  assert.equal(project.files.some((file) => file.path === "rtl/tiny8_cpu.sv"), true);
  assert.equal(project.files.some((file) => file.path === "sim/tiny8_cpu_tb.sv"), true);
  assert.match(project.next, /FPGA/i);
  assert.match(project.files.find((file) => file.path === "README.md")?.content ?? "", /iverilog/);
});

test("builds a software project otherwise", () => {
  const project = buildProject("разработай проект заметок");
  assert.equal(project.files.some((file) => file.path === "src/main.test.js"), true);
});
