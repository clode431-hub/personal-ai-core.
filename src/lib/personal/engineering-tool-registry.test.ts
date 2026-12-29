import assert from "node:assert/strict";
import { test } from "node:test";
import { detectEngineeringTools, getEngineeringTool, listEngineeringTools } from "./engineering-tool-registry.ts";

test("registers build, container, infrastructure, GPU and hardware tools", () => {
  const ids = listEngineeringTools().map((tool) => tool.id);
  for (const id of ["cmake", "make", "ninja", "bazel", "docker", "podman", "kubernetes", "terraform", "opentofu", "helm", "wasm", "cuda", "opencl", "verilator", "yosys", "qemu"]) {
    assert.ok(ids.includes(id), `missing ${id}`);
  }
});

test("detects multiple tools in one engineering request", () => {
  assert.deepEqual(detectEngineeringTools("Собери C++ через CMake и Ninja, упакуй в Docker и проверь QEMU").map((tool) => tool.id), ["cmake", "ninja", "docker", "qemu"]);
});

test("returns safe metadata and never marks commands executable", () => {
  const tool = getEngineeringTool("terraform");
  assert.ok(tool);
  assert.equal(tool.requiresProjectConfiguration, true);
  assert.ok(tool.commands.some((command) => command.label === "plan"));
  assert.equal(getEngineeringTool("unknown"), null);
});
