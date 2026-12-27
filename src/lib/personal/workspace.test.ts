import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProject } from "./coding-agent.ts";
import { applyFile, openWorkspace, verifyCommands } from "./workspace.ts";

test("names a node test for a software project", () => {
  const workspace = openWorkspace(buildProject("разработай проект заметок"));
  assert.deepEqual(verifyCommands(workspace), ["node --test src/main.test.js"]);
});

test("names a simulator command for a cpu project", () => {
  const workspace = openWorkspace(buildProject("создай проект процессора"));
  assert.match(verifyCommands(workspace)[0], /iverilog/);
});

test("applies a file edit without dropping the rest", () => {
  const workspace = applyFile(
    openWorkspace(buildProject("разработай проект заметок")),
    { path: "src/main.js", content: "export function run(){return 1}\n" },
  );
  assert.equal(workspace.files.get("src/main.js")?.includes("return 1"), true);
  assert.equal(workspace.files.has("src/main.test.js"), true);
});
