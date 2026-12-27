import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProject } from "./coding-agent.ts";
import { applyFile, normalizeWorkspacePath, openWorkspace, verifyCommands, WorkspacePolicyError } from "./workspace.ts";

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

test("rejects traversal and absolute workspace paths", () => {
  for (const path of ["../secret", "src/../../secret", "/etc/passwd", "C:/Windows/win.ini", "src\\\\main.js", ".env"]) {
    assert.throws(() => normalizeWorkspacePath(path), WorkspacePolicyError);
  }
});

test("rejects duplicate paths and oversized projects", () => {
  const project = buildProject("разработай проект заметок");
  assert.throws(
    () => openWorkspace({ ...project, files: [...project.files, project.files[0]!] }),
    (error: unknown) => error instanceof WorkspacePolicyError && error.code === "duplicate_path",
  );
  assert.throws(
    () => openWorkspace(project, { maxFiles: 1, maxFileBytes: 100_000, maxTotalBytes: 100_000 }),
    (error: unknown) => error instanceof WorkspacePolicyError && error.code === "too_many_files",
  );
});

test("does not suggest a CPU command unless both required files exist", () => {
  const project = buildProject("создай проект процессора");
  const incomplete = openWorkspace({ ...project, files: project.files.filter((file) => file.path !== "sim/tiny8_cpu_tb.sv") });
  assert.deepEqual(verifyCommands(incomplete), []);
});
