import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyEngineeringDomain, createEngineeringPlan, formatEngineeringPlan } from "./engineering-agent.ts";

test("routes CPU and OS requests to distinct engineering domains", () => {
  assert.equal(classifyEngineeringDomain("Создай новый процессор"), "hardware");
  assert.equal(classifyEngineeringDomain("Создай операционную систему"), "operating_system");
});

test("research plan requires sources and evidence checks", () => {
  const plan = createEngineeringPlan("Найди в интернете спецификацию USB4");
  assert.equal(plan.domain, "research");
  assert.ok(plan.deliverables.some((item) => item.includes("источников")));
  assert.ok(plan.verification.some((item) => item.includes("claim")));
});

test("hardware plan distinguishes RTL simulation from silicon", () => {
  const plan = createEngineeringPlan("Разработай процессор");
  assert.ok(plan.deliverables.some((item) => item.includes("RTL")));
  assert.ok(plan.caveats.some((item) => item.includes("silicon")));
  assert.match(formatEngineeringPlan(plan), /Критерии проверки/);
});

test("general requests do not pretend to execute a project", () => {
  const plan = createEngineeringPlan("Привет");
  assert.equal(plan.domain, "general");
  assert.ok(plan.caveats.length > 0);
});
test("recognizes broader OS and embedded hardware wording", () => {
  assert.equal(classifyEngineeringDomain("Собери проект для Arduino ESP32"), "hardware");
  assert.equal(classifyEngineeringDomain("Разработай операционную систему"), "operating_system");
});

test("engineering plan states that native verification is not available in-app", () => {
  const os = createEngineeringPlan("Разработай ядро операционной системы");
  assert.ok(os.caveats.some((item) => item.includes("QEMU")));
  const hw = createEngineeringPlan("Разработай FPGA процессор");
  assert.ok(hw.caveats.some((item) => item.includes("RTL simulation")));
});

test("long goals are visibly marked as truncated", () => {
  const plan = createEngineeringPlan("создай " + "x".repeat(2_100));
  assert.equal(plan.truncated, true);
  assert.match(formatEngineeringPlan(plan), /обрезано до 2000 символов/);
});

test("engineering plans include a detected toolchain and minimum version", () => {
  const plan = createEngineeringPlan("Разработай сервис на Rust");
  assert.equal(plan.toolchain?.language, "rust");
  assert.equal(plan.toolchain?.displayName, "Rust");
  assert.equal(plan.toolchain?.minimumVersion, "stable");
  assert.match(formatEngineeringPlan(plan), /Toolchain: Rust/);
});

test("engineering plans detect build and infrastructure tools", () => {
  const plan = createEngineeringPlan("Собери C++ проект через CMake и Ninja, упакуй в Docker");
  assert.deepEqual(plan.engineeringTools.map((tool) => tool.id), ["cmake", "ninja", "docker"]);
  assert.match(formatEngineeringPlan(plan), /Инструменты проекта:/);
});

test("engineering plans inspect project manifests and lockfiles", () => {
  const plan = createEngineeringPlan("Разработай сервис на Rust", ["Cargo.toml", "Cargo.lock", "Dockerfile"]);
  assert.deepEqual(plan.projectEnvironment.managers, ["cargo"]);
  assert.equal(plan.projectEnvironment.reproducible, true);
  assert.match(formatEngineeringPlan(plan), /воспроизводимость: подтверждена/);
});

test("engineering plans detect shader and API schema technologies", () => {
  const plan = createEngineeringPlan("Разработай WebGPU shader .wgsl и контракт API .proto");
  assert.deepEqual(plan.specializedLanguages.map((item) => item.id), ["wgsl", "protobuf"]);
  assert.match(formatEngineeringPlan(plan), /Специализированные технологии:/);
});

test("engineering plans resolve explicit target architecture and GPU backend", () => {
  const plan = createEngineeringPlan("Разработай release приложение для ARM64 iOS с Metal");
  assert.equal(plan.targetProfile.architecture, "arm64");
  assert.equal(plan.targetProfile.operatingSystem, "ios");
  assert.equal(plan.targetProfile.gpuBackend, "metal");
  assert.match(formatEngineeringPlan(plan), /Target profile:/);
});
