import test from "node:test";
import assert from "node:assert/strict";
import {
  runEngineeringTask,
  type AgentModel,
  type AgentToolExecutor,
  type ModelDecision,
} from "./engineering-agent.ts";

test("model drives a multi-step task through tools and returns deliverables", async () => {
  const decisions: ModelDecision[] = [
    { kind: "tool_call", call: { name: "workspace.write", input: { path: "hello.txt", content: "hello" } }, rationale: "Create artifact" },
    { kind: "tool_call", call: { name: "build.run", input: { target: "hello" } }, rationale: "Verify artifact" },
    { kind: "finish", answer: "Готово", deliverables: ["hello.txt"] },
  ];
  const model: AgentModel = { next: async () => decisions.shift()! };
  const calls: string[] = [];
  const tools: AgentToolExecutor = {
    list: () => [
      { name: "workspace.write", description: "Write in sandbox", risk: "sandbox_write", inputSchema: {} },
      { name: "build.run", description: "Run build", risk: "read", inputSchema: {} },
    ],
    execute: async ({ name }) => { calls.push(name); return "ok"; },
  };

  const result = await runEngineeringTask("Create and verify a project", { model, tools });
  assert.equal(result.status, "completed");
  assert.deepEqual(calls, ["workspace.write", "build.run"]);
  assert.deepEqual(result.deliverables, ["hello.txt"]);
  assert.equal(result.observations.length, 2);
});

test("external side effects cannot run without an approval decision", async () => {
  const model: AgentModel = {
    next: async () => ({
      kind: "tool_call",
      call: { name: "deploy.production", input: {} },
      rationale: "Deploy",
    }),
  };
  let executed = false;
  const tools: AgentToolExecutor = {
    list: () => [
      { name: "deploy.production", description: "Deploy externally", risk: "external_side_effect", inputSchema: {} },
    ],
    execute: async () => { executed = true; return "deployed"; },
  };

  const result = await runEngineeringTask("Deploy this project", { model, tools, maxSteps: 1 });
  assert.equal(result.status, "step_limit");
  assert.equal(executed, false);
  assert.match(result.observations[0]?.content ?? "", /explicit request_approval/);
});

test("empty tasks are rejected", async () => {
  const model: AgentModel = { next: async () => ({ kind: "finish", answer: "no-op" }) };
  const tools: AgentToolExecutor = { list: () => [], execute: async () => "" };
  await assert.rejects(() => runEngineeringTask("   ", { model, tools }), /must not be empty/);
});
